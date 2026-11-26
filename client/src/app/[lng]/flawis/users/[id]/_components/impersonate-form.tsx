"use client";
import { ModalBody, ModalFooter } from "@/components/form/modal-form-layout";

import { useTransition } from "react";
import { UserFragment } from "@/lib/graphql/generated/graphql";
import { Button } from "@/components/ui/button";
import Spinner from "@/components/spinner";
import { impersonate } from "../actions";
import { useDialogStore } from "@/stores/dialogStore";
import { useMessageStore } from "@/stores/messageStore";

export default function ImpersonateForm({
  user,
  dialogId,
}: {
  user: Pick<UserFragment, "id" | "name">;
  lng: string;
  dialogId: string;
}) {
  const [pending, startTransition] = useTransition();
  const closeDialog = useDialogStore((s) => s.closeDialog);
  const setMessage = useMessageStore((s) => s.setMessage);

  function handleClick() {
    startTransition(async () => {
      const res = await impersonate(user.id);

      setMessage(res.message, res.success);

      if (res.success) {
        closeDialog(dialogId);
      }
    });
  }

  return (
    <>
      <ModalBody className="sm:w-96">
        <h1>Prihlasit sa ako {user.name} ?</h1>
      </ModalBody>
      <ModalFooter pending={pending}>
        <Button
          type="button"
          className="w-full"
          onClick={handleClick}
          disabled={pending}
        >
          {pending ? <Spinner inverted /> : "Potvridt"}
        </Button>
      </ModalFooter>
    </>
  );
}
