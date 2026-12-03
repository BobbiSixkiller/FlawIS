import { capitalizeFirstLetter, toCSV } from "@/lib/utilsClient";
import { CourseAttendanceExportDocument } from "@/lib/graphql/generated/graphql";
import { executeGqlFetch } from "@/lib/graphql/actions";
import type {
  InternshipAcademicYearsQuery,
  InternsQuery,
} from "@/lib/graphql/generated/graphql";
import { getAttendees } from "../flawis/conferences/[slug]/attendees/actions";
import { courseAttendeesCsv } from "./course-attendees";
import {
  getInterns,
  getInternshipAcademicYears,
} from "../internships/[internshipId]/applications/actions";

type ExportParams = Record<string, string | undefined>;

type ExportFetcher = (params: ExportParams) => Promise<string>;

export const csvExportRegistry: Record<string, ExportFetcher> = {
  conferenceAttendees: async ({ lng, slug }) => {
    if (!lng || !slug) throw new Error("lng and slug are required");

    const allAttendees: any[] = [];
    let after: string | null = null;
    let hasNextPage = true;

    while (hasNextPage) {
      const page = await getAttendees({
        sort: [],
        filter: { conferenceSlug: slug },
        after,
      });

      for (const edge of page.edges || []) {
        if (edge?.node) allAttendees.push(edge.node);
      }

      hasNextPage = page.pageInfo.hasNextPage;
      after = page.pageInfo.endCursor ?? null;
    }

    const rows = allAttendees.flatMap((attendee) => {
      const base = {
        name: attendee.user.name,
        email: attendee.user.email,
        organization:
          attendee.user.__typename === "User"
            ? attendee.user.organization
            : "missing User doc",
        ticket: attendee.ticket.translations.sk.name,
        online: String(attendee.ticket.online),
        variableSymbol: attendee.invoice.issuer.variableSymbol,
        price: attendee.invoice.body.price + attendee.invoice.body.vat,
      };

      if (attendee.submissions?.length) {
        return attendee.submissions.map((submission: any) => ({
          ...base,
          section: submission.section.translations[lng as "sk" | "en"].name,
          submission_name_sk: capitalizeFirstLetter(
            submission.translations.sk.name,
          ),
          submission_name_en: capitalizeFirstLetter(
            submission.translations.en.name,
          ),
          abstract_sk: submission.translations.sk.abstract,
          abstract_en: submission.translations.en.abstract,
          language: submission.presentationLng || "",
          file: submission.fileUrl ? "true" : "false",
        }));
      }

      return [
        {
          ...base,
          section: "",
          submission_name_sk: "",
          submission_name_en: "",
          abstract_sk: "",
          abstract_en: "",
          language: "",
          file: "false",
        },
      ];
    });

    return toCSV(rows);
  },
  courseAttendees: async ({ id }) => {
    if (!id) throw new Error("id is required");

    return courseAttendeesCsv(async (after) => {
      const { data, errors } = await executeGqlFetch(
        CourseAttendanceExportDocument,
        { id, after, firstPage: after === null },
        null,
        undefined,
        "no-store",
      );
      if (errors?.length) throw new Error(errors[0].message);
      return data.course;
    });
  },
  interns: async () => {
    const allInterns: NonNullable<
      InternsQuery["interns"]["edges"][number]
    >["node"][] = [];
    const academicYears = new Map<string, string>();
    let after: string | null = null;
    let internshipsAfter: string | null = null;
    let hasNextPage = true;
    let hasNextInternshipPage = true;

    while (hasNextPage || hasNextInternshipPage) {
      const [page, internshipsPage]: [
        InternsQuery["interns"] | undefined,
        InternshipAcademicYearsQuery["internships"] | undefined,
      ] = await Promise.all([
        hasNextPage ? getInterns({ sort: [], after }) : undefined,
        hasNextInternshipPage
          ? getInternshipAcademicYears({ after: internshipsAfter })
          : undefined,
      ]);

      for (const edge of page?.edges || []) {
        if (edge?.node) allInterns.push(edge.node);
      }

      for (const edge of internshipsPage?.edges || []) {
        if (edge?.node) {
          academicYears.set(edge.node.id, edge.node.academicYear);
        }
      }

      hasNextPage = page?.pageInfo.hasNextPage ?? false;
      after = page?.pageInfo.endCursor ?? null;
      hasNextInternshipPage = internshipsPage?.pageInfo.hasNextPage ?? false;
      internshipsAfter = internshipsPage?.pageInfo.endCursor ?? null;
    }

    const rows = allInterns.map((i) => ({
      name: i.user.name,
      organization: i.organization,
      status: i.status,
      email: i.user.email,
      phone: i.user.telephone,
      class: i.user.studyProgramme,
      semester: i.semester,
      academicYear: academicYears.get(i.internship) ?? "",
    }));

    return toCSV(rows);
  },
};
