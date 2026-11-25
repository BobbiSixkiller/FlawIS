import { redirect } from "next/navigation";
import { getConference } from "../../actions";
import { getReviewContext } from "@/lib/reviews/actions";
import TemplateActions from "./_components/template-actions";
import { localizedText } from "@/lib/i18n/text";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function TemplatesPage({
  params,
}: {
  params: Promise<{ slug: string; lng: string }>;
}) {
  const { lng, slug } = await params;
  const [conference, context] = await Promise.all([
    getConference(slug),
    getReviewContext(),
  ]);
  if (
    !context.isAdmin &&
    !context.scopes.some((s) => s.conference === conference.id && !s.section)
  )
    redirect(`/conferences/${slug}/reviews`);
  const t = localizedText(lng);
  const manuscript = conference.manuscriptTemplateFile;
  const title = t("Šablóna príspevku", "Manuscript template");
  const description = t(
    "Autori si stiahnu túto šablónu. Pri odovzdaní dokumentu DOCX aplikácia skontroluje rozmery strany a okraje každej sekcie.",
    "Authors download this template. When they submit a DOCX, the app checks the page size and margins of every section.",
  );

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-semibold">{t("Šablóny", "Templates")}</h1>
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>
          {manuscript ? (
            <a
              className="underline underline-offset-4"
              href={
                "/api/conference-review/templates/" +
                conference.id +
                "/manuscript"
              }
            >
              {t("Stiahnuť aktuálnu šablónu", "Download current template")}
            </a>
          ) : (
            <p>
              {t("Šablóna zatiaľ nie je nahraná.", "No template uploaded yet.")}
            </p>
          )}
        </CardContent>
        <CardFooter className="flex-wrap gap-2">
          <TemplateActions
            conference={conference.id}
            lng={lng}
            published={Boolean(manuscript)}
            title={title}
            description={description}
          />
        </CardFooter>
      </Card>
    </div>
  );
}
