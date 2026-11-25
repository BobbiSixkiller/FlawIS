"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import useMounted from "@/hooks/use-mounted";
import { z } from "zod";
import { localizedText as tr } from "@/lib/i18n/text";
import { mutate, errorText } from "@/lib/reviews/ux";
import { Button } from "@/components/ui/button";
import {
  ConfirmDialog,
  FormDialog,
  SelectField,
  TextField,
} from "@/components/form/form-dialog";

export function AddCoordinator({
  lng,
  conference,
  sections,
  isAdmin,
}: {
  lng: string;
  conference: string;
  sections: { label: string; value: string }[];
  isAdmin: boolean;
}) {
  const router = useRouter();
  const t = tr(lng);
  const mounted = useMounted();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button disabled={!mounted} onClick={() => setOpen(true)}>
        {t("Pridať koordinátora", "Add coordinator")}
      </Button>
      {open && (
        <FormDialog
          formatError={(error) => errorText(error, lng)}
          title={t("Pridať koordinátora", "Add coordinator")}
          description={t(
            "Zadajte e-mail existujúceho overeného účtu FlawIS.",
            "Enter the email of an existing verified FlawIS account.",
          )}
          lng={lng}
          defaultValues={{ email: "", section: "" }}
          schema={z.object({
            email: z.email(t("Zadajte platný e-mail.", "Enter a valid email.")),
            section: isAdmin
              ? z.string()
              : z.string().min(1, t("Vyberte sekciu.", "Choose a section.")),
          })}
          onClose={() => setOpen(false)}
          onSubmit={async (data) => {
            await mutate("grant", {
              conference,
              email: data.email,
              section: data.section || undefined,
            });
            router.refresh();
          }}
        >
          {() => (
            <>
              <TextField name="email" type="email" label="E-mail" />
              <SelectField
                name="section"
                label={t("Rozsah oprávnení", "Access scope")}
                empty={
                  isAdmin
                    ? t("Celá konferencia", "Whole conference")
                    : t("Vyberte sekciu", "Choose a section")
                }
                options={sections}
              />
            </>
          )}
        </FormDialog>
      )}
    </>
  );
}

export function RemoveCoordinator({
  lng,
  id,
  person,
}: {
  lng: string;
  id: string;
  person: string;
}) {
  const router = useRouter();
  const t = tr(lng);
  const mounted = useMounted();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" disabled={!mounted} onClick={() => setOpen(true)}>
        {t("Odobrať", "Remove")}
      </Button>
      {open && (
        <ConfirmDialog
          formatError={(error) => errorText(error, lng)}
          title={t("Odobrať koordinátora", "Remove coordinator")}
          description={`${person}. ${t("Používateľ stratí toto oprávnenie. História zostane zachovaná.", "The user loses this access grant. History is preserved.")}`}
          lng={lng}
          onClose={() => setOpen(false)}
          onConfirm={async () => {
            await mutate("revoke", { id });
            router.refresh();
          }}
        />
      )}
    </>
  );
}
