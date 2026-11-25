import { notFound } from "next/navigation";
import { BreadcrumbLabel } from "@/components/breadcrumb-labels";
import Heading from "@/components/heading";
import DownloadInvoiceButton from "@/components/download-invoice-button";
import { InvoiceOwnerType } from "@/lib/graphql/generated/graphql";
import Icon from "@/components/icon";
import { capitalizeFirstLetter } from "@/lib/utilsClient";
import { cn } from "@/lib/utils";
import RemoveAuthorForm from "./_components/remove-author-form";
import { deleteAttendee, getAttendee } from "./actions";
import CloseButton from "@/components/close-button";
import ModalTrigger from "@/components/modal-trigger";
import Modal from "@/components/modal";
import ImpersonateForm from "@/app/[lng]/flawis/users/[id]/_components/impersonate-form";
import UpdateInvoiceForm from "./_components/invoice-form";
import ConfirmDeleteForm from "@/components/form/confirm-delete-form";
import { getConference } from "@/app/[lng]/flawis/conferences/actions";
import SubmissionForm from "@/app/[lng]/conferences/[slug]/_components/submission-form";
import { translate } from "@/lib/i18n";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";

export default async function AttendeePage({
  params,
}: {
  params: Promise<{ slug: string; id: string; lng: string }>;
}) {
  const { id, lng, slug } = await params;
  const attendee = await getAttendee(id);
  if (attendee.conference.slug !== slug) notFound();

  const { t } = await translate(lng, "conferences");
  const conference = await getConference(slug);

  const deleteDialogId = "delete-attendee";
  const impersonateDialogId = "imperonate-attendee";
  const deleteAuthorDialogId = "delete-author";
  const updateInvoiceDialogId = "update-invoice";
  const updateSubmissionDialogId = "update-submission";

  return (
    <div className="flex flex-col gap-4">
      <BreadcrumbLabel
        param="slug"
        value={slug}
        path={`/flawis/conferences/${encodeURIComponent(slug)}`}
        label={conference.translations[lng === "en" ? "en" : "sk"].name}
      />
      <BreadcrumbLabel
        param="id"
        value={id}
        path={`/flawis/conferences/${encodeURIComponent(slug)}/attendees/${encodeURIComponent(id)}`}
        label={attendee.user.name}
      />
      <CloseButton href={`/conferences/${slug}/attendees`} />

      <Heading
        lng={lng}
        heading={attendee.user.name}
        subHeading={
          attendee.user.__typename === "User"
            ? attendee.user.organization
            : "N/A"
        }
        items={[
          <ModalTrigger key={0} dialogId={impersonateDialogId} size="sm">
            <Icon name="arrows-right-left" className="size-5" />
            Impersonovat
          </ModalTrigger>,
          <ModalTrigger
            key={1}
            dialogId={deleteDialogId}
            size="sm"
            variant="secondary"
          >
            <Icon name="trash" className="size-5" />
            Zmazat
          </ModalTrigger>,
        ]}
      />
      {attendee.hasInvoice ? (
        <div className="flex gap-2">
          <DownloadInvoiceButton
            attendeeId={attendee.id}
            lng={lng}
            ownerType={InvoiceOwnerType.ConferenceAttendee}
          />

          {attendee.invoice ? (
            <ModalTrigger
              dialogId={updateInvoiceDialogId}
              size="icon"
              variant="ghost"
            >
              <Icon name="pencil" className="w-5 h-5" />
            </ModalTrigger>
          ) : null}
        </div>
      ) : null}
      {attendee.submissions.length > 0 && (
        <div className="flex flex-col gap-4">
          {attendee.submissions.map((s) => (
            <div
              key={s.id}
              className={cn([
                "rounded-2xl border p-4 shadow-sm text-foreground text-sm focus:ring-ring col-span-2 sm:col-span-1",
                "dark:border-border dark:bg-muted dark:text-foreground",
              ])}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-medium leading-6">
                    {capitalizeFirstLetter(
                      s.translations[lng as "sk" | "en"].name,
                    )}
                  </h2>
                  <p className="leading-none text-muted-foreground">
                    {s.section.translations[lng as "sk" | "en"].name}
                    <br />
                    {s.id}
                  </p>
                </div>

                <Tooltip>
                  <TooltipTrigger
                    render={
                      <ModalTrigger
                        dialogId={`${updateSubmissionDialogId}-${s.id}`}
                        size="icon"
                        variant="ghost"
                        aria-label={t("editSubmission")}
                      >
                        <Icon name="pencil" className="w-5 h-5" />
                      </ModalTrigger>
                    }
                  />
                  <TooltipContent
                    side="bottom"
                    className="max-w-xs text-pretty"
                  >
                    {t("editSubmission")}
                  </TooltipContent>
                </Tooltip>
              </div>
              <ul className="mt-2 flex gap-1">
                {s.authors.map((a) => (
                  <li key={a.id} className="flex gap-1">
                    {a.name}

                    <ModalTrigger
                      dialogId={`${deleteAuthorDialogId}-${a.id}`}
                      variant="ghost"
                      className="p-1 h-fit bg-transparent"
                    >
                      <Icon name="x-mark" className="size-3 stroke-2" />
                    </ModalTrigger>

                    <Modal
                      title="Zmazat autora"
                      dialogId={`${deleteAuthorDialogId}-${a.id}`}
                    >
                      <RemoveAuthorForm
                        dialogId={`${deleteAuthorDialogId}-${a.id}`}
                        author={a}
                        submission={s}
                      />
                    </Modal>
                  </li>
                ))}
              </ul>
              <p>{s.translations[lng as "sk" | "en"].abstract}</p>
              <p>{s.translations[lng as "sk" | "en"].keywords.join(" • ")}</p>
              {attendee.ticket.withSubmission && !s.fileUrl && (
                <p className="text-orange-500">Neodovzdal prispevok</p>
              )}

              <Modal
                dialogId={`${updateSubmissionDialogId}-${s.id}`}
                title={t("submission.update")}
              >
                <SubmissionForm
                  dialogId={`${updateSubmissionDialogId}-${s.id}`}
                  lng={lng}
                  submission={s}
                  conference={conference}
                  attendeeId={attendee.id}
                />
              </Modal>
            </div>
          ))}
        </div>
      )}

      <Modal dialogId={deleteDialogId} title="Zmazat ucastnika">
        <ConfirmDeleteForm
          dialogId={deleteDialogId}
          text={`Naozaj si prajete zmazat ucastnika: ${attendee.user.name} ?`}
          action={async () => {
            "use server";
            return deleteAttendee(attendee.id);
          }}
        />
      </Modal>
      <Modal dialogId={impersonateDialogId} title="Impersonovat ucastnika">
        <ImpersonateForm
          dialogId={impersonateDialogId}
          lng={lng}
          user={attendee.user}
        />
      </Modal>
      {attendee.invoice ? (
        <Modal dialogId={updateInvoiceDialogId} title="Upravit fakturu">
          <UpdateInvoiceForm
            dialogId={updateInvoiceDialogId}
            lng={lng}
            invoice={attendee.invoice}
          />
        </Modal>
      ) : null}
    </div>
  );
}

export const dynamic = "force-dynamic";
