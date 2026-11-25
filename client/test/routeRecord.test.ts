import assert from "node:assert/strict";
import test from "node:test";
import { GraphQLError } from "graphql";
import {
  requireRouteObjectId,
  requireRouteRecord,
} from "../src/lib/graphql/route-record";

const notFound = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };
const data = { conference: null };

const missing = new GraphQLError("Konferencia nebola nájdená!", {
  path: ["conference"],
  extensions: { code: "NOT_FOUND" },
});

test("a missing record and a malformed ObjectId select the same route fallback", () => {
  assert.throws(
    () => requireRouteRecord({ data, errors: [missing] }, "conference"),
    notFound,
  );
  assert.throws(() => requireRouteRecord({ data }, "conference"), notFound);
  assert.throws(() => requireRouteObjectId("missing"), notFound);
  requireRouteObjectId("0123456789ABCDEF01234567");
});

test("a found record can have empty collections and optional settings", () => {
  const conference = { sections: [], questionnaire: null };
  assert.equal(
    requireRouteRecord({ data: { conference } }, "conference"),
    conference,
  );
});

test("nested record errors, unavailable data, and unexpected failures stay errors", () => {
  const nested = new GraphQLError("Missing related record", {
    path: ["conference", "sections", 0],
    extensions: { code: "NOT_FOUND" },
  });

  const failure = new GraphQLError("Connection failed", {
    path: ["conference"],
  });

  for (const error of [nested, failure]) {
    assert.throws(
      () =>
        requireRouteRecord({ data, errors: [missing, error] }, "conference"),
      { message: error.message },
    );
  }

  assert.throws(
    () => requireRouteRecord({ data: { conference: undefined } }, "conference"),
    /Missing GraphQL response field/,
  );
});
