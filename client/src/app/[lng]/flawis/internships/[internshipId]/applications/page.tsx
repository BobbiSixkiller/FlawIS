import { getInterns } from "@/app/[lng]/internships/[internshipId]/applications/actions";
import ListInterns from "@/app/[lng]/internships/[internshipId]/applications/_components/list-interns";
import { InternsQueryVariables } from "@/lib/graphql/generated/graphql";

export default async function ApplicationsPage({
  params,
}: {
  params: Promise<{ internshipId: string }>;
}) {
  const { internshipId } = await params;

  const vars: InternsQueryVariables = {
    sort: [],
    filter: { internship: internshipId },
  };

  const initialData = await getInterns(vars);

  // eslint-disable-next-line flawis/server-route-composition -- The entire view is an infinite-scrolling application list with client-owned pagination.
  return (
    <ListInterns
      initialData={initialData}
      vars={vars}
      hrefBase="/internships"
    />
  );
}
