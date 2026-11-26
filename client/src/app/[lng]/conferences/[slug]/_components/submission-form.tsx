"use client";
import { ModalBody, ModalFooter } from "@/components/form/modal-form-layout";
import { ManuscriptTemplateDownload } from "./manuscript-template-download";
import { z } from "zod";

import { FormField, LocalizedFormField } from "@/components/form/form";

import { Button } from "@/components/ui/button";
import { FormContainer } from "@/components/form/form";
import GenericCombobox from "@/components/form/generic-combobox";
import MultipleFileUploadField from "@/components/form/multiple-file-upload-field";
import Select from "@/components/form/select";
import Spinner from "@/components/spinner";
import { Textarea } from "@/components/ui/textarea";
import useValidation from "@/hooks/use-validation";
import { handleAPIErrors } from "@/lib/utilsClient";
import {
  ConferenceQuery,
  PresentationLng,
  SubmissionFragment,
} from "@/lib/graphql/generated/graphql";
import { useTranslation } from "@/hooks/use-translation";
import { deleteFiles } from "@/lib/minio";
import { useDialogStore } from "@/stores/dialogStore";
import { useMessageStore } from "@/stores/messageStore";
import omit from "lodash/omit.js";
import { useEffect, useRef, useState } from "react";
import { createSubmission, updateSubmission } from "../actions";

async function deleteUploadedFile(url: string) {
  try {
    await deleteFiles([url]);
  } catch (error) {
    console.error("Failed to clean up uploaded submission file:", error);
  }
}

export default function ConferenceSubmissionForm({
  submission,
  conference,
  lng,
  dialogId,
  attendeeId,
}: {
  lng: string;
  submission?: SubmissionFragment;
  conference: Pick<
    ConferenceQuery["conference"],
    "id" | "slug" | "sections" | "manuscriptTemplateFile"
  >;
  dialogId: string;
  attendeeId?: string;
}) {
  const { t } = useTranslation(lng, ["validation", "common", "conferences"]);

  const { v } = useValidation();

  const closeDialog = useDialogStore((s) => s.closeDialog);
  const setMessage = useMessageStore((s) => s.setMessage);
  const submissionId = submission?.id;
  const [pinned, setPinned] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    if (!submissionId) return;
    const controller = new AbortController();

    fetch(
      "/api/conference-review/templates/" +
        conference.id +
        "/manuscript?submission=" +
        submissionId +
        "&metadata=1",
      { signal: controller.signal },
    )
      .then(async (r) => {
        if (r.ok) {
          const data = await r.json();
          if (!controller.signal.aborted) setPinned(data.template);
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, [submissionId, conference.id]);

  const template =
    pinned === undefined ? conference.manuscriptTemplateFile : pinned;
  const originalFile = useRef<File | null>(null);

  const schema = z.object({
    conference: v.string().min(1, v.required),
    section: v.string().min(1, v.required),
    authors: z.array(v.string().email(v.email).min(1, v.required)).default([]),
    files: z
      .array(z.file({ error: v.required }))
      .max(1, t("maxFiles", { value: 1 })),
    presentationLng: z.enum(PresentationLng, { error: v.required }),
    translations: z.object({
      sk: z.object({
        name: v.string().trim().min(1, v.required),
        abstract: v.string().trim().min(1, v.required),
        keywords: z
          .array(v.string().trim().min(1, v.required))
          .min(1, t("keywords", { value: 1 })),
      }),
      en: z.object({
        name: v.string().trim().min(1, v.required),
        abstract: v.string().trim().min(1, v.required),
        keywords: z
          .array(v.string().trim().min(1, v.required))
          .min(1, t("keywords", { value: 1 })),
      }),
    }),
  });

  type FormValues = z.input<typeof schema>;

  return (
    <FormContainer
      schema={schema}
      defaultValues={{
        translations: {
          sk: {
            name: submission?.translations.sk.name || "",
            abstract: submission?.translations.sk.abstract || "",
            keywords: submission?.translations.sk.keywords || [],
          },
          en: {
            name: submission?.translations.en.name || "",
            abstract: submission?.translations.en.abstract || "",
            keywords: submission?.translations.en.keywords || [],
          },
        },
        authors: [],
        files: undefined,
        conference: conference.id,
        section: submission?.section.id,
        presentationLng: (submission?.presentationLng || "") as PresentationLng,
      }}
    >
      {(methods) => (
        <form
          className="flex min-h-0 min-w-0 max-w-full flex-col gap-4 w-full sm:w-96"
          onSubmit={methods.handleSubmit(async (vals) => {
            const selectedFile = vals.files[0];
            const keepsExistingFile =
              Boolean(submission?.fileUrl) &&
              selectedFile === originalFile.current;
            let uploadedUrl: string | undefined;
            let fileUrl: string | null = keepsExistingFile
              ? submission!.fileUrl!
              : null;

            if (selectedFile && !keepsExistingFile) {
              try {
                const response = await fetch(
                  "/api/conference-review/templates/" +
                    conference.id +
                    "/stage" +
                    (submission ? "?submission=" + submission.id : ""),
                  {
                    method: "POST",
                    headers: {
                      "content-type": "application/octet-stream",
                      "x-file-name": encodeURIComponent(selectedFile.name),
                    },
                    body: selectedFile,
                  },
                );
                const result = await response.json();
                if (!response.ok) throw new Error(result.error);
                uploadedUrl = result.url as string;
                fileUrl = uploadedUrl;
              } catch (error) {
                return methods.setError("files", {
                  message:
                    error instanceof Error
                      ? error.message
                      : "Failed to upload file",
                });
              }
            }

            let res;

            if (submission) {
              res = await updateSubmission(
                {
                  id: submission.id,
                  data: { ...omit(vals, "files"), fileUrl },
                },
                attendeeId,
              );
            } else {
              res = await createSubmission({
                data: { ...omit(vals, "files"), fileUrl },
              });
            }

            if (!res.success && uploadedUrl) {
              await deleteUploadedFile(uploadedUrl);
            }

            if (res.errors) {
              handleAPIErrors(res.errors, methods.setError);
            }

            setMessage(res.message, res.success);

            if (res.success) {
              closeDialog(dialogId);
            }
          })}
        >
          <ModalBody className="space-y-6">
            <FormField<FormValues, "section">
              name="section"
              label={t("registration.submission.section", {
                ns: "conferences",
              })}
            >
              {({ field, controlProps }) => (
                <Select
                  {...field}
                  {...controlProps}
                  options={conference.sections.map((s) => ({
                    name: s.translations[lng as "sk" | "en"].name,
                    value: s.id,
                  }))}
                />
              )}
            </FormField>
            <LocalizedFormField<FormValues, `translations.${"sk" | "en"}.name`>
              name={`translations.${lng as "sk" | "en"}.name`}
              lng={lng}
              label={t("registration.submission.name", { ns: "conferences" })}
            >
              {({ field, controlProps }) => (
                <Textarea
                  {...field}
                  {...controlProps}
                  value={field.value ?? ""}
                />
              )}
            </LocalizedFormField>
            <LocalizedFormField<
              FormValues,
              `translations.${"sk" | "en"}.abstract`
            >
              name={`translations.${lng as "sk" | "en"}.abstract`}
              lng={lng}
              label={t("registration.submission.abstract", {
                ns: "conferences",
              })}
            >
              {({ field, controlProps }) => (
                <Textarea
                  {...field}
                  {...controlProps}
                  value={field.value ?? ""}
                />
              )}
            </LocalizedFormField>
            <LocalizedFormField<
              FormValues,
              `translations.${"sk" | "en"}.keywords`
            >
              name={`translations.${lng as "sk" | "en"}.keywords`}
              lng={lng}
              label={t("registration.submission.keywords.label", {
                ns: "conferences",
              })}
            >
              {({ field, controlProps, onError, itemErrors }) => (
                <GenericCombobox<{ id: number; val: string }, string>
                  {...field}
                  {...controlProps}
                  lng={lng}
                  placeholder={t(
                    "registration.submission.keywords.placeholder",
                    {
                      ns: "conferences",
                    },
                  )}
                  defaultOptions={[]}
                  renderOption={(opt) => <span>{opt.val}</span>}
                  getOptionLabel={(opt) => opt.val}
                  getOptionValue={(opt) => opt?.val ?? ""}
                  allowCreateNewOptions
                  multiple
                  onError={onError}
                  itemErrors={itemErrors}
                />
              )}
            </LocalizedFormField>
            <FormField<FormValues, "presentationLng">
              name="presentationLng"
              label={t("registration.submission.lng", { ns: "conferences" })}
            >
              {({ field, controlProps }) => (
                <Select
                  {...field}
                  {...controlProps}
                  options={[
                    { name: PresentationLng.Sk, value: PresentationLng.Sk },
                    { name: PresentationLng.Cz, value: PresentationLng.Cz },
                    { name: PresentationLng.En, value: PresentationLng.En },
                  ]}
                />
              )}
            </FormField>
            <FormField<FormValues, "authors">
              name="authors"
              label={t("registration.submission.authors.label", {
                ns: "conferences",
              })}
              description={t("registration.submission.authors.description", {
                ns: "conferences",
              })}
            >
              {({ field, controlProps, onError, itemErrors }) => (
                <GenericCombobox<{ id: number; val: string }, string>
                  {...field}
                  {...controlProps}
                  lng={lng}
                  placeholder={t(
                    "registration.submission.authors.placeholder",
                    {
                      ns: "conferences",
                    },
                  )}
                  defaultOptions={[]}
                  renderOption={(opt) => <span>{opt.val}</span>}
                  getOptionLabel={(opt) => opt.val}
                  getOptionValue={(opt) => opt?.val ?? ""}
                  allowCreateNewOptions
                  multiple
                  onError={onError}
                  itemErrors={itemErrors}
                />
              )}
            </FormField>
            <ManuscriptTemplateDownload
              conference={{
                id: conference.id,
                manuscriptTemplateFile: template,
              }}
              submission={submission?.id}
              lng={lng}
            />
            <FormField<FormValues, "files">
              name="files"
              label={t("registration.submission.file", {
                ns: "conferences",
              })}
            >
              {({ field, controlProps, initialize, onError }) => (
                <MultipleFileUploadField
                  {...field}
                  {...controlProps}
                  maxFiles={1}
                  accept={{
                    ...(template
                      ? {}
                      : {
                          "application/pdf": [".pdf"],
                          "application/msword": [".doc"],
                        }),
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
                      [".docx"],
                  }}
                  fileSources={{ [conference.slug]: submission?.fileUrl }}
                  onLoad={(files) => {
                    originalFile.current = files[0] ?? null;
                    initialize(files);
                  }}
                  onError={onError}
                />
              )}
            </FormField>
          </ModalBody>
          <ModalFooter pending={methods.formState.isSubmitting}>
            <Button
              type="submit"
              className="w-full"
              disabled={methods.formState.isSubmitting}
            >
              {methods.formState.isSubmitting ? (
                <Spinner inverted />
              ) : (
                t(submission ? "update" : "create", { ns: "common" })
              )}
            </Button>
          </ModalFooter>
        </form>
      )}
    </FormContainer>
  );
}
