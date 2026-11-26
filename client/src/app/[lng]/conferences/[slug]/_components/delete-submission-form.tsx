"use client";
import { ModalBody, ModalFooter } from "@/components/form/modal-form-layout";

import { useContext, useTransition } from "react";
import { SubmissionFragment } from "@/lib/graphql/generated/graphql";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import Spinner from "@/components/spinner";
import { useDialogStore } from "@/stores/dialogStore";
import { deleteSubmission } from "../actions";
import { useMessageStore } from "@/stores/messageStore";

export default function DeleteSubmissionForm({
  submission,
  lng,
  dialogId,
}: {
  submission: SubmissionFragment;
  lng: string;
  dialogId: string;
}) {
  const { t } = useTranslation(lng, "common");

  const [pending, startTransition] = useTransition();

  const closeDialog = useDialogStore((s) => s.closeDialog);
  const setMessage = useMessageStore((s) => s.setMessage);

  function handleClick() {
    startTransition(async () => {
      const state = await deleteSubmission(submission.id);

      setMessage(state.message, state.success);

      if (state.success) {
        closeDialog(dialogId);
      }
    });
  }

  return (
    <>
      <ModalBody className="sm:w-96">
        <h1>
          {t("deleteConfirm", {
            name: submission.translations[lng as "sk" | "en"]?.name,
          })}
        </h1>
      </ModalBody>
      <ModalFooter pending={pending}>
        <Button
          type="button"
          className="w-full"
          onClick={handleClick}
          disabled={pending}
        >
          {pending ? <Spinner inverted /> : t("confirm")}
        </Button>
      </ModalFooter>
    </>
  );
}
