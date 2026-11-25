import { getMe } from "@/app/[lng]/(auth)/actions";
import { getInterns } from "./actions";
import ListInterns from "./_components/list-interns";
import { InternsQueryVariables, Status } from "@/lib/graphql/generated/graphql";
import { getInternship } from "../actions";
import { redirect } from "next/navigation";
import { getInternshipAccess } from "@/lib/internshipAccess";

export default async function ApplicationsPage({
  params,
}: {
  params: Promise<{ internshipId: string }>;
}) {
  const { internshipId } = await params;
  const [user, internship] = await Promise.all([
    getMe(),
    getInternship(internshipId),
  ]);

  const access = getInternshipAccess(user, internship.user);

  if (!access.canManage) {
    redirect(`/${internshipId}`);
  }

  const vars: InternsQueryVariables = {
    sort: [],
    filter: {
      internship: internshipId,
      status: [Status.Eligible, Status.Accepted, Status.Rejected],
    },
  };

  const initialData = await getInterns(vars);

  // eslint-disable-next-line flawis/server-route-composition -- The entire view is an infinite-scrolling application list with client-owned pagination.
  return <ListInterns initialData={initialData} vars={vars} hrefBase="" />;
}
