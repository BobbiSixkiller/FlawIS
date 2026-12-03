import isEmail from "validator/lib/isEmail";
import { isValidPhoneNumber } from "libphonenumber-js/min";
import { FieldType } from "../graphql/generated/graphql";

/** Returns the format error for a supplied contact answer. The form controls whether an answer is required. */
export function contactAnswerError(type: FieldType, answer: string) {
  const text = answer.trim();
  if (!text) return;
  if (type === FieldType.Email && !isEmail(text)) return "email";
  if (type === FieldType.Telephone && !isValidPhoneNumber(text))
    return "internationalPhone";
}
