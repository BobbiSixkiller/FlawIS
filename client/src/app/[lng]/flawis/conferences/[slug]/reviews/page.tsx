import Link from "next/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { localizedText as tr } from "@/lib/i18n/text";
import ConferenceReviewWorkspace from "@/app/[lng]/flawis/conferences/[slug]/reviews/_components/conference-review-workspace";
import { getConference } from "../../actions";
import {
  getReviewContext,
  getReviewQueue,
  getReviewSettings,
} from "@/lib/reviews/actions";
export const dynamic = "force-dynamic";

export default async function ReviewsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; lng: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ lng, slug }, query] = await Promise.all([params, searchParams]);
  const conference = await getConference(slug);
  const value = (key: string) =>
    typeof query[key] === "string" ? (query[key] as string) : undefined;
  const [initial, settings, context] = await Promise.all([
    getReviewQueue(conference.id, undefined, value("after"), {
      search: value("search"),
    }),
    getReviewSettings(conference.id),
    getReviewContext(),
  ]);
  const t = tr(lng);
  return (
    <ConferenceReviewWorkspace
      key={JSON.stringify(query)}
      heading={
        <div>
          <h1 className="text-2xl font-semibold">
            {t("Recenzné konanie", "Submission reviews")}
          </h1>
          <p className="text-muted-foreground">
            {initial.totalCount} {t("príspevkov", "submissions")}
          </p>
        </div>
      }
      initial={initial}
      slug={slug}
      lng={lng}
      notice={
        !settings?.enabled && (
          <Alert>
            <AlertDescription>
              {t(
                "Recenzovanie zatiaľ nie je povolené.",
                "Reviews are not enabled yet.",
              )}{" "}
              {(context.isAdmin ||
                context.scopes.some(
                  (s) => s.conference === conference.id && !s.section,
                )) && (
                <Link href={`/conferences/${slug}/review-settings`}>
                  {t("Otvoriť nastavenia", "Open settings")}
                </Link>
              )}
            </AlertDescription>
          </Alert>
        )
      }
      sections={conference.sections.map((s) => ({
        value: s.id,
        label: s.translations[lng === "en" ? "en" : "sk"].name,
      }))}
    />
  );
}
