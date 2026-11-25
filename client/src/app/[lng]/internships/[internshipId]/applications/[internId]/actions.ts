"use server";

import { notFound } from "next/navigation";
import {
  requireRouteRecord,
  requireRouteObjectId,
} from "@/lib/graphql/route-record";

import {
  InternDocument,
  UpdateOrgFeedbackDocument,
} from "@/lib/graphql/generated/graphql";
import { executeGqlFetch, executeGqlMutation } from "@/lib/graphql/actions";

export async function getIntern(id: string, internshipId: string) {
  requireRouteObjectId(id);
  const res = await executeGqlFetch(
    InternDocument,
    { id },
    null,
    undefined,
    "no-store",
  );
  const intern = requireRouteRecord(res, "intern");
  if (intern.internship !== internshipId.toLowerCase()) notFound();
  return intern;
}

export async function updateOrgFeedback(id: string, fileUrl: string | null) {
  return await executeGqlMutation(
    UpdateOrgFeedbackDocument,
    { id, fileUrl },
    (data) => ({
      message: data.updateOrgFeedback.message,
      data: data.updateOrgFeedback.data,
    }),
    {
      revalidateTags: (data) => [
        "internships",
        `internships:${data.updateOrgFeedback.data.internship}`,
      ],
    },
  );
}
