"use client";
import { ModalBody, ModalFooter } from "@/components/form/modal-form-layout";

import { Status } from "@/lib/graphql/generated/graphql";
import { useParams } from "next/navigation";
import { useTransition } from "react";
import { useTranslation } from "@/hooks/use-translation";
import { useMessageStore } from "@/stores/messageStore";
import { useDialogStore } from "@/stores/dialogStore";
import { Button } from "@/components/ui/button";
import Spinner from "@/components/spinner";
import { GqlMutationResponse } from "@/lib/graphql/actions";

export default function ChangeStatusForm<TData>({
  dialogId,
  status,
  action,
}: {
  status: Status;
  dialogId: string;
  action: () => Promise<GqlMutationResponse<TData>>;
}) {
  const { internId, lng } = useParams<{ internId: string; lng: string }>();
  const [pending, startTransition] = useTransition();

  const closeDialog = useDialogStore((s) => s.closeDialog);
  const setMessage = useMessageStore((s) => s.setMessage);

  const handleClick = () =>
    startTransition(async () => {
      const res = await action();

      setMessage(res.message, res.success);

      if (res.success) {
        closeDialog(dialogId);
      }
    });

  const { t } = useTranslation(lng, ["internships", "common"]);

  return (
    <>
      <ModalBody>
        <p>
          {t("statusChange.body", { ns: "internships", status: t(status) })}
        </p>
      </ModalBody>
      <ModalFooter pending={pending}>
        <Button
          className="w-full"
          type="button"
          disabled={pending}
          onClick={handleClick}
        >
          {pending ? <Spinner inverted /> : t("confirm", { ns: "common" })}
        </Button>
      </ModalFooter>
    </>
  );
}
