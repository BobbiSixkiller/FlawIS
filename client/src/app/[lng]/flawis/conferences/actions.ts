"use server";

import { requireRouteRecord } from "@/lib/graphql/route-record";

import {
  ConferenceDocument,
  ConferencesDocument,
  ConferencesQueryVariables,
  CreateConferenceDocument,
  CreateConferenceMutationVariables,
} from "@/lib/graphql/generated/graphql";
import { executeGqlFetch, executeGqlMutation } from "@/lib/graphql/actions";

export async function getConferences(vars: ConferencesQueryVariables) {
  const res = await executeGqlFetch(
    ConferencesDocument,
    vars,
    {},
    { tags: ["conferences"], revalidate: 3600 },
  );

  if (res.errors?.length) throw new Error(res.errors[0].message);
  if (!res.data?.conferences) throw new Error("Missing conference catalogue.");
  return res.data.conferences;
}

export async function getConference(slug: string) {
  const res = await executeGqlFetch(ConferenceDocument, { slug });

  return requireRouteRecord(res, "conference");
}

export async function createConference(
  vars: CreateConferenceMutationVariables,
) {
  return await executeGqlMutation(
    CreateConferenceDocument,
    vars,
    (data) => ({ message: data.createConference.message }),
    { revalidateTags: () => ["conferences"] },
  );
}
