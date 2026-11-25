import { recordNotFound } from "../../util/record-not-found";
import { Service } from "typedi";
import { Intern, Semester, Status } from "../../entitites/Internship";
import { InternArgs } from "../../resolvers/types/internship.types";
import { ObjectId } from "mongodb";
import { I18nService } from "../i18n.service";
import { InternshipService } from "./internship.service";
import { getAcademicYear, toDTO } from "../../util/helpers";
import { Access } from "../../entitites/User";
import { UserService } from "../user.service";
import { RmqService, RoutingKey } from "../rmq.service";
import { MinioService } from "../minio.service";
import mongoose from "mongoose";
import { InternRepository } from "../../repositories/intern.repository";
import { CtxUser } from "../../util/types";
import { UserRepository } from "../../repositories/user.repository";

@Service()
export class InternService {
  constructor(
    private readonly internRepository: InternRepository,
    private readonly internshipService: InternshipService,
    private readonly userService: UserService,
    private readonly userRepository: UserRepository,
    private readonly i18nService: I18nService,
    private readonly rmqService: RmqService,
    private readonly minioService: MinioService,
  ) {}

  async getInterns(args: InternArgs, ctxUser: CtxUser) {
    const isAdmin = ctxUser.access.includes(Access.Admin);
    const isOrganization =
      !isAdmin && ctxUser.access.includes(Access.Organization);

    if (isOrganization && args.filter?.internship) {
      await this.internshipService.assertCanManageInternship(
        args.filter.internship,
        ctxUser,
      );
    } else if (!isAdmin) {
      throw new Error("Not allowed!");
    }

    return await this.internRepository.paginatedInterns(args);
  }

  async getById(id: ObjectId, ctxUser: CtxUser) {
    const intern = await this.getInternOrThrow(id);
    await this.internshipService.assertCanManageInternship(
      intern.internship as ObjectId,
      ctxUser,
    );

    return toDTO(intern);
  }

  async countApplications(internshipId: ObjectId, status?: Status[]) {
    return await this.internRepository.countDocuments({
      internship: internshipId,
      ...(status ? { status: { $in: status } } : {}),
    });
  }

  async getByUserInternship(userId: ObjectId, internshipId: ObjectId) {
    const intern = await this.internRepository.findOne({
      "user._id": userId,
      internship: internshipId,
    });

    if (!intern) {
      throw new Error(this.i18nService.translate("notFound", { ns: "intern" }));
    }

    return toDTO(intern);
  }

  async createIntern(
    ctxUser: CtxUser,
    internshipId: ObjectId,
    fileUrls: string[],
    semester: Semester,
    hostname: string,
  ): Promise<Intern> {
    if (
      ctxUser.access.includes(Access.Admin) ||
      ctxUser.access.includes(Access.Organization) ||
      !ctxUser.access.includes(Access.Student)
    ) {
      throw new Error("Not allowed!");
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const user = await this.userService.getUser(ctxUser.id);

      if (!user.organization || !user.telephone || !user.studyProgramme) {
        throw new Error(this.i18nService.translate("user", { ns: "intern" }));
      }

      const { startDate, endDate } = getAcademicYear();

      // Count documents within the transaction
      const count = await this.internRepository.countDocuments(
        {
          "user._id": user.id,
          createdAt: { $gte: startDate, $lte: endDate },
          status: { $ne: Status.Rejected },
        },
        { session },
      );

      if (count >= 2) {
        throw new Error(
          this.i18nService.translate("applicationLimitReached", {
            ns: "intern",
          }),
        );
      }

      // Fetch internship (ensure it exists)
      const internship = await this.internshipService.getInternship(
        internshipId,
        ctxUser,
      );

      // Create the document within the transaction
      const newIntern = await this.internRepository.create(
        {
          organization: internship.organization,
          internship: internship.id,
          user: {
            _id: user.id,
            name: user.name,
            email: user.email,
            telephone: user.telephone,
            studyProgramme: user.studyProgramme,
            address: user.address,
          },
          status: Status.Applied,
          fileUrls,
          semester,
        },
        { session },
      );

      await this.rmqService.produceMessage(
        JSON.stringify({
          locale: this.i18nService.language(),
          hostname,
          name: user.name,
          email: user.email,
          internshipId: internship.id,
          organization: internship.organization,
        }),
        "mail.internships.applied",
        session,
      );

      await session.commitTransaction();

      return toDTO(newIntern);
    } catch (err) {
      await session.abortTransaction();
      throw err;
    } finally {
      session.endSession();
    }
  }

  async changeStatus(
    status: Status,
    id: ObjectId,
    ctxUser: CtxUser,
    hostname: string,
  ) {
    const existingIntern = await this.getInternOrThrow(id);
    await this.internshipService.assertCanManageInternship(
      existingIntern.internship as ObjectId,
      ctxUser,
    );

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const intern = await this.internRepository.findOneAndUpdate(
        { _id: id },
        { status },
        session,
      );

      if (!intern) {
        throw new Error(
          this.i18nService.translate("notFound", { ns: "intern" }),
        );
      }

      await this.rmqService.produceMessage(
        JSON.stringify({
          locale: this.i18nService.language(),
          hostname,
          name: intern.user.name,
          email: intern.user.email,
          internshipId: intern.internship,
          organization: intern.organization,
        }),
        `mail.internships.${status.toLowerCase()}` as RoutingKey,
        session,
      );

      await session.commitTransaction();

      return toDTO(intern);
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  async updateInternData(
    fileUrls: string[],
    id: ObjectId,
    user: CtxUser,
    semester: Semester,
  ) {
    const existingIntern = await this.getInternOrThrow(id);
    const isAdmin = user.access.includes(Access.Admin);
    const isOwningStudent =
      !isAdmin &&
      user.access.includes(Access.Student) &&
      !user.access.includes(Access.Organization) &&
      existingIntern.user.id.toString() === user.id.toString();

    if (!isAdmin && !isOwningStudent) {
      throw new Error("Not allowed!");
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const intern = await this.internRepository.findOneAndUpdate(
        { _id: id },
        { $set: { fileUrls, semester } },
        session,
      );

      if (!intern) {
        throw new Error(
          this.i18nService.translate("notFound", { ns: "intern" }),
        );
      }

      await session.commitTransaction();

      return toDTO(intern);
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  async deleteIntern(id: ObjectId, ctxUser: CtxUser) {
    const existingIntern = await this.getInternOrThrow(id);
    const isAdmin = ctxUser.access.includes(Access.Admin);
    const isOwningStudent =
      !isAdmin &&
      ctxUser.access.includes(Access.Student) &&
      !ctxUser.access.includes(Access.Organization) &&
      existingIntern.user.id.toString() === ctxUser.id.toString();

    if (!isAdmin && !isOwningStudent) {
      throw new Error("Not allowed!");
    }

    if (isAdmin && existingIntern.status !== Status.Rejected) {
      throw new Error(
        this.i18nService.translate("deleteRejectedOnly", { ns: "intern" }),
      );
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const intern = await this.internRepository.findOneAndDelete(
        { _id: id },
        { session },
      );

      if (!intern) {
        throw new Error(
          this.i18nService.translate("notFound", { ns: "intern" }),
        );
      }

      await this.minioService.deleteFiles(intern.fileUrls);

      if (intern.organizationFeedbackUrl) {
        await this.minioService.deleteFiles([intern.organizationFeedbackUrl]);
      }

      await session.commitTransaction();

      return toDTO(intern);
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  async updateOrganizationFeedbackUrl(
    id: ObjectId,
    user: CtxUser,
    fileUrl: string,
  ) {
    const existingIntern = await this.getInternOrThrow(id);
    await this.internshipService.assertCanManageInternship(
      existingIntern.internship as ObjectId,
      user,
    );

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const intern = await this.internRepository.findOneAndUpdate(
        { _id: id },
        { organizationFeedbackUrl: fileUrl },
        session,
      );

      if (!intern) {
        throw new Error(
          this.i18nService.translate("notFound", { ns: "intern" }),
        );
      }

      await session.commitTransaction();

      return toDTO(intern);
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  async notifyAdminsOfAppliedInterns() {
    const { startDate, endDate } = getAcademicYear();

    // Count intern documents with status "APPLIED" for the current academic year.
    const count = await this.internRepository.countDocuments({
      status: Status.Applied,
      createdAt: { $gte: startDate, $lte: endDate },
    });

    if (count > 0) {
      console.log("Sending notifications to Dominika and Matus");
      const admins = await this.userRepository.findAll({
        email: {
          $in: [
            "dominika.vesela@flaw.uniba.sk",
            "matus.muransky@flaw.uniba.sk",
          ],
        },
      });

      await Promise.all(
        admins.map((admin) =>
          this.rmqService.produceMessage(
            JSON.stringify({
              locale: this.i18nService.language(),
              name: admin.name,
              email: admin.email,
              hostname:
                process.env.NODE_ENV === "production"
                  ? "flawis.flaw.uniba.sk"
                  : "flawis-staging.flaw.uniba.sk",
              count,
            }),
            "mail.internships.admin",
          ),
        ),
      );
    }
  }

  async notifyOrgsOfEligibleInterns() {
    const internshipsWithEligibleInterns =
      await this.internRepository.internshipsWithEligibleInterns();

    for (const data of internshipsWithEligibleInterns) {
      console.log(
        `Sending notification to ${data.user.email} of ${data.internship.organization}`,
      );

      await this.rmqService.produceMessage(
        JSON.stringify({
          locale: data.internship.language,
          name: data.user.name,
          email: data.user.email,
          organization: data.internship.organization,
          internshipId: data.internship.id,
          hostname:
            process.env.NODE_ENV === "production"
              ? "internships.flaw.uniba.sk"
              : "internships-staging.flaw.uniba.sk",
          count: data.count,
        }),
        "mail.internships.org",
      );
    }
  }

  private async getInternOrThrow(id: ObjectId) {
    const intern = await this.internRepository.findOne({ _id: id });

    if (!intern) {
      throw recordNotFound(
        this.i18nService.translate("notFound", { ns: "intern" }),
      );
    }

    return intern;
  }
}
