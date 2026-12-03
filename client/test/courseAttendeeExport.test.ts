import assert from "node:assert/strict";
import test from "node:test";
import { courseAttendeesCsv } from "../src/app/[lng]/export/course-attendees";
import {
  FieldType,
  Status,
  type CourseAttendanceExportQuery,
} from "../src/lib/graphql/generated/graphql";
import { parseReviewerCsv } from "../src/lib/reviews/csv";

type ExportPage = CourseAttendanceExportQuery["course"];

type Edge = NonNullable<ExportPage["attendance"]["edges"][number]>;

type Form = Edge["node"]["attendee"]["applicationForm"];

const user = {
  name: "Jana",
  email: "jana@example.edu",
  telephone: null,
  organization: "Faculty",
};
const registeredAt = "2026-11-12T13:00:00.000Z";
const textField = {
  id: "reason",
  label: "Why are you interested?",
  type: FieldType.Textarea,
  selectOptions: null,
};
const choice = {
  id: "when",
  label: "Preferred time",
  type: FieldType.Select,
  selectOptions: [{ value: "am", text: "Morning" }],
};
const current = { definition: "course", fields: [textField, choice] };

function application(form: Form, answers: Record<string, unknown>): Edge {
  return {
    node: {
      attendee: {
        status: Status.Applied,
        createdAt: registeredAt,
        user,
        applicationForm: form,
        application: { answers },
      },
      attendanceRecords: [],
    },
  };
}

function page(edges: Edge[]): ExportPage {
  return {
    registrationForm: current,
    attendance: {
      sessions: [],
      edges,
      pageInfo: { hasNextPage: false, endCursor: null },
    },
  };
}

test("interest export includes contact details and submitted answers before acceptance or scheduling", async () => {
  const reason = 'Slovenské právo, najmä "zmluvy"\na prax';
  const csv = await courseAttendeesCsv(async () =>
    page([application(current, { reason, when: "am" })]),
  );

  assert.deepEqual(parseReviewerCsv(csv), [
    {
      name: "Jana",
      status: "Applied",
      email: "jana@example.edu",
      phone: "",
      organization: "Faculty",
      registeredAt,
      "Why are you interested?": reason,
      "Preferred time": "Morning",
    },
  ]);
});

test("empty interest lists download the contact and registration question headings", async () => {
  const csv = await courseAttendeesCsv(async () => page([]));
  assert.equal(
    csv.trimEnd(),
    '"name","status","email","phone","organization","registeredAt","Why are you interested?","Preferred time"',
  );
});

test("all pages use the applicant's choice wording, retain retired questions and list uploaded filenames", async () => {
  const older = {
    definition: "course",
    fields: [
      {
        ...choice,
        label: "Time?",
        type: FieldType.RadioGroup,
        selectOptions: [{ value: "am", text: "Before noon" }],
      },
      { ...textField, id: "alt-email", label: "email" },
      {
        ...textField,
        id: "files",
        label: "Attachments",
        type: FieldType.FileUpload,
      },
    ],
  };
  const first = page([application(current, { when: "am" })]);
  first.attendance.pageInfo = { hasNextPage: true, endCursor: "next" };

  const second = page([
    application(older, {
      when: "am",
      "alt-email": "=1+2",
      files: [
        "http://minio:9000/courses/contact/30bc9e1d-9179-4bf1-ace7-a7527540ffec-motivation-letter.pdf",
        "http://minio:9000/courses/contact/cv.pdf",
      ],
    }),
  ]);

  delete second.registrationForm;
  const cursors: (string | null)[] = [];
  const csv = await courseAttendeesCsv(async (cursor) => {
    cursors.push(cursor);
    return cursor === null ? first : second;
  });
  assert.deepEqual(cursors, [null, "next"]);
  const [a, b] = parseReviewerCsv(csv);
  assert.equal(a["Preferred time"], "Morning");
  assert.equal(a.Attachments, "");
  assert.equal(b["Preferred time"], "Before noon");
  assert.equal(b["Why are you interested?"], "");
  assert.equal(b.email, user.email);
  assert.equal(b["email (2)"], "'=1+2");
  assert.equal(b.Attachments, "motivation-letter.pdf\ncv.pdf");
});

test("session columns preserve attendance hours and online attendance alongside the contact details", async () => {
  const edge = application(current, {});
  edge.node.attendee.status = Status.Accepted;
  edge.node.attendee.user = { ...user, telephone: "+421123456789" };
  edge.node.attendanceRecords = [
    { hoursAttended: 2, online: true },
    { hoursAttended: 0, online: false },
  ];
  const result = page([edge]);
  result.attendance.sessions = [
    { id: "morning", start: registeredAt },
    { id: "afternoon", start: registeredAt },
  ];
  const [row] = parseReviewerCsv(await courseAttendeesCsv(async () => result));
  assert.equal(row.phone, "'+421123456789");
  assert.equal(row["2026-11-12_online"], "true");
  assert.equal(row["2026-11-12_hours"], "2");
  assert.equal(row["2026-11-12_online (2)"], "false");
  assert.equal(row["2026-11-12_hours (2)"], "0");
});
