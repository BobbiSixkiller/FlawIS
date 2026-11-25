"use server";

import {
  requireRouteRecord,
  requireRouteObjectId,
} from "@/lib/graphql/route-record";

import {
  CreateInternDocument,
  CreateInternMutationVariables,
  DeleteInternDocument,
  DeleteInternshipDocument,
  InternshipDocument,
  UpdateInternDataDocument,
  UpdateInternDataMutationVariables,
} from "@/lib/graphql/generated/graphql";
import { executeGqlFetch, executeGqlMutation } from "@/lib/graphql/actions";
import { cookies } from "next/headers";

export async function getInternship(id: string) {
  requireRouteObjectId(id);
  const hasSession = (await cookies()).has("accessToken");
  const res = await executeGqlFetch(
    InternshipDocument,
    { id },
    {},
    hasSession ? undefined : { revalidate: 3600, tags: [`internships:${id}`] },
    hasSession ? "no-store" : undefined,
  );

  return requireRouteRecord(res, "internship");
}

export async function deleteInternship(id: string) {
  return await executeGqlMutation(
    DeleteInternshipDocument,
    { id },
    (data) => ({
      message: data.deleteInternship.message,
      data: data.deleteInternship.data,
    }),
    { revalidateTags: () => ["internships", `internships:${id}`] },
  );
}

export async function deleteIntern(id: string) {
  return await executeGqlMutation(
    DeleteInternDocument,
    { id },
    (data) => ({
      message: data.deleteIntern.message,
      data: data.deleteIntern.data,
    }),
    {
      revalidateTags: (data) => [
        "internships",
        `internships:${data.deleteIntern.data.internship}`,
      ],
    },
  );
}

export async function createIntern(vars: CreateInternMutationVariables) {
  return await executeGqlMutation(
    CreateInternDocument,
    vars,
    (data) => ({ message: data.createIntern.message }),
    {
      revalidateTags: () => ["internships", `internships:${vars.internshipId}`],
    },
  );
}

export async function changeInternData(
  vars: UpdateInternDataMutationVariables,
) {
  return await executeGqlMutation(
    UpdateInternDataDocument,
    vars,
    (data) => ({
      message: data.updateInternData.message,
      data: data.updateInternData.data,
    }),
    {
      revalidateTags: (data) => [
        "internships",
        `internships:${data.updateInternData.data.internship}`,
      ],
    },
  );
}
