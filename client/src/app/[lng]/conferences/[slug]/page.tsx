import { ManuscriptTemplateDownload } from "./_components/manuscript-template-download";
import AuthorReviewFeedback from "@/app/[lng]/conferences/[slug]/_components/author-review-feedback";
import { BreadcrumbLabel } from "@/components/breadcrumb-labels";
import Icon from "@/components/icon";
import Link from "next/link";

import { getConference } from "@/app/[lng]/flawis/conferences/actions";
import { Button } from "@/components/ui/button";
import DownloadInvoiceButton from "@/components/download-invoice-button";
import DynamicImage from "@/components/dynamic-image";
import Modal from "@/components/modal";
import ModalTrigger from "@/components/modal-trigger";
import {
  ConferenceQuery,
  InvoiceOwnerType,
  SubmissionFragment,
} from "@/lib/graphql/generated/graphql";
import { translate } from "@/lib/i18n";
import { minioDownloadHref } from "@/lib/minioUrl";
import { currentTimestamp } from "@/lib/utilsServer";
import { conferenceWorkspaceState } from "@/lib/conferenceRegistration";
import { capitalizeFirstLetter } from "@/lib/utilsClient";
import DeleteSubmissionForm from "./_components/delete-submission-form";
import SubmissionForm from "./_components/submission-form";

type Conference = ConferenceQuery["conference"];

function dateFormatter(lng: string) {
  return new Intl.DateTimeFormat(lng === "en" ? "en-GB" : "sk-SK", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Bratislava",
  });
}

function SubmissionCard({
  conference,
  editable,
  lng,
  submission,
  t,
}: {
  conference: Conference;
  editable: boolean;
  lng: string;
  submission: SubmissionFragment;
  t: (key: string, options?: Record<string, unknown>) => string;
}) {
  const translation = submission.translations[lng === "en" ? "en" : "sk"];
  const section = submission.section.translations[lng === "en" ? "en" : "sk"];
  const updateDialogId = `update-submission-${submission.id}`;
  const deleteDialogId = `delete-submission-${submission.id}`;

  return (
    <article className="rounded-2xl border bg-card p-5 shadow-sm dark:border-border dark:bg-card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-primary dark:text-primary">
            {section.name}
          </p>
          <h3 className="mt-1 text-lg font-medium text-foreground dark:text-foreground">
            {capitalizeFirstLetter(translation.name)}
          </h3>
        </div>

        {editable && !submission.withdrawn ? (
          <div className="flex shrink-0 gap-1">
            <ModalTrigger
              dialogId={updateDialogId}
              size="icon"
              variant="ghost"
              aria-label={t("workspace.editSubmission")}
            >
              <Icon name="pencil" className="size-4" />
            </ModalTrigger>
            <ModalTrigger
              dialogId={deleteDialogId}
              size="icon"
              variant="ghost"
              className="text-red-600 hover:text-red-700 dark:text-red-300"
              aria-label={t("workspace.deleteSubmission")}
            >
              <Icon name="trash" className="size-4" />
            </ModalTrigger>
          </div>
        ) : null}
      </div>

      <p className="mt-3 text-sm leading-6 text-muted-foreground dark:text-muted-foreground">
        {translation.abstract}
      </p>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {translation.keywords.map((keyword, index) => (
          <span
            key={`${keyword}-${index}`}
            className="rounded-full bg-accent px-2 py-0.5 text-xs text-accent-foreground dark:bg-accent dark:text-accent-foreground"
          >
            {keyword}
          </span>
        ))}
      </div>

      <dl className="mt-4 space-y-2 border-t pt-4 text-sm dark:border-border">
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground dark:text-muted-foreground">
            {t("workspace.authors")}
          </dt>
          <dd className="text-right text-foreground">
            {submission.authors.map((author) => author.name).join(", ")}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground dark:text-muted-foreground">
            {t("workspace.presentationLanguage")}
          </dt>
          <dd className="text-foreground">
            {submission.presentationLng || "—"}
          </dd>
        </div>
      </dl>

      {submission.fileUrl ? (
        <a
          href={minioDownloadHref(conference.slug, submission.fileUrl)}
          className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-primary"
        >
          <Icon name="arrow-down-tray" className="size-4" />
          {t("workspace.downloadFile")}
        </a>
      ) : (
        <p className="mt-4 text-sm text-amber-700 dark:text-amber-300">
          {t("workspace.fileMissing")}
        </p>
      )}

      {editable && !submission.withdrawn ? (
        <>
          <Modal dialogId={updateDialogId} title={t("submission.update")}>
            <SubmissionForm
              dialogId={updateDialogId}
              lng={lng}
              submission={submission}
              conference={conference}
            />
          </Modal>
          <Modal dialogId={deleteDialogId} title={t("submission.delete")}>
            <DeleteSubmissionForm
              dialogId={deleteDialogId}
              lng={lng}
              submission={submission}
            />
          </Modal>
        </>
      ) : null}
      {submission.withdrawn ? (
        <p className="mt-4 text-muted-foreground">
          {lng === "en" ? "Submission withdrawn." : "Príspevok bol stiahnutý."}
        </p>
      ) : (
        <AuthorReviewFeedback submission={submission.id} lng={lng} />
      )}
    </article>
  );
}

export default async function ConferenceWorkspacePage({
  params,
}: {
  params: Promise<{ slug: string; lng: string }>;
}) {
  const { lng, slug } = await params;
  const [{ t }, conference] = await Promise.all([
    translate(lng, ["conferences", "common"]),
    getConference(slug),
  ]);
  const locale = lng === "en" ? "en" : "sk";
  const translation = conference.translations[locale];
  const attendee = conference.attending;
  const formatter = dateFormatter(lng);
  const now = currentTimestamp();
  const state = conferenceWorkspaceState(
    conference.dates,
    Boolean(attendee?.ticket.withSubmission),
    now,
  );
  const registrationEnd = conference.dates.regEnd
    ? new Date(conference.dates.regEnd)
    : undefined;
  const submissionDeadline = conference.dates.submissionDeadline
    ? new Date(conference.dates.submissionDeadline)
    : undefined;
  const newSubmissionDialogId = "new-submission";

  const timeline = [
    registrationEnd
      ? {
          key: "registration",
          label: t("conference.regEnd"),
          value: registrationEnd,
        }
      : null,
    {
      key: "start",
      label: t("conference.start"),
      value: new Date(conference.dates.start),
    },
    {
      key: "end",
      label: t("conference.end"),
      value: new Date(conference.dates.end),
    },
    submissionDeadline
      ? {
          key: "submission",
          label: t("conference.submissionDeadline"),
          value: submissionDeadline,
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <div className="flex flex-col gap-6 text-foreground dark:text-foreground">
      <BreadcrumbLabel
        param="slug"
        value={slug}
        path={`/conferences/${encodeURIComponent(slug)}`}
        label={translation.name}
      />
      <section className="overflow-hidden rounded-3xl border bg-card shadow-sm dark:border-border dark:bg-card">
        <div className="flex min-h-44 items-center justify-center border-b bg-muted p-6 dark:border-border dark:bg-card">
          <DynamicImage
            alt={translation.name}
            src={translation.logoUrl || "/images/img-placeholder.jpg"}
            className="h-32 w-full"
            fill
            sizes="(max-width: 640px) calc(100vw - 4rem), 28rem"
            style={{ objectFit: "contain" }}
          />
        </div>
        <div className="p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground dark:bg-accent dark:text-accent-foreground">
              {t(`workspace.status.${state.eventState}`)}
            </span>
            {attendee ? (
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200">
                {t("workspace.registered")}
              </span>
            ) : null}
          </div>
          <p className="mt-4 text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
            {conference.slug}
          </p>
          <h1 className="mt-1 text-3xl font-bold leading-tight tracking-tight">
            {translation.name}
          </h1>
        </div>
      </section>

      <ManuscriptTemplateDownload conference={conference} lng={lng} />

      <section
        aria-labelledby="timeline-heading"
        className="rounded-2xl border bg-card p-5 shadow-sm dark:border-border dark:bg-card"
      >
        <div className="flex items-center gap-2">
          <Icon
            name="calendar-days"
            className="size-5 text-primary dark:text-primary"
          />
          <h2 id="timeline-heading" className="text-lg font-semibold">
            {t("workspace.importantDates")}
          </h2>
        </div>
        <ol className="ml-2 mt-5 border-l border-primary-200 dark:border-primary-800">
          {timeline.map((item) => (
            <li key={item.key} className="relative pb-5 pl-6 last:pb-0">
              <span className="absolute -left-1.5 top-1.5 size-3 rounded-full border-2 border-white bg-primary dark:border-border dark:bg-primary" />
              <p className="text-sm text-muted-foreground dark:text-muted-foreground">
                {item.label}
              </p>
              <time
                dateTime={item.value.toISOString()}
                className="mt-0.5 block font-medium text-foreground"
              >
                {formatter.format(item.value)}
              </time>
            </li>
          ))}
        </ol>
      </section>

      {attendee ? (
        <section className="rounded-2xl border bg-card p-5 shadow-sm dark:border-border dark:bg-card">
          <div className="flex items-center gap-2">
            {attendee.ticket.online ? (
              <Icon
                name="computer-desktop"
                className="size-5 text-primary dark:text-primary"
              />
            ) : (
              <Icon
                name="map-pin"
                className="size-5 text-primary dark:text-primary"
              />
            )}
            <h2 className="text-lg font-semibold">
              {t("workspace.participation")}
            </h2>
          </div>
          <p className="mt-3 font-medium">
            {attendee.ticket.translations[locale].name}
          </p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground dark:text-muted-foreground">
            {attendee.ticket.translations[locale].description}
          </p>
          <p className="mt-2 text-sm text-muted-foreground dark:text-muted-foreground">
            {attendee.ticket.online
              ? t("workspace.online")
              : t("workspace.inPerson")}
          </p>
          {attendee.hasInvoice ? (
            <div className="mt-4 border-t pt-4 dark:border-border">
              <DownloadInvoiceButton
                attendeeId={attendee.id}
                lng={lng}
                ownerType={InvoiceOwnerType.ConferenceAttendee}
              />
            </div>
          ) : null}
        </section>
      ) : state.registrationOpen ? (
        <section className="rounded-2xl border border-primary-200 bg-accent p-5 dark:border-primary-800 dark:bg-accent">
          <h2 className="text-lg font-semibold">
            {t("workspace.registrationOpen")}
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground dark:text-muted-foreground">
            {t("workspace.registrationOpenDescription")}
          </p>
          <Button
            className="mt-4 w-full"
            nativeButton={false}
            role="link"
            render={<Link href={`/${slug}/register`} />}
          >
            {t("workspace.register")}
          </Button>
        </section>
      ) : (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-800 dark:bg-amber-950">
          <h2 className="font-semibold text-amber-900 dark:text-amber-100">
            {t("workspace.registrationClosed")}
          </h2>
          <p className="mt-1 text-sm text-amber-800 dark:text-amber-200">
            {t("workspace.registrationClosedDescription")}
          </p>
        </section>
      )}

      {attendee?.ticket.withSubmission ? (
        <section id="submissions" className="scroll-mt-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Icon
                  name="document-text"
                  className="size-5 text-primary dark:text-primary"
                />
                <h2 className="text-xl font-semibold">
                  {t("workspace.mySubmissions")}
                </h2>
              </div>
              <p className="mt-1 text-sm text-muted-foreground dark:text-muted-foreground">
                {state.submissionsEditable
                  ? t("workspace.submissionsEditable")
                  : t("workspace.submissionsReadOnly")}
              </p>
            </div>
            {state.submissionsEditable ? (
              <ModalTrigger dialogId={newSubmissionDialogId} size="sm">
                <Icon name="plus" className="size-4" />
                {t("workspace.addSubmission")}
              </ModalTrigger>
            ) : null}
          </div>

          <div className="mt-4 flex flex-col gap-4">
            {attendee.submissions.length > 0 ? (
              attendee.submissions.map((submission) => (
                <SubmissionCard
                  key={submission.id}
                  conference={conference}
                  editable={state.submissionsEditable}
                  lng={lng}
                  submission={submission}
                  t={t}
                />
              ))
            ) : (
              <div className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground dark:border-border dark:text-muted-foreground">
                {state.submissionsEditable
                  ? t("workspace.noSubmissionsEditable")
                  : t("workspace.noSubmissions")}
              </div>
            )}
          </div>

          {state.submissionsEditable ? (
            <Modal dialogId={newSubmissionDialogId} title={t("submission.new")}>
              <SubmissionForm
                lng={lng}
                dialogId={newSubmissionDialogId}
                conference={conference}
              />
            </Modal>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
