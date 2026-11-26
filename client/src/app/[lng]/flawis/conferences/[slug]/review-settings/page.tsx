import type { ReactNode } from "react";
import { localizedText as tr } from "@/lib/i18n/text";
import {
  Card,
  CardHeader,
  CardContent,
  CardFooter,
  CardDescription,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { EditSettings, UseBpfQuestionnaire } from "./_components/edit-settings";
import {
  AddCoordinator,
  RemoveCoordinator,
} from "./_components/coordinator-actions";
import { getConference } from "../../actions";
import {
  getCoordinators,
  getFormLibrary,
  getReviewContext,
  getReviewSettings,
} from "@/lib/reviews/actions";
export const dynamic = "force-dynamic";

export default async function ReviewSettingsPage({
  params,
}: {
  params: Promise<{ slug: string; lng: string }>;
}) {
  const { lng, slug } = await params;
  const conference = await getConference(slug);
  const [settings, forms, context, coordinatorData] = await Promise.all([
    getReviewSettings(conference.id),
    getFormLibrary(),
    getReviewContext(),
    getCoordinators(conference.id),
  ]);
  const t = tr(lng);

  const sections = conference.sections.map((s) => ({
    value: s.id,
    label: s.translations[lng === "en" ? "en" : "sk"].name,
  }));

  const grants = coordinatorData.grants as {
    id: string;
    person: string;
    section: string | null;
  }[];
  const isAdmin = context.isAdmin;
  const editorProps = { lng, conference: conference.id };
  const titles = {
    workflow: t("Priebeh recenzovania", "Review workflow"),
    requirements: t(
      "Pokyny na formálnu kontrolu podľa sekcie",
      "Manuscript preparation guidance by section",
    ),
    communication: t("Komunikácia", "Communication"),
    questionnaire: t("Dotazník", "Questionnaire"),
  };
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-semibold">
        {t("Nastavenia recenzovania", "Review settings")}
      </h1>
      <Alert>
        <AlertDescription>
          {t(
            "Počet recenzentov a dotazník sa použijú pre nové kolá. Existujúce kolá si ponechajú pôvodné nastavenia.",
            "Reviewer count and questionnaire apply to new rounds. Existing rounds retain their original settings.",
          )}
        </AlertDescription>
      </Alert>
      <div className="grid gap-4 md:grid-cols-2">
        <SettingsCard
          title={titles.workflow}
          actions={
            <EditSettings
              {...editorProps}
              title={titles.workflow}
              group="workflow"
              settings={{
                enabled: settings?.enabled ?? false,
                requiredReviews: settings?.requiredReviews ?? 2,
              }}
            />
          }
        >
          <div className="flex flex-col gap-2">
            <Badge variant={settings?.enabled ? "secondary" : "outline"}>
              {settings?.enabled
                ? t("Recenzovanie povolené", "Reviews enabled")
                : t("Recenzovanie vypnuté", "Reviews disabled")}
            </Badge>
            <p>
              {settings?.requiredReviews || 2}{" "}
              {t("požadovaných posudkov", "required reports")}
            </p>
          </div>
        </SettingsCard>
        <SettingsCard
          title={titles.requirements}
          actions={
            <EditSettings
              {...editorProps}
              title={titles.requirements}
              group="requirements"
              settings={{
                sectionRequirements: settings?.sectionRequirements ?? {},
              }}
              sections={sections}
            />
          }
        >
          <p>
            {
              sections.filter(
                (section) => settings?.sectionRequirements[section.value],
              ).length
            }
            /{sections.length}{" "}
            {t(
              "sekcií má pokyny na kontrolu rukopisu",
              "sections have manuscript preparation guidance",
            )}
          </p>
        </SettingsCard>
        <SettingsCard
          title={titles.communication}
          actions={
            <EditSettings
              {...editorProps}
              title={titles.communication}
              group="communication"
              settings={{
                instructions: settings?.instructions ?? "",
                signature: settings?.signature ?? "",
                replyTo: settings?.replyTo ?? "",
                remindersEnabled: settings?.remindersEnabled ?? false,
              }}
            />
          }
        >
          <div className="flex flex-col gap-2">
            <p>
              {settings?.replyTo ||
                t(
                  "Adresa pre odpovede nie je nastavená",
                  "No reply-to address set",
                )}
            </p>
            <p>
              {settings?.remindersEnabled
                ? t(
                    "Automatické pripomienky zapnuté",
                    "Automatic reminders enabled",
                  )
                : t(
                    "Automatické pripomienky vypnuté",
                    "Automatic reminders disabled",
                  )}
            </p>
          </div>
        </SettingsCard>
        <SettingsCard
          title={titles.questionnaire}
          actions={
            <>
              <UseBpfQuestionnaire {...editorProps} />
              <EditSettings
                {...editorProps}
                title={titles.questionnaire}
                group="questionnaire"
                settings={{
                  form: settings?.form ?? null,
                  questionnaire: settings?.questionnaire ?? null,
                  recommendationField: settings?.recommendationField ?? null,
                  authorFields: settings?.authorFields ?? [],
                }}
                forms={forms.map(({ id, name }) => ({ id, name }))}
              />
            </>
          }
        >
          <div className="flex flex-col gap-2">
            <p>
              {settings?.questionnaire
                ? `${forms.find((f) => f.id === settings.questionnaire?.definition)?.name || t("Dotazník", "Questionnaire")} · v${settings.questionnaire.version}`
                : t(
                    "Pri zapnutí sa vytvorí základný dotazník",
                    "A baseline questionnaire is created on activation",
                  )}
            </p>
          </div>
        </SettingsCard>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{t("Koordinátori", "Coordinators")}</CardTitle>
          <CardDescription>
            {t(
              "Konferenčných koordinátorov menuje administrátor; sekčných môže menovať aj koordinátor konferencie.",
              "Administrators appoint conference coordinators; conference coordinators may appoint section coordinators.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {grants.map((g) => (
            <div key={g.id} className="flex items-center justify-between gap-2">
              <p>
                {g.person} ·{" "}
                {sections.find((s) => s.value === g.section)?.label ||
                  t("Celá konferencia", "Whole conference")}
              </p>
              {(g.section || isAdmin) && (
                <RemoveCoordinator lng={lng} id={g.id} person={g.person} />
              )}
            </div>
          ))}
          {!grants.length && (
            <p>{t("Zatiaľ žiadni koordinátori.", "No coordinators yet.")}</p>
          )}
        </CardContent>
        <CardFooter>
          <AddCoordinator
            {...editorProps}
            sections={sections}
            isAdmin={isAdmin}
          />
        </CardFooter>
      </Card>
    </div>
  );
}

function SettingsCard({
  title,
  actions,
  children,
}: {
  title: string;
  actions: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
      <CardFooter className="mt-auto flex-wrap gap-2">{actions}</CardFooter>
    </Card>
  );
}
