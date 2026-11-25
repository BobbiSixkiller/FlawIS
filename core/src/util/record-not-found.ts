import { GraphQLError } from "graphql";

/** Keep the localized message and expose a stable code for a missing record. */
export function recordNotFound(message: string): GraphQLError {
  return new GraphQLError(message, { extensions: { code: "NOT_FOUND" } });
}
