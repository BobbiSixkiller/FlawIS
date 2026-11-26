"use client";
import { ModalBody, ModalFooter } from "@/components/form/modal-form-layout";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import Spinner from "../spinner";
import { useParams } from "next/navigation";
import { useTranslation } from "@/hooks/use-translation";
import { useDialogStore } from "@/stores/dialogStore";
import { useMessageStore } from "@/stores/messageStore";
import { GqlMutationResponse } from "@/lib/graphql/actions";

interface ConfirmDeleteFormProps<TData> {
  text: string;
  dialogId: string;
  action: () => Promise<GqlMutationResponse<TData>>;
}

export default function ConfirmDeleteForm<TData>({
  text,
  action,
  dialogId,
}: ConfirmDeleteFormProps<TData>) {
  const [isPending, startTransition] = useTransition();
  const { lng } = useParams<{ lng: string }>();

  const closeDialog = useDialogStore((s) => s.closeDialog);
  const setMessage = useMessageStore((s) => s.setMessage);

  const { t } = useTranslation(lng, "common");

  return (
    <form
      className="flex min-h-0 min-w-0 flex-col gap-4 w-full max-w-sm"
      action={() =>
        startTransition(async () => {
          const res = await action();

          setMessage(res.message, res.success);

          if (res.success) {
            closeDialog(dialogId);
          }
        })
      }
    >
      <ModalBody className="space-y-6">
        <p>{text}</p>
      </ModalBody>
      <ModalFooter pending={isPending}>
        <Button
          variant="destructive"
          type="submit"
          disabled={isPending}
          className="w-full"
        >
          {isPending ? <Spinner inverted /> : t("confirm")}
        </Button>
      </ModalFooter>
    </form>
  );
}
