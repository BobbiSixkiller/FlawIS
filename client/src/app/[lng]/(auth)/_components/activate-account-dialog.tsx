"use client";
import { ModalBody, ModalFooter } from "@/components/form/modal-form-layout";

import { useEffect, useTransition } from "react";
import { UserFragment } from "@/lib/graphql/generated/graphql";
import { useTranslation } from "@/hooks/use-translation";
import { Button } from "@/components/ui/button";
import { activate, resendActivationLink } from "@/app/[lng]/(auth)/actions";

import Spinner from "@/components/spinner";
import Modal from "@/components/modal";
import { useDialogStore } from "@/stores/dialogStore";
import { useMessageStore } from "@/stores/messageStore";

export default function ActivateAccountDialog({
  lng,
  user,
}: {
  lng: string;
  user?: UserFragment;
}) {
  const { t } = useTranslation(lng, "activateAccount");

  const dialogId = "activate";
  const openDialog = useDialogStore((s) => s.openDialog);
  const closeDialog = useDialogStore((s) => s.closeDialog);
  const setMessage = useMessageStore((s) => s.setMessage);

  useEffect(() => {
    if (user) {
      if (!user.verified) {
        openDialog(dialogId);
      } else {
        closeDialog(dialogId);
      }
    }
  }, [closeDialog, openDialog, user]);

  useEffect(() => {
    async function activateCb() {
      const res = await activate();

      if (res) {
        setMessage(res.message, res.success);
      }
    }

    activateCb();
  }, [setMessage]);

  const [isPending, startTransition] = useTransition();

  const onClick = () => {
    startTransition(async () => {
      const res = await resendActivationLink();

      if (res) {
        setMessage(res.message, res.success);
      }
    });
  };

  return (
    <Modal dialogId={dialogId} title={t("heading")} togglerHidden>
      <>
        <ModalBody className="sm:max-w-96">
          <p>{t("body")}</p>
        </ModalBody>
        <ModalFooter pending={isPending}>
          <Button
            className="w-full"
            type="button"
            size="sm"
            disabled={isPending}
            onClick={onClick}
          >
            {isPending ? <Spinner inverted /> : t("button")}
          </Button>
        </ModalFooter>
      </>
    </Modal>
  );
}
