import { ObjectId } from "mongodb";
import {
  Arg,
  Args,
  Authorized,
  Ctx,
  FieldResolver,
  Mutation,
  Query,
  Resolver,
  Root,
} from "type-graphql";
import { Service } from "typedi";
import { CourseService } from "../../services/courses/course.service";
import { I18nService } from "../../services/i18n.service";
import {
  Category,
  Course,
  CourseAttendee,
  ElearningAccess,
  ReachCourseConfig,
} from "../../entitites/Course";
import {
  AttendanceConnection,
  CourseArgs,
  CourseConnection,
  CourseInput,
  CourseMutationResponse,
} from "../types/course/course.types";
import { CourseAttendeeService } from "../../services/courses/courseAttendee.service";
import { Context } from "../../util/auth";
import { CourseAttendeeArgs } from "../types/course/courseAttendee.types";
import { Access } from "../../entitites/User";
import { Form } from "../../entitites/Form";
import { FormService } from "../../services/form.service";
import { CategoryService } from "../../services/courses/category.service";
import { Reach360Service } from "../../services/reach360.service";

@Service()
@Resolver(() => Course)
export class CourseResolver {
  constructor(
    private readonly courseService: CourseService,
    private readonly courseAttendeeService: CourseAttendeeService,
    private readonly formService: FormService,
    private readonly categoryService: CategoryService,
    private readonly i18nService: I18nService,
    private readonly reach360Service: Reach360Service,
  ) {}

  @Query(() => Course)
  async course(@Arg("id") id: ObjectId) {
    return await this.courseService.getCourse(id);
  }

  @Query(() => CourseConnection)
  async courses(@Args() args: CourseArgs) {
    return await this.courseService.getPaginatedCourses(args);
  }

  @Authorized([Access.Admin])
  @Query(() => ReachCourseConfig, { nullable: true })
  async courseReachConfig(@Arg("courseId") courseId: ObjectId) {
    return await this.reach360Service.getCourseConfig(courseId);
  }

  @Authorized([Access.Admin])
  @Mutation(() => CourseMutationResponse)
  async createCourse(@Arg("data") data: CourseInput, @Ctx() { user }: Context) {
    const course = await this.courseService.createCourse(data, user!.id);

    return {
      data: course,
      message: this.i18nService.translate("new", {
        ns: "course",
        name: course.name,
      }),
    };
  }

  @Authorized([Access.Admin])
  @Mutation(() => CourseMutationResponse)
  async updateCourse(
    @Arg("id") id: ObjectId,
    @Arg("data") data: CourseInput,
    @Ctx() { user }: Context,
  ) {
    const course = await this.courseService.updateCourse(id, data, user!.id);

    return {
      data: course,
      message: this.i18nService.translate("update", {
        ns: "course",
        name: course.name,
      }),
    };
  }

  @Authorized([Access.Admin])
  @Mutation(() => CourseMutationResponse)
  async deleteCourse(@Arg("id") id: ObjectId) {
    const course = await this.courseService.deleteCourse(id);

    return {
      data: course,
      message: this.i18nService.translate("delete", {
        ns: "course",
        name: course.name,
      }),
    };
  }

  @FieldResolver(() => Form)
  async registrationForm(@Root() { id }: Course) {
    return await this.formService.getLatestCourseForm(id);
  }

  @FieldResolver(() => [Category])
  async categories(@Root() { categories }: Course) {
    return await this.categoryService.getCategories(
      categories.map((c) => c._id),
    );
  }

  @FieldResolver(() => Boolean)
  hasElearning(@Root() { reachCourse }: Course) {
    return Boolean(reachCourse?.courseId);
  }

  @FieldResolver(() => ElearningAccess, { nullable: true })
  async elearningAccess(@Root() { id }: Course, @Ctx() { user }: Context) {
    if (!user) return null;
    return await this.reach360Service.getElearningAccess(id, user.id);
  }

  @FieldResolver(() => CourseAttendee, { nullable: true })
  async attending(@Root() { id }: Course, @Ctx() { user }: Context) {
    if (!user) return null;
    return await this.courseAttendeeService.getAttending(id, user.id);
  }

  @Authorized()
  @FieldResolver(() => AttendanceConnection)
  async attendance(
    @Root() { id }: Course,
    @Args() args: CourseAttendeeArgs,
    @Ctx() { user }: Context,
  ): Promise<AttendanceConnection> {
    return user?.access.includes(Access.Admin)
      ? await this.courseService.attendance(args, id)
      : await this.courseService.myAttendance(id, user!);
  }
}
