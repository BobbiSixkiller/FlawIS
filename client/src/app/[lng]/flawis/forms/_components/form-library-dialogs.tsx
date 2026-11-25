"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import FormEditor from "./form-editor";
import useMounted from "@/hooks/use-mounted";
import { z } from "zod";
import { useRouter, useSearchParams } from "next/navigation";
import {
  type FormFragment,
  type FormLibraryQuery,
} from "@/lib/graphql/generated/graphql";
import { getFormVersions } from "@/lib/reviews/actions";
import { mutate, errorText } from "@/lib/reviews/ux";
import { localizedText as tr } from "@/lib/i18n/text";
import { AnswerFields } from "@/components/form/answer-fields";
import { Button } from "@/components/ui/button";
import { ErrorAlert } from "@/components/form/field-controls";
import {
  FormDialog,
  SelectField,
  ViewDialog,
  ConfirmDialog,
} from "@/components/form/form-dialog";

type Definition = Pick<
  FormLibraryQuery["formLibrary"][number],
  "id" | "name" | "description"
>;

type NamedVersion = { name: string; form: FormFragment };

type Editor = { definition?: Definition; version?: FormFragment };

const LibraryContext = createContext<{
  pending: boolean;
  error: string;
  create: () => void;
  load: (definition: Definition, edit?: boolean) => Promise<void>;
  archive: (definition: Definition) => void;
} | null>(null);

function useLibraryDialogs() {
  const dialogs = useContext(LibraryContext);
  if (!dialogs)
    throw new Error("Form library controls require FormLibraryDialogs.");
  return dialogs;
}

export function CreateFormButton({ lng }: { lng: string }) {
  const { create } = useLibraryDialogs();
  const mounted = useMounted();
  const t = tr(lng);
  return (
    <Button disabled={!mounted} onClick={create}>
      {t("Vytvoriť formulár", "Create form")}
    </Button>
  );
}

export function FormActions({
  definition,
  lng,
}: {
  definition: Definition;
  lng: string;
}) {
  const { pending, load, archive } = useLibraryDialogs();
  const mounted = useMounted();
  const t = tr(lng);
  return (
    <>
      <Button
        variant="outline"
        disabled={!mounted || pending}
        onClick={() => load(definition, true)}
      >
        {t("Upraviť novú verziu", "Edit new version")}
      </Button>
      <Button
        variant="ghost"
        disabled={!mounted || pending}
        onClick={() => load(definition)}
      >
        {t("Verzie a použitie", "Versions and use")}
      </Button>
      <Button
        variant="ghost"
        disabled={!mounted}
        onClick={() => archive(definition)}
      >
        {t("Archivovať", "Archive")}
      </Button>
    </>
  );
}

export function FormLibraryError() {
  return <ErrorAlert message={useLibraryDialogs().error} />;
}

export default function FormLibraryDialogs({
  children,
  initialHistory,
  courses,
  lng,
}: {
  children: ReactNode;
  initialHistory: { definition: Definition; versions: FormFragment[] } | null;
  courses: { id: string; name: string }[];
  lng: string;
}) {
  const t = tr(lng);
  const router = useRouter();
  const params = useSearchParams();
  const [editor, setEditor] = useState<Editor | null>(null);

  const [history, setHistory] = useState<{
    definition: Definition;
    versions: FormFragment[];
  } | null>(initialHistory);

  const [preview, setPreview] = useState<NamedVersion | null>(null);
  const [binding, setBinding] = useState<NamedVersion | null>(null);
  const [archiving, setArchiving] = useState<Definition | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function closeSelectedForm() {
    if (!params.has("form")) return;
    const next = new URLSearchParams(params);
    next.delete("form");
    router.replace(`/forms${next.size ? `?${next}` : ""}`, { scroll: false });
  }

  async function load(definition: Definition, edit = false) {
    setPending(true);
    setError("");

    try {
      const versions = await getFormVersions(definition.id);

      if (edit) setEditor({ definition, version: versions[0] });
      else setHistory({ definition, versions });
    } catch (e) {
      setError(errorText(e, lng));
    } finally {
      setPending(false);
    }
  }

  return (
    <LibraryContext.Provider
      value={{
        pending,
        error,
        create: () => setEditor({}),
        load,
        archive: setArchiving,
      }}
    >
      {children}
      {editor && (
        <FormEditor
          key={`${editor.definition?.id || "new"}:${editor.version?.id || "new"}`}
          editor={editor}
          createDefinition={(data) =>
            mutate<{ id: string }>("createForm", data)
          }
          publishVersion={(data) => mutate("publishForm", data)}
          lng={lng}
          onClose={() => {
            setEditor(null);
            closeSelectedForm();
          }}
          onSaved={() => router.refresh()}
        />
      )}
      {history && (
        <ViewDialog
          lng={lng}
          title={`${history.definition.name} · ${t("Verzie", "Versions")}`}
          onClose={() => {
            setHistory(null);
            closeSelectedForm();
          }}
        >
          <div className="flex flex-col gap-3">
            {history.versions.map((v) => (
              <div key={v.id} className="flex flex-wrap items-center gap-2">
                <span>
                  v{v.version} · {v.fields.length} {t("polí", "fields")}
                </span>
                <Button
                  variant="outline"
                  onClick={() => {
                    setHistory(null);
                    setPreview({ name: history.definition.name, form: v });
                  }}
                >
                  {t("Náhľad", "Preview")}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setHistory(null);
                    setEditor({ definition: history.definition, version: v });
                  }}
                >
                  {t(
                    "Použiť ako základ novej verzie",
                    "Use as a new version’s starting point",
                  )}
                </Button>
                <Button
                  variant="ghost"
                  disabled={!courses.length}
                  onClick={() => {
                    setHistory(null);
                    setBinding({ name: history.definition.name, form: v });
                  }}
                >
                  {t("Priradiť kurzu", "Assign to course")}
                </Button>
              </div>
            ))}
            <p className="text-sm text-muted-foreground">
              {t(
                "Formulár pre recenzie vyberte v nastaveniach konferencie. Existujúce prihlášky a kolá si ponechajú pôvodnú verziu.",
                "Select review questionnaires in conference settings. Existing applications and rounds keep their original version.",
              )}
            </p>
          </div>
        </ViewDialog>
      )}
      {preview && (
        <ViewDialog
          title={`${preview.name} · v${preview.form.version}`}
          lng={lng}
          onClose={() => {
            setPreview(null);
            closeSelectedForm();
          }}
          wide
        >
          <AnswerFields
            fields={preview.form.fields}
            values={{}}
            onChange={() => {}}
            disabled
            lng={lng}
          />
        </ViewDialog>
      )}
      {binding && (
        <FormDialog
          formatError={(error) => errorText(error, lng)}
          title={t("Priradiť formulár kurzu", "Assign form to course")}
          description={`${binding.name} v${binding.form.version}. ${t("Použije sa pre nové prihlášky.", "Applies to new applications.")}`}
          lng={lng}
          defaultValues={{ course: "" }}
          schema={z.object({
            course: z.string().min(1, t("Vyberte kurz.", "Choose a course.")),
          })}
          onClose={() => {
            setBinding(null);
            closeSelectedForm();
          }}
          onSubmit={async (data) => {
            await mutate("bindForm", {
              course: data.course,
              form: binding.form.id,
            });
            router.refresh();
          }}
        >
          {() => (
            <SelectField
              name="course"
              label={t("Kurz", "Course")}
              options={courses.map((c) => ({ value: c.id, label: c.name }))}
            />
          )}
        </FormDialog>
      )}
      {archiving && (
        <ConfirmDialog
          formatError={(error) => errorText(error, lng)}
          title={t("Archivovať formulár", "Archive form")}
          description={`${archiving.name}. ${t("Existujúce použitia a odpovede sa zachovajú.", "Existing uses and answers are preserved.")}`}
          lng={lng}
          onClose={() => setArchiving(null)}
          onConfirm={async () => {
            await mutate("archiveForm", { definition: archiving.id });
            router.refresh();
          }}
        />
      )}
    </LibraryContext.Provider>
  );
}
