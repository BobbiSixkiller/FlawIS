import { notFound } from "next/navigation";
import { requireRouteObjectId } from "@/lib/graphql/route-record";
import { getConference } from "../../../actions";
import {
  getReviewContext,
  getReviewDetail,
  getReviewSettings,
} from "@/lib/reviews/actions";
import SubmissionDetail from "@/app/[lng]/flawis/conferences/[slug]/reviews/[submissionId]/_components/submission-detail";
export const dynamic = "force-dynamic";

export default async function Page({
  params,
}: {
  params: Promise<{ lng: string; slug: string; submissionId: string }>;
}) {
  const { lng, slug, submissionId } = await params;
  requireRouteObjectId(submissionId);
  const conference = await getConference(slug);
  const [detail, settings, context] = await Promise.all([
    getReviewDetail(submissionId).catch((error) => {
      if (error?.code === "NOT_FOUND") notFound();
      throw error;
    }),
    getReviewSettings(conference.id),
    getReviewContext(),
  ]);
  if (detail?.conferenceId !== conference.id) notFound();
  // eslint-disable-next-line flawis/server-route-composition -- The manuscript, decision and activity tabs share live submission data and reload together after actions.
  return (
    <SubmissionDetail
      key={submissionId}
      initial={detail}
      slug={slug}
      lng={lng}
      settings={settings}
      sections={conference.sections.map((s) => ({
        value: s.id,
        label: s.translations[lng === "en" ? "en" : "sk"].name,
      }))}
      canManage={
        context.isAdmin ||
        context.scopes.some((s) => s.conference === conference.id && !s.section)
      }
    />
  );
}
