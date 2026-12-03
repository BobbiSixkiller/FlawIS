import type { TFunction } from "i18next";
import { z } from "zod";
import { validation } from "./form-validation";
import { contactAnswerError } from "./contact-answer";
import { FieldType, type FormFragment } from "../graphql/generated/graphql";

export type RegistrationValues = {
  [key: `field_${string}`]: string | string[] | File[] | undefined;
};

export function createRegistrationSchema(
  fields: FormFragment["fields"],
  t: TFunction<"validation">,
  validate = true,
) {
  const v = validation(t);
  const shape: Record<
    `field_${string}`,
    z.ZodType<
      string | string[] | File[] | undefined,
      string | string[] | File[] | undefined
    >
  > = {};

  for (const field of fields) {
    const name = `field_${field.id}` as const;

    if (field.type === FieldType.Email || field.type === FieldType.Telephone) {
      const text = v
        .string()
        .trim()
        .superRefine((value, ctx) => {
          const error = contactAnswerError(field.type, value);
          if (error) ctx.addIssue({ code: "custom", message: t(error) });
        });

      shape[name] = field.required ? text.min(1, v.required) : text.optional();
    } else if (!validate) {
      shape[name] = z
        .union([z.string(), z.array(z.string()), z.array(z.file())])
        .optional();
    } else if (field.type === FieldType.FileUpload) {
      const files = z
        .array(z.file({ error: v.required }))
        .refine(
          (files) =>
            (!field.required && files.length === 0) ||
            files.length >=
              Math.max(field.required ? 1 : 0, field.minFiles ?? 1),
          t("minFiles", {
            value: Math.max(field.required ? 1 : 0, field.minFiles ?? 1),
          }),
        )
        .max(
          field.maxFiles ?? 10,
          t("maxFiles", { value: field.maxFiles ?? 10 }),
        );

      shape[name] = field.required ? files : files.optional();
    } else {
      shape[name] = field.required
        ? v.string().trim().min(1, v.required)
        : v.string().trim().optional();
    }
  }

  return z.object(shape);
}
