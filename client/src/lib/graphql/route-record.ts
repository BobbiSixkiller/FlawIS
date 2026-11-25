import { notFound } from "next/navigation";
import type { GraphQLResponse } from "./actions";

/** A malformed database ID cannot identify a route record. */
export function requireRouteObjectId(id: string) {
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
}

/** Only an explicitly missing root record selects the 404 view. Nested errors and invalid responses propagate. */
export function requireRouteRecord<Data, Key extends keyof Data & string>(
  response: GraphQLResponse<Data>,
  key: Key,
): NonNullable<Data[Key]> {
  const errors = response.errors ?? [];

  if (errors.length) {
    const failure = errors.find(
      (error) =>
        error.extensions?.code !== "NOT_FOUND" ||
        error.path?.length !== 1 ||
        error.path[0] !== key,
    );
    if (failure) throw new Error(failure.message);
    notFound();
  }

  const record = response.data?.[key];
  if (record === null) notFound();
  if (record === undefined)
    throw new Error(`Missing GraphQL response field "${key}".`);
  return record;
}
