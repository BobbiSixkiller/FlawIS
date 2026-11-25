import { translate } from "@/lib/i18n";
import { getInternships } from "../../internships/actions";
import ListInternships from "../../internships/_components/list-internships";
import { getAcademicYear } from "@/lib/utilsClient";
import AcademicYearSelect from "../../internships/_components/academic-year-select";
import {
  InternshipSortableField,
  InternshipsQueryVariables,
  SortDirection,
} from "@/lib/graphql/generated/graphql";
import UrlFilter from "@/components/url-filter";
import ExportButton from "@/components/export-button";
import { normalizeQueryValues } from "@/lib/internshipAccess";

export default async function InternshipsPage({
  params,
  searchParams,
}: {
  params: Promise<{ lng: string }>;
  searchParams?: Promise<{
    academicYear?: string;
    organization?: string | string[];
  }>;
}) {
  const { lng } = await params;
  const queryParams = await searchParams;
  const { t } = await translate(lng, "internships");

  const { academicYear } = getAcademicYear();

  const vars: InternshipsQueryVariables = {
    sort: [
      {
        field: InternshipSortableField.CreartedAt,
        direction: SortDirection.Desc,
      },
      {
        field: InternshipSortableField.Organization,
        direction: SortDirection.Asc,
      },
    ],

    filter: {
      academicYear: queryParams?.academicYear ?? academicYear, // Default to current academic year
      organizations: normalizeQueryValues(queryParams?.organization),
    },
  };

  const initialData = await getInternships(vars);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-between">
        <div>
          <h2 className="text-2xl font-bold leading-7 text-foreground sm:truncate sm:text-3xl sm:tracking-tight dark:text-foreground">
            {t("heading")}
          </h2>
          <div className="mt-1 flex flex-col sm:mt-0 sm:flex-row sm:flex-wrap sm:space-x-6 text-muted-foreground text-sm">
            {t("subHeading")}
          </div>
        </div>

        <div className="flex gap-2 items-center">
          <UrlFilter
            lng={lng}
            anchor={{ gap: 6, to: "bottom" }}
            filters={[
              {
                label: t("filters.organizations"),
                type: "multi",
                queryKey: "organization",
                options: initialData.organizations.map((org) => ({
                  label: `${org.organization} - ${org.count}`,
                  value: org.organization,
                })),
              },
            ]}
          />
          <AcademicYearSelect
            selectedYear={queryParams?.academicYear ?? academicYear}
            years={initialData.academicYears.map((y) => y.academicYear)}
          />
          <ExportButton fetchUrl="/export?type=interns" />
        </div>
      </div>

      {initialData && (
        <ListInternships
          initialData={initialData}
          vars={vars}
          hrefBase="/internships"
        />
      )}
    </div>
  );
}
