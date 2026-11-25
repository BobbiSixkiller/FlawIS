"use client";
import { lazy, Suspense, useState } from "react";
import { useRouter } from "next/navigation";
import useMounted from "@/hooks/use-mounted";
import { z } from "zod";
import { useFormContext } from "react-hook-form";
import { getFormVersions } from "@/lib/reviews/actions";
import { mutate, errorText } from "@/lib/reviews/ux";
import { localizedText as tr } from "@/lib/i18n/text";
import {
  FieldType,
  type ConferenceReviewSettingsQuery,
  type FormFragment,
} from "@/lib/graphql/generated/graphql";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/form/form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  FieldControl,
  SelectControl,
  ErrorAlert,
} from "@/components/form/field-controls";
import {
  FormDialog,
  TextField,
  SelectField,
  ConfirmDialog,
} from "@/components/form/form-dialog";

const GuidanceEditor = lazy(() => import("@/components/form/editor/editor"));

type Config = {
  enabled: boolean;
  requiredReviews: string;
  instructions: string;
  signature: string;
  replyTo: string;
  remindersEnabled: boolean;
  sectionRequirements: Record<string, string>;
  form: string;
  recommendationField: string;
  authorFields: string[];
};

type Settings = NonNullable<
  ConferenceReviewSettingsQuery["conferenceReviewSettings"]
>;

type Section = { value: string; label: string };

type LibraryForm = { id: string; name: string };

type EditorProps = { title: string; conference: string; lng: string } & (
  | {
      group: "workflow";
      settings: Pick<Settings, "enabled" | "requiredReviews">;
    }
  | {
      group: "requirements";
      settings: Pick<Settings, "sectionRequirements">;
      sections: Section[];
    }
  | {
      group: "communication";
      settings: Pick<
        Settings,
        "replyTo" | "remindersEnabled" | "instructions" | "signature"
      >;
    }
  | {
      group: "questionnaire";
      settings: Pick<
        Settings,
        "form" | "questionnaire" | "authorFields" | "recommendationField"
      >;
      forms: LibraryForm[];
    }
);

const compatible = (f: FormFragment["fields"][number]) =>
  f.required &&
  [FieldType.Select, FieldType.RadioGroup].includes(f.type) &&
  ["PUBLISH", "CONDITIONAL", "REJECT"].every((v) =>
    f.selectOptions?.some((o) => o.value === v),
  );

export function EditSettings(props: EditorProps) {
  const mounted = useMounted();
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const t = tr(props.lng);
  const edit = t("Upraviť", "Edit");
  return (
    <>
      <Button
        variant="outline"
        disabled={!mounted}
        aria-label={edit + " " + props.title}
        onClick={() => setOpen(true)}
      >
        {edit}
      </Button>
      {open && (
        <SettingsDialog
          {...props}
          forms={props.group === "questionnaire" ? props.forms : []}
          sections={props.group === "requirements" ? props.sections : []}
          onClose={() => setOpen(false)}
          onSaved={() => router.refresh()}
        />
      )}
    </>
  );
}

export function UseBpfQuestionnaire({
  conference,
  lng,
}: {
  conference: string;
  lng: string;
}) {
  const mounted = useMounted();
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const t = tr(lng);
  const title = t("Použiť dotazník BPF", "Use BPF questionnaire");
  return (
    <>
      <Button
        variant="outline"
        disabled={!mounted}
        onClick={() => setOpen(true)}
      >
        {title}
      </Button>
      {open && (
        <ConfirmDialog
          lng={lng}
          title={title}
          description={t(
            "Nové kolá použijú štyri kritériá, odporúčanie a podmienky publikovania.",
            "New rounds will use the four BPF criteria, recommendation and publication conditions.",
          )}
          onClose={() => setOpen(false)}
          onConfirm={async () => {
            await mutate("settings", {
              conference,
              data: { useBpfQuestionnaire: true },
            });
            router.refresh();
          }}
        />
      )}
    </>
  );
}

function SettingsDialog({
  group,
  title,
  settings,
  conference,
  forms,
  sections,
  lng,
  onClose,
  onSaved,
}: {
  group: EditorProps["group"];
  title: string;
  settings: Partial<Settings>;
  conference: string;
  forms: LibraryForm[];
  sections: { value: string; label: string }[];
  lng: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = tr(lng);
  const [loadingQuestionnaire, setLoadingQuestionnaire] = useState(false);
  const defaults: Config = {
    enabled: settings?.enabled || false,
    requiredReviews: String(settings?.requiredReviews || 2),
    instructions: settings?.instructions || "",
    signature: settings?.signature || "",
    replyTo: settings?.replyTo || "",
    remindersEnabled: settings?.remindersEnabled || false,
    sectionRequirements:
      group === "requirements"
        ? Object.fromEntries(
            sections.map(({ value }) => [
              value,
              String(settings.sectionRequirements?.[value] ?? ""),
            ]),
          )
        : {},
    form: settings?.form || "",
    recommendationField: settings?.recommendationField || "",
    authorFields: settings?.authorFields || [],
  };

  const schema = z.object({
    enabled: z.boolean(),
    requiredReviews: z
      .string()
      .refine(
        (v) => Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 10,
        t("Zadajte počet od 1 do 10.", "Enter a count from 1 to 10."),
      ),
    instructions: z.string(),
    signature: z.string(),
    replyTo: z.union([
      z.literal(""),
      z.email(t("Zadajte platný e-mail.", "Enter a valid email.")),
    ]),
    remindersEnabled: z.boolean(),
    sectionRequirements: z.record(
      z.string(),
      z
        .string()
        .max(
          128_000,
          t(
            "Zjednodušte formátovanie pokynov.",
            "Simplify the formatting of these instructions.",
          ),
        )
        .refine(
          (html) => {
            if (!html) return true;
            const { body } = new DOMParser().parseFromString(html, "text/html");
            return (body.textContent ?? "").length <= 2000;
          },
          t(
            "Pokyny môžu mať najviac 2 000 znakov.",
            "Keep the guidance within 2,000 characters.",
          ),
        ),
    ),
    form: z.string(),
    recommendationField: z.string(),
    authorFields: z.array(z.string()),
  });

  return (
    <FormDialog
      formatError={(error) => errorText(error, lng)}
      lng={lng}
      title={title}
      schema={schema}
      description={
        group === "requirements"
          ? t(
              "Koordinátori uvidia pokyny danej sekcie pri príprave rukopisu a potvrdení formálnej kontroly.",
              "Coordinators see the guidance for the submission’s section when preparing the manuscript and approving the formal check.",
            )
          : undefined
      }
      defaultValues={defaults}
      onClose={onClose}
      disabled={loadingQuestionnaire}
      onSubmit={async (values) => {
        let data: Record<string, unknown>;

        if (group === "workflow")
          data = {
            enabled: values.enabled,
            requiredReviews: Number(values.requiredReviews),
          };
        else if (group === "requirements")
          data = { sectionRequirements: values.sectionRequirements };
        else if (group === "communication")
          data = {
            instructions: values.instructions,
            signature: values.signature,
            replyTo: values.replyTo,
            remindersEnabled: values.remindersEnabled,
          };
        else {
          data = {
            form: values.form || undefined,
            recommendationField: values.recommendationField,
            authorFields: values.authorFields,
          };
          if (values.form && !values.recommendationField)
            throw new Error(
              t(
                "Vyberte kompatibilnú otázku s celkovým odporúčaním.",
                "Select a compatible overall recommendation question.",
              ),
            );
        }

        await mutate("settings", { conference, data });
        onSaved();
      }}
    >
      {(form) => (
        <>
          {group === "workflow" && (
            <>
              <FieldControl label={t("Povoliť recenzovanie", "Enable reviews")}>
                {(id) => (
                  <Checkbox
                    id={id}
                    checked={form.watch("enabled")}
                    onCheckedChange={(v) =>
                      form.setValue("enabled", Boolean(v), {
                        shouldDirty: true,
                      })
                    }
                  />
                )}
              </FieldControl>
              <TextField
                name="requiredReviews"
                label={t("Počet požadovaných posudkov", "Required reports")}
                type="number"
                min={1}
                max={10}
              />
              <p>
                {t(
                  "Anonymná spätná väzba sa sprístupní po odovzdaní všetkých požadovaných posudkov.",
                  "Anonymous feedback is released after all required reports are submitted.",
                )}
              </p>
            </>
          )}
          {group === "requirements" && (
            <Suspense fallback={null}>
              {sections.map((s) => (
                <FormField<Config, `sectionRequirements.${string}`>
                  key={s.value}
                  name={`sectionRequirements.${s.value}`}
                  label={s.label}
                >
                  {({ field, controlProps }) => (
                    <GuidanceEditor
                      {...controlProps}
                      ref={field.ref}
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      compact
                      disabled={form.formState.isSubmitting}
                    />
                  )}
                </FormField>
              ))}
            </Suspense>
          )}
          {group === "communication" && (
            <>
              <TextField
                name="instructions"
                multiline
                label={t("Pokyny pre recenzentov", "Reviewer instructions")}
              />
              <TextField
                name="signature"
                multiline
                label={t("Podpis koordinátora", "Coordinator signature")}
              />
              <TextField
                name="replyTo"
                type="email"
                label={t("Adresa pre odpovede", "Reply-to email")}
              />
              <FieldControl
                label={t("Automatické pripomienky", "Automatic reminders")}
                hint={t(
                  "Dva dni pred termínom a dva dni po termíne.",
                  "Two days before and two days after the deadline.",
                )}
              >
                {(id) => (
                  <Checkbox
                    id={id}
                    checked={form.watch("remindersEnabled")}
                    onCheckedChange={(v) =>
                      form.setValue("remindersEnabled", Boolean(v), {
                        shouldDirty: true,
                      })
                    }
                  />
                )}
              </FieldControl>
            </>
          )}
          {group === "questionnaire" && (
            <>
              <QuestionnaireSettings
                forms={forms}
                initial={settings?.questionnaire || null}
                lng={lng}
                onLoadingChange={setLoadingQuestionnaire}
              />
            </>
          )}
        </>
      )}
    </FormDialog>
  );
}

function QuestionnaireSettings({
  forms,
  initial,
  lng,
  onLoadingChange,
}: {
  forms: LibraryForm[];
  initial: FormFragment | null;
  lng: string;
  onLoadingChange: (loading: boolean) => void;
}) {
  const t = tr(lng);
  const form = useFormContext<Config>();
  const [versions, setVersions] = useState(initial ? [initial] : []);
  const [definition, setDefinition] = useState(initial?.definition || "");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const selected = versions.find((v) => v.id === form.watch("form"));
  const fields = selected?.fields || [];
  const recommendations = fields.filter(compatible);

  const chooseVersion = (id: string) => {
    const fields = versions.find((v) => v.id === id)?.fields || [];
    form.setValue("form", id, { shouldDirty: true });
    form.setValue(
      "recommendationField",
      fields.some(
        (f) => f.id === form.getValues("recommendationField") && compatible(f),
      )
        ? form.getValues("recommendationField")
        : "",
      { shouldDirty: true },
    );

    form.setValue(
      "authorFields",
      form
        .getValues("authorFields")
        .filter((id) =>
          fields.some((f) => f.id === id && f.type !== FieldType.FileUpload),
        ),
      { shouldDirty: true },
    );
  };

  async function load(value: string) {
    if (!value && initial) return;
    setPending(true);
    onLoadingChange(true);
    setError("");

    try {
      const result = value ? await getFormVersions(value) : [];
      setDefinition(value);
      setVersions(result);

      if (value !== definition) {
        form.setValue("form", result[0]?.id || "", { shouldDirty: true });
        form.setValue("recommendationField", "", { shouldDirty: true });
        form.setValue("authorFields", [], { shouldDirty: true });
      }
    } catch (e) {
      setError(errorText(e, lng));
    } finally {
      setPending(false);
      onLoadingChange(false);
    }
  }

  return (
    <>
      <ErrorAlert message={error} />
      <FieldControl label={t("Formulár z knižnice", "Library form")}>
        {(id) => (
          <SelectControl
            id={id}
            value={definition}
            options={forms.map((f) => ({ value: f.id, label: f.name }))}
            onChange={(v) => void load(v)}
            disabled={pending}
            empty={t(
              "Základný dotazník pri prvom zapnutí",
              "Baseline questionnaire on first activation",
            )}
          />
        )}
      </FieldControl>
      {definition && (
        <Button
          variant="ghost"
          disabled={pending}
          onClick={() => load(definition)}
        >
          {t("Načítať všetky verzie", "Load all versions")}
        </Button>
      )}
      {versions.length > 0 && (
        <>
          <FieldControl
            label={t("Verzia pre nové kolá", "Version for new rounds")}
          >
            {(id) => (
              <SelectControl
                id={id}
                value={form.watch("form")}
                options={versions.map((v) => ({
                  value: v.id,
                  label: `v${v.version}`,
                }))}
                onChange={chooseVersion}
              />
            )}
          </FieldControl>
          {!recommendations.length ? (
            <Alert variant="destructive">
              <AlertDescription>
                {t(
                  "Dotazník potrebuje povinnú otázku s celkovým odporúčaním. Pridajte ju v knižnici formulárov.",
                  "This questionnaire needs a required overall recommendation question. Add it in the form library.",
                )}
              </AlertDescription>
            </Alert>
          ) : (
            <SelectField
              name="recommendationField"
              label={t("Celkové odporúčanie", "Overall recommendation")}
              options={recommendations.map((f) => ({
                value: f.id,
                label: f.label,
              }))}
            />
          )}
          <p>
            {t(
              "Celkové odporúčanie je vždy viditeľné autorovi. Prílohy zostávajú súkromné.",
              "The overall recommendation is always visible to the author. Attachments remain private.",
            )}
          </p>
          {fields
            .filter((f) => f.type !== FieldType.FileUpload)
            .map((f) => (
              <FieldControl
                key={f.id}
                label={`${t("Viditeľné autorovi", "Visible to author")}: ${f.label}`}
              >
                {(id) => (
                  <Checkbox
                    id={id}
                    checked={
                      f.id === form.watch("recommendationField") ||
                      form.watch("authorFields").includes(f.id)
                    }
                    disabled={f.id === form.watch("recommendationField")}
                    onCheckedChange={(checked) =>
                      form.setValue(
                        "authorFields",
                        checked
                          ? [...form.getValues("authorFields"), f.id]
                          : form
                              .getValues("authorFields")
                              .filter((v) => v !== f.id),
                        { shouldDirty: true },
                      )
                    }
                  />
                )}
              </FieldControl>
            ))}
        </>
      )}
    </>
  );
}
