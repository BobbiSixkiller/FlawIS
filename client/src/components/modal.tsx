"use client";
import { type ReactNode, Suspense, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { useParams, usePathname, useRouter } from "next/navigation";
import { ModalLayoutContext } from "./form/modal-form-layout";
import Spinner from "./spinner";
import { useDialogStore } from "@/stores/dialogStore";
import { useTranslation } from "@/hooks/use-translation";

interface ModalProps {
  dialogId: string;
  isInterceptingRoute?: boolean;
  redirect?: string;
  title?: string;
  togglerHidden?: boolean;
  /** Wizard dialogs fill the viewport at every breakpoint. */
  layout?: "dialog" | "wizard";
  children: ReactNode;
}

export default function Modal({
  dialogId,
  title,
  children,
  togglerHidden = false,
  layout = "dialog",
  isInterceptingRoute = false,
}: ModalProps) {
  const router = useRouter();
  const path = usePathname();
  const { lng } = useParams<{ lng: string }>();
  const { t } = useTranslation(lng, "common");
  const returning = useRef(false);
  const isOpen = useDialogStore((s) => s.isDialogOpen(dialogId));
  const openDialog = useDialogStore((s) => s.openDialog);
  const closeDialog = useDialogStore((s) => s.closeDialog);

  useEffect(() => {
    if (isInterceptingRoute) openDialog(dialogId);
    return () => closeDialog(dialogId);
  }, [dialogId, isInterceptingRoute, openDialog, closeDialog, path]);

  return (
    <Dialog
      open={isOpen}
      disablePointerDismissal={togglerHidden}
      onOpenChange={(open) => {
        if (open || togglerHidden) return;
        returning.current = isInterceptingRoute;
        closeDialog(dialogId);
      }}
      onOpenChangeComplete={(open) => {
        if (!open && returning.current) {
          returning.current = false;
          router.back();
        }
      }}
    >
      <DialogContent
        showCloseButton={!togglerHidden}
        closeLabel={t("close")}
        fullScreen={layout === "wizard"}
        className={
          layout === "dialog"
            ? "sm:w-fit sm:min-w-96 sm:max-w-[min(48rem,calc(100%-2rem))]"
            : undefined
        }
      >
        <DialogHeader className={title ? undefined : "min-h-6"}>
          <DialogTitle className={title ? "pr-8 text-xl" : "sr-only"}>
            {title ?? t("dialog")}
          </DialogTitle>
        </DialogHeader>
        <ModalLayoutContext.Provider
          value={{
            cancel: togglerHidden ? undefined : t("cancel"),
            close: t("close"),
          }}
        >
          <Suspense fallback={<Spinner className="flex justify-center" />}>
            {children}
          </Suspense>
        </ModalLayoutContext.Provider>
      </DialogContent>
    </Dialog>
  );
}
