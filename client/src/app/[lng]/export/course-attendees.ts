import { stringify } from "csv-stringify/sync";
import {
  FieldType,
  type CourseAttendanceExportQuery,
} from "@/lib/graphql/generated/graphql";

type ExportPage = CourseAttendanceExportQuery["course"];

type AttendanceEdge = NonNullable<ExportPage["attendance"]["edges"][number]>;

type ApplicationField =
  AttendanceEdge["node"]["attendee"]["applicationForm"]["fields"][number];

function answerText(field: ApplicationField, value: unknown): string {
  if (field.type === FieldType.FileUpload && Array.isArray(value)) {
    // Course uploads prefix the stored filename with a UUID.
    return value
      .filter((file): file is string => typeof file === "string")
      .map((file) =>
        file
          .slice(file.lastIndexOf("/") + 1)
          .replace(/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}-/i, ""),
      )
      .join("\n");
  }

  if (typeof value !== "string") return "";

  if (field.type === FieldType.RadioGroup || field.type === FieldType.Select) {
    return (
      field.selectOptions?.find((option) => option?.value === value)?.text ??
      value
    );
  }

  return value;
}

/** Export the caller's visible attendance pages, including questions retired since an applicant registered. */
export async function courseAttendeesCsv(
  fetchPage: (after: string | null) => Promise<ExportPage>,
): Promise<string> {
  const rows: Record<string, string>[] = [];
  const sessionColumns = new Map<string, string>();
  const questions = new Map<string, string>();
  let after: string | null = null;

  while (true) {
    const { registrationForm, attendance } = await fetchPage(after);

    if (registrationForm) {
      for (const field of registrationForm.fields) {
        questions.set(
          `field_${registrationForm.definition}_${field.id}`,
          field.label,
        );
      }
    }

    const sessions = attendance.sessions.map((session) => {
      if (!session) return null;
      const date = new Date(session.start).toISOString().slice(0, 10);
      const online = `session_${session.id}_online`;
      const hours = `session_${session.id}_hours`;
      sessionColumns.set(online, `${date}_online`);
      sessionColumns.set(hours, `${date}_hours`);
      return { online, hours };
    });

    for (const edge of attendance.edges) {
      if (!edge) continue;
      const { attendee, attendanceRecords } = edge.node;
      const { user, applicationForm, application } = attendee;
      const row: Record<string, string> = {
        name: user.name,
        status: attendee.status,
        email: user.email,
        phone: user.telephone ?? "",
        organization: user.organization,
        registeredAt: attendee.createdAt,
      };

      for (const field of applicationForm.fields) {
        const key = `field_${applicationForm.definition}_${field.id}`;
        if (!questions.has(key)) questions.set(key, field.label);
        row[key] = answerText(field, application.answers[field.id]);
      }

      attendanceRecords.forEach((record, index) => {
        const session = sessions[index];

        if (record && session) {
          row[session.online] = String(record.online ?? false);
          row[session.hours] = String(record.hoursAttended);
        }
      });

      rows.push(row);
    }

    if (!attendance.pageInfo.hasNextPage) break;
    const next = attendance.pageInfo.endCursor;
    if (!next || next === after)
      throw new Error("Missing next course attendance page.");
    after = next;
  }

  const headers = [
    "name",
    "status",
    "email",
    "phone",
    "organization",
    "registeredAt",
  ];
  const columns = headers.map((header) => ({ key: header, header }));
  const used = new Set(headers);

  for (const [key, label] of [...sessionColumns, ...questions]) {
    let header = label;
    for (let suffix = 2; used.has(header); suffix++)
      header = `${label} (${suffix})`;
    used.add(header);
    columns.push({ key, header });
  }

  return stringify(rows, {
    columns,
    header: true,
    quoted_string: true,
    escape_formulas: true,
  });
}
