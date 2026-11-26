"use client";
import { ModalBody, ModalFooter } from "@/components/form/modal-form-layout";
import { z } from "zod";

import { FormField } from "@/components/form/form";

import { Button } from "@/components/ui/button";
import Editor from "@/components/form/editor/editor";
import useDefaultContent from "@/hooks/use-default-content";
import { FormContainer } from "@/components/form/form";
import Spinner from "@/components/spinner";
import useValidation from "@/hooks/use-validation";
import { useTranslation } from "@/hooks/use-translation";
import { useDialogStore } from "@/stores/dialogStore";
import { useMessageStore } from "@/stores/messageStore";
import { useParams } from "next/navigation";
import { createInternship, updateInternship } from "../actions";

export default function InternshipForm({
  data,
  dialogId,
  organization,
}: {
  data?: { id: string; description: string };
  organization?: string | null;
  dialogId: string;
}) {
  const { lng } = useParams<{ lng: string }>();
  const { t } = useTranslation(lng, ["internships", "common"]);
  const { closeDialog } = useDialogStore();

  const { v } = useValidation();

  const { defaultInternshipEditorContent } = useDefaultContent(
    lng,
    organization,
  );

  const setMessage = useMessageStore((s) => s.setMessage);

  const schema = z.object({ description: v.string().min(1, v.required) });

  type FormValues = z.input<typeof schema>;

  return (
    <FormContainer
      schema={schema}
      defaultValues={{
        description: data?.description || defaultInternshipEditorContent,
      }}
    >
      {(methods) => (
        <form
          className="flex min-h-0 min-w-0 max-w-full flex-col gap-4 w-full"
          onSubmit={methods.handleSubmit(async (vals) => {
            let state;

            if (data) {
              state = await updateInternship({ id: data.id, input: vals });
            } else {
              state = await createInternship(vals);
            }

            setMessage(state.message, state.success);

            if (state && state.success) {
              closeDialog(dialogId);
            }
          })}
        >
          <ModalBody className="space-y-6">
            <FormField<FormValues, "description">
              name="description"
              label={t("editor.label")}
            >
              {({ field, controlProps }) => (
                <Editor {...field} {...controlProps} />
              )}
            </FormField>
          </ModalBody>
          <ModalFooter pending={methods.formState.isSubmitting}>
            <Button
              type="submit"
              className="w-full sm:w-fit"
              disabled={methods.formState.isSubmitting}
            >
              {methods.formState.isSubmitting ? (
                <Spinner inverted />
              ) : data ? (
                t("confirm", { ns: "common" })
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
