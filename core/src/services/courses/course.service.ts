import { recordNotFound } from "../../util/record-not-found";
import { ObjectId } from "mongodb";
import {
  AttendanceConnection,
  CourseArgs,
  CourseInput,
  CourseSessionInput,
} from "../../resolvers/types/course/course.types";
import { AttendanceRecord, CourseSession } from "../../entitites/Course";
import { I18nService } from "../i18n.service";
import mongoose from "mongoose";
import { Service } from "typedi";
import { CourseRepository } from "../../repositories/course.repository";
import { Repository } from "../../repositories/base.repository";
import { toDTO, withOptionalTransaction } from "../../util/helpers";
import { CourseAttendeeArgs } from "../../resolvers/types/course/courseAttendee.types";
import { CourseAttendeeRepository } from "../../repositories/courseAttendee.repository";
import { Status } from "../../entitites/Internship";
import { CtxUser } from "../../util/types";
import { FormService } from "../form.service";
import { Reach360Service } from "../reach360.service";
import { assertInvoiceIssuerBilling } from "../../entitites/Billing";

function reachConfigChanged(
  current:
    | {
        courseId: string;
        launchUrl: string;
      }
    | null
    | undefined,
  next:
    | {
        courseId: string;
        launchUrl: string;
      }
    | null
    | undefined,
) {
  return (
    current?.courseId !== next?.courseId ||
    current?.launchUrl !== next?.launchUrl
  );
}

@Service()
export class CourseService {
  constructor(
    private readonly courseRepository: CourseRepository,
    private readonly courseSessionRepository = new Repository(CourseSession),
    private readonly courseAttendeeRepository: CourseAttendeeRepository,
    private readonly attendanceRecordRepository = new Repository(
      AttendanceRecord,
    ),
    private readonly formService: FormService,
    private readonly i18nService: I18nService,
    private readonly reach360Service: Reach360Service,
  ) {}

  async getCourse(id: ObjectId) {
    const course = await this.courseRepository.findOne({ _id: id });

    if (!course) {
      throw recordNotFound(
        this.i18nService.translate("notFound", { ns: "course" }),
      );
    }

    return toDTO(course);
  }

  async getCourseSession(id: ObjectId) {
    const session = await this.courseSessionRepository.findOne({ _id: id });

    if (!session) {
      throw new Error("Course session not found!");
    }

    return toDTO(session);
  }

  async getPaginatedCourses(args: CourseArgs) {
    return await this.courseRepository.paginatedCourses(args);
  }

  async createCourse(
    { formFields, reachCourse, ...data }: CourseInput,
    actor: ObjectId,
  ) {
    if (reachCourse) {
      await this.reach360Service.validateCourse(reachCourse.courseId);
    }

    if (data.price > 0 && !data.billing) {
      throw new Error("Paid courses require issuer billing information.");
    }

    if (data.price > 0) assertInvoiceIssuerBilling(data.billing);

    return withOptionalTransaction(undefined, async (session) => {
      const course = await this.courseRepository.create(
        {
          ...data,
          billing: data.price > 0 ? data.billing : null,
          ...(reachCourse ? { reachCourse } : {}),
        },
        { session },
      );
      await course.populate("categories");
      const registrationForm = await this.formService.saveCourseForm(
        formFields,
        course._id,
        session,
        actor,
      );

      return { ...toDTO(course), registrationForm };
    });
  }

  async updateCourse(
    id: ObjectId,
    { formFields, reachCourse, ...data }: CourseInput,
    actor: ObjectId,
  ) {
    const current = await this.courseRepository.findOne({ _id: id });

    if (!current) {
      throw new Error(this.i18nService.translate("notFound", { ns: "course" }));
    }

    if (data.price > 0 && !data.billing) {
      throw new Error("Paid courses require issuer billing information.");
    }

    if (data.price > 0) assertInvoiceIssuerBilling(data.billing);

    const didReachConfigChange = reachConfigChanged(
      current.reachCourse,
      reachCourse,
    );

    if (didReachConfigChange) {
      const acceptedAttendee = await this.courseAttendeeRepository.exists({
        course: id,
        status: Status.Accepted,
      });

      if (acceptedAttendee) {
        throw new Error(
          "Reach 360 configuration cannot be changed after attendees have been accepted.",
        );
      }

      if (reachCourse) {
        await this.reach360Service.validateCourse(reachCourse.courseId);
      }
    }

    return withOptionalTransaction(undefined, async (session) => {
      const updated = await this.courseRepository.findOneAndUpdate(
        { _id: id },
        {
          $set: {
            ...data,
            billing: data.price > 0 ? data.billing : null,
            reachCourse: reachCourse ?? null,
          },
        },
        { session, new: true },
      );

      if (!updated) {
        throw new Error(
          this.i18nService.translate("notFound", { ns: "course" }),
        );
      }

      const registrationForm = await this.formService.saveCourseForm(
        formFields,
        updated._id,
        session,
        actor,
      );

      return { ...toDTO(updated), registrationForm };
    });
  }

  async deleteCourse(id: ObjectId) {
    return withOptionalTransaction(undefined, async (session) => {
      const course = await this.courseRepository.findOne({ _id: id }, null, {
        session,
      });

      if (!course) {
        throw new Error(
          this.i18nService.translate("notFound", { ns: "course" }),
        );
      }

      const attendees = await this.courseAttendeeRepository.findAll(
        { course: id },
        { _id: 1 },
        { session },
      );
      const courseSessions = await this.courseSessionRepository.findAll(
        { course: id },
        { _id: 1 },
        { session },
      );
      const attendeeIds = attendees.map((attendee) => attendee._id);
      const sessionIds = courseSessions.map(
        (courseSession) => courseSession._id,
      );

      await this.attendanceRecordRepository.deleteMany(
        {
          $or: [
            { attendee: { $in: attendeeIds } },
            { session: { $in: sessionIds } },
          ],
        },
        { session },
      );
      await this.courseAttendeeRepository.deleteMany(
        { course: id },
        { session },
      );
      await this.courseSessionRepository.deleteMany(
        { course: id },
        { session },
      );
      await this.formService.deleteCourseForms(id, session);
      await this.formService.deleteAnswers("COURSE", attendeeIds, session);

      const deleted = await this.courseRepository.findOneAndDelete(
        { _id: id },
        { session },
      );

      if (!deleted) {
        throw new Error(
          this.i18nService.translate("notFound", { ns: "course" }),
        );
      }

      return toDTO(deleted);
    });
  }

  async createCourseSession(data: CourseSessionInput) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      // test if using service method instead of a repository method which can have session as an arg also prevents creating new courseSession doc
      await this.getCourse(data.course._id);
      const courseSession = await this.courseSessionRepository.create(data, {
        session,
      });

      await session.commitTransaction();

      return toDTO(courseSession);
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  async updateCourseSession(id: ObjectId, data: CourseSessionInput) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const courseSession = await this.courseSessionRepository.findOneAndUpdate(
        { _id: id },
        { $set: { ...data } },
        { session, new: true },
      );

      if (!courseSession) {
        throw new Error(
          this.i18nService.translate("notFound", { ns: "course" }),
        );
      }

      await session.commitTransaction();

      return toDTO(courseSession);
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  async deleteCourseSession(id: ObjectId) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const courseSession = await this.courseSessionRepository.findOneAndDelete(
        {
          _id: id,
        },
        { session },
      );

      if (!courseSession) {
        throw new Error(
          this.i18nService.translate("notFound", { ns: "course" }),
        );
      }

      const res = await this.attendanceRecordRepository.deleteMany(
        { session: id },
        { session },
      );

      await session.commitTransaction();

      return toDTO(courseSession);
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  async updateAttendance(
    id: ObjectId,
    data: { online?: boolean; hoursAttended?: number },
  ) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const attendanceRecord =
        await this.attendanceRecordRepository.findOneAndUpdate(
          {
            _id: id,
          },
          { $set: data },
          { session, new: true },
        );

      if (!attendanceRecord) {
        throw new Error("Attendance record not found!");
      }

      const courseSession = await this.courseSessionRepository.findOne(
        {
          _id: attendanceRecord.session,
        },
        null,
        { session },
      );

      if (!courseSession) {
        throw new Error("Course session not found!");
      }

      // ✅ Calculate session duration in hours
      const durationMs =
        new Date(courseSession.end).getTime() -
        new Date(courseSession.start).getTime();
      const durationHours = durationMs / (1000 * 60 * 60);

      if (data.hoursAttended && data.hoursAttended > durationHours) {
        throw new Error(
          `HoursAttended (${data.hoursAttended}) cannot exceed session duration (${durationHours} hours)`,
        );
      }

      await session.commitTransaction();

      return toDTO(attendanceRecord);
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  async myAttendance(
    courseId: ObjectId,
    ctxUser: CtxUser,
  ): Promise<AttendanceConnection> {
    const attendee = await this.courseAttendeeRepository.findOne({
      course: courseId,
      "user._id": ctxUser.id,
    });

    if (!attendee) {
      throw new Error("You are not registered for this course.");
    }

    // 2) Load sessions for the course
    const sessions = await this.courseSessionRepository.findAll(
      { course: courseId },
      null,
      { sort: { _id: 1 } },
    );

    // If not accepted, you can still return sessions + empty records
    if (attendee.status !== Status.Accepted) {
      return {
        totalCount: 1,
        edges: [
          {
            cursor: attendee.id.toString(),
            node: {
              attendee: toDTO(attendee), // or toDTO(attendee)
              attendanceRecords: [],
            },
          },
        ],
        pageInfo: {
          hasNextPage: false,
          endCursor: attendee.id.toString(),
        },
        sessions,
      };
    }

    // 3) Fetch or create attendance records for this attendee like in your matrix method
    const existingRecords = await this.attendanceRecordRepository.findAll(
      {
        attendee: attendee.id,
        session: { $in: sessions.map((s) => s._id) },
      },
      null,
      { sort: { session: 1 } },
    );

    const attendanceRecords: AttendanceRecord[] = [];

    for (const session of sessions) {
      const exists = existingRecords.find(
        (record) => record.session.toString() === session.id,
      );

      if (exists) {
        attendanceRecords.push(toDTO(exists));
      } else {
        const newRecord = await this.attendanceRecordRepository.create({
          session: session._id,
          attendee: attendee.id,
          hoursAttended: 0,
        });
        attendanceRecords.push(toDTO(newRecord));
      }
    }

    // 4) Return the same connection shape, just with one edge
    return {
      totalCount: 1,
      edges: [
        {
          cursor: attendee.id.toString(),
          node: {
            attendee,
            attendanceRecords,
          },
        },
      ],
      pageInfo: {
        hasNextPage: false,
        endCursor: attendee.id.toString(),
      },
      sessions,
    };
  }

  async attendance(
    paginationArgs: CourseAttendeeArgs,
    courseId: ObjectId,
  ): Promise<AttendanceConnection> {
    const [sessions, attendeesConnection] = await Promise.all([
      this.courseSessionRepository.findAll({ course: courseId }, null, {
        sort: { _id: 1 },
      }),
      this.courseAttendeeRepository.paginatedCourseAttendees({
        ...paginationArgs,
        courseId,
      }),
    ]);

    const edges = await Promise.all(
      attendeesConnection.edges.map(async (edge) => {
        if (edge.node.status !== Status.Accepted) {
          return {
            ...edge,
            node: {
              attendee: edge.node,
              attendanceRecords: [],
            },
          };
        } else {
          const existingRecords = await this.attendanceRecordRepository.findAll(
            {
              attendee: edge.node.id,
              session: { $in: sessions.map((s) => s._id) },
            },
            null,
            { sort: { session: 1 } },
          );

          const attendanceRecords: AttendanceRecord[] = [];

          for (const session of sessions) {
            const exists = existingRecords.find(
              (record) => record.session.toString() === session.id,
            );

            if (exists) {
              attendanceRecords.push(toDTO(exists));
            } else {
              const newRecord = await this.attendanceRecordRepository.create({
                session: session._id,
                attendee: edge.node.id,
                hoursAttended: 0,
              });
              attendanceRecords.push(toDTO(newRecord));
            }
          }

          return {
            ...edge,
            node: {
              attendee: edge.node,
              attendanceRecords,
            },
          };
        }
      }),
    );

    return {
      ...attendeesConnection,
      edges,
      sessions,
    };
  }
}
