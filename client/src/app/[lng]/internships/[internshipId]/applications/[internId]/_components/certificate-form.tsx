"use client";
import { ModalBody, ModalFooter } from "@/components/form/modal-form-layout";
import { z } from "zod";

import { FormField } from "@/components/form/form";

import { Button } from "@/components/ui/button";
import { FormContainer } from "@/components/form/form";
import MultipleFileUploadField from "@/components/form/multiple-file-upload-field";
import Spinner from "@/components/spinner";
import useValidation from "@/hooks/use-validation";
import { uploadOrDelete } from "@/lib/utilsClient";
import { ApplicationFragment } from "@/lib/graphql/generated/graphql";
import { useTranslation } from "@/hooks/use-translation";
import { useDialogStore } from "@/stores/dialogStore";
import { useMessageStore } from "@/stores/messageStore";
import { useParams } from "next/navigation";
import { updateOrgFeedback } from "../actions";

export default function CertificateForm({
  application,
  dialogId,
}: {
  application: ApplicationFragment;
  dialogId: string;
}) {
  const { lng } = useParams<{ lng: string }>();
  const { t } = useTranslation(lng, ["validation", "common", "internships"]);

  const { v } = useValidation();

  const closeDialog = useDialogStore((s) => s.closeDialog);
  const setMessage = useMessageStore((s) => s.setMessage);

  const schema = z.object({
    files: z
      .array(z.file({ error: v.required }))
      .min(1, t("minFiles", { value: 1, ns: "validation" }))
      .max(1, t("maxFiles", { value: 1, ns: "validation" })),
  });

  type FormValues = z.input<typeof schema>;

  return (
    <FormContainer schema={schema} defaultValues={{ files: undefined }}>
      {(methods) => (
        <form
          className="flex min-h-0 min-w-0 flex-col gap-4"
          onSubmit={methods.handleSubmit(
            async (vals) => {
              console.log(vals);
              const { url, error } = await uploadOrDelete(
                "internships",
                application.organizationFeedbackUrl,
                vals.files[0],
                application.user.email,
              );

              if (error) {
                return methods.setError("files", { message: error });
              }

              if (url) {
                const res = await updateOrgFeedback(application.id, url);
                setMessage(res.message, res.success);

                if (res.success) {
                  closeDialog(dialogId);
                }
              }
            },
            (err) => console.log(err),
          )}
        >
          <ModalBody className="space-y-6">
            <FormField<FormValues, "files">
              name="files"
              label={t("orgFeedback", { ns: "internships" })}
            >
              {({ field, controlProps, initialize, onError }) => (
                <MultipleFileUploadField
                  {...field}
                  {...controlProps}
                  maxFiles={1}
                  accept={{
                    "application/pdf": [".pdf"],
                  }}
                  fileSources={{
                    internships: application.organizationFeedbackUrl,
                  }}
                  onLoad={initialize}
                  onError={onError}
                />
              )}
            </FormField>
          </ModalBody>
          <ModalFooter pending={methods.formState.isSubmitting}>
            <Button
              type="submit"
              disabled={methods.formState.isSubmitting}
              size="sm"
              className="w-full"
            >
              {methods.formState.isSubmitting ? (
                <Spinner inverted />
              ) : (
                t("submit", { ns: "common" })
              )}
            </Button>
          </ModalFooter>
        </form>
      )}
    </FormContainer>
  );
}
