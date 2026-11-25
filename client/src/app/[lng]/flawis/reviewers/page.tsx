import { localizedText as tr } from "@/lib/i18n/text";
import ReviewerDirectory from "@/app/[lng]/flawis/reviewers/_components/reviewer-directory";
import { getReviewContext, getReviewerDirectory } from "@/lib/reviews/actions";

export default async function ReviewersPage({
  params,
  searchParams,
}: {
  params: Promise<{ lng: string }>;
  searchParams: Promise<{ search?: string | string[] }>;
}) {
  const [{ lng }, query] = await Promise.all([params, searchParams]);
  const search = typeof query.search === "string" ? query.search : "";
  const [reviewers, context] = await Promise.all([
    getReviewerDirectory(search),
    getReviewContext(),
  ]);
  const t = tr(lng);
  return (
    <ReviewerDirectory
      key={search}
      search={search}
      heading={
        <div>
          <h1 className="text-2xl font-semibold">
            {t("Databáza recenzentov", "Reviewer directory")}
          </h1>
          <p className="text-muted-foreground">
            {t(
              "Spoločná pre všetky konferencie. Archivácia zachová históriu.",
              "Shared across conferences. Archiving preserves history.",
            )}
          </p>
        </div>
      }
      initial={reviewers}
      lng={lng}
      canManage={context.isAdmin || context.scopes.some((s) => !s.section)}
    />
  );
}
