import "reflect-metadata";
import assert from "node:assert/strict";
import test from "node:test";
import { graphql } from "graphql";
import { ObjectId } from "mongodb";
import { buildSchema } from "type-graphql";
import { CourseResolver } from "../src/resolvers/courses/course.resolver";
import { authChecker } from "../src/util/auth";
import { ObjectIdScalar } from "../src/util/scalars";

test("public course details resolve with personal fields scoped to the current viewer", async () => {
  const courseId = new ObjectId();
  const userId = new ObjectId();
  const attendeeId = new ObjectId();
  const lookups: string[] = [];

  const resolver = new CourseResolver(
    { getCourse: async () => ({ id: courseId, name: "Course" }) } as any,
    {
      getAttending: async (course: ObjectId, user: ObjectId) => {
        assert.ok(course.equals(courseId) && user.equals(userId));
        lookups.push("attending");
        return { id: attendeeId };
      },
    } as any,
    {} as any,
    {} as any,
    {} as any,
    {
      getElearningAccess: async (course: ObjectId, user: ObjectId) => {
        assert.ok(course.equals(courseId) && user.equals(userId));
        lookups.push("elearningAccess");
        return { launchUrl: "https://example.test/lesson" };
      },
    } as any,
  );

  const schema = await buildSchema({
    resolvers: [CourseResolver],
    container: { get: () => resolver },
    authChecker,
    scalarsMap: [{ type: ObjectId, scalar: ObjectIdScalar }],
  });
  const detail = {
    schema,
    source: `query($id: ObjectId!) {
      course(id: $id) {
        name
        attending { id }
        elearningAccess { launchUrl }
      }
    }`,
    variableValues: { id: courseId.toHexString() },
  };
  const guest = await graphql({ ...detail, contextValue: { user: null } });
  assert.equal(guest.errors, undefined);

  assert.deepEqual(JSON.parse(JSON.stringify(guest.data)), {
    course: { name: "Course", attending: null, elearningAccess: null },
  });

  assert.deepEqual(lookups, []);

  const signedIn = await graphql({
    ...detail,
    contextValue: { user: { id: userId, access: [] } },
  });
  assert.equal(signedIn.errors, undefined);

  assert.deepEqual(JSON.parse(JSON.stringify(signedIn.data)), {
    course: {
      name: "Course",
      attending: { id: attendeeId.toHexString() },
      elearningAccess: { launchUrl: "https://example.test/lesson" },
    },
  });

  assert.deepEqual(lookups.sort(), ["attending", "elearningAccess"]);
});
