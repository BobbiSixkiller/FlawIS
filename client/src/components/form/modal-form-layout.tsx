"use client";

import {
  createContext,
  useContext,
  type ComponentProps,
  type ReactNode,
} from "react";
import { DialogBody, DialogClose, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

/** Modal supplies dismissal labels. Required workflows omit the cancel label. */
export const ModalLayoutContext = createContext<{
  cancel?: string;
  close: string;
} | null>(null);

/** Forms used on their own pages keep the document as their scroll container. */
export function ModalBody(props: ComponentProps<"div">) {
  const modal = useContext(ModalLayoutContext);
  return modal ? <DialogBody {...props} /> : <div {...props} />;
}

/** Keep this inside the native form so Enter and submit have the same semantics in both layouts. */
export function ModalFooter({
  children,
  pending,
  standaloneClassName,
}: {
  children?: ReactNode;
  pending?: boolean;
  standaloneClassName?: string;
}) {
  const modal = useContext(ModalLayoutContext);
  if (!modal) return <div className={standaloneClassName}>{children}</div>;

  return (
    <DialogFooter>
      {modal.cancel && (
        <DialogClose
          disabled={pending}
          render={<Button type="button" variant="outline" />}
        >
          {children ? modal.cancel : modal.close}
        </DialogClose>
      )}
      {children}
    </DialogFooter>
  );
}
