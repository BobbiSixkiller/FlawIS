import { BreadcrumbLabel } from "@/components/breadcrumb-labels";
import Dropdown, { DropdownItem } from "@/components/dropdown";
import Icon from "@/components/icon";
import { conferenceSections, deleteSection } from "./actions";
import {
  SectionFragment,
  SubmissionFilesFragment,
} from "@/lib/graphql/generated/graphql";
import ModalTrigger from "@/components/modal-trigger";
import Modal from "@/components/modal";
import SectionForm from "./_components/section-form";
import ConfirmDeleteForm from "@/components/form/confirm-delete-form";
import Link from "next/link";

export default async function SectionsPage({
  params,
}: {
  params: Promise<{ lng: string; slug: string }>;
}) {
  const { slug, lng } = await params;
  const conference = await conferenceSections({ sort: [], slug, first: 1000 });

  const newSectionDialogId = "new-section";

  return (
    <div>
      <BreadcrumbLabel
        param="slug"
        value={slug}
        path={`/flawis/conferences/${encodeURIComponent(slug)}`}
        label={conference.translations[lng === "en" ? "en" : "sk"].name}
      />
      <ModalTrigger dialogId={newSectionDialogId} size="sm">
        <Icon name="plus" className="h-5 w-5" />
        Nova
      </ModalTrigger>

      <div className="-mx-6 sm:mx-0 divide-y dark:divide-border">
        {conference?.sections.map((s) => (
          <Section key={s.id} lng={lng} section={s} />
        ))}
      </div>

      <Modal title="Nova sekcia" dialogId={newSectionDialogId}>
        <SectionForm
          dialogId={newSectionDialogId}
          conferenceId={conference.id}
        />
      </Modal>
    </div>
  );
}

function Section({
  lng,
  section,
}: {
  lng: string;
  section: SectionFragment & { submissions: SubmissionFilesFragment };
}) {
  function countFiles(submissions: SubmissionFilesFragment) {
    return submissions.edges?.reduce((acc, edge) => {
      if (edge?.node.fileUrl) {
        return acc + 1;
      } else return acc;
    }, 0);
  }

  const updateSectionDialogId = `update-section-${section.id}`;
  const deleteSectionDialogId = `delete-section-${section.id}`;

  const dropdownItems: DropdownItem[] = [
    <ModalTrigger dialogId={updateSectionDialogId} key={0} size="sm">
      Aktualizovat
    </ModalTrigger>,
    <ModalTrigger dialogId={deleteSectionDialogId} key={1} size="sm">
      Zmazat
    </ModalTrigger>,
  ];

  return (
    <div className="p-6 sm:p-4 flex justify-between sm:items-center gap-4 dark:text-foreground">
      <div className="flex flex-col w-3/4">
        <span className="text-lg">
          {section.translations[lng as "sk" | "en"].name}
        </span>
        <span className="text-sm text-muted-foreground">
          {section.translations[lng as "sk" | "en"].topic}
        </span>
        <span className="whitespace-nowrap sm:hidden text-sm">
          {countFiles(section.submissions)}/ {section.submissions.totalCount}
        </span>
      </div>

      <span className="whitespace-nowrap hidden sm:block">
        {countFiles(section.submissions)} / {section.submissions.totalCount}
      </span>

      <Dropdown
        trigger={<Icon name="ellipsis-horizontal" className="h-5 w-5" />}
        triggerProps={{ variant: "ghost", size: "icon" }}
        items={
          countFiles(section.submissions) > 0
            ? [
                ...dropdownItems,
                <Link
                  key={2}
                  href={`/minio?bucketName=${section.conference?.slug}${
                    section.submissions.edges
                      .map((sub) =>
                        sub?.node.fileUrl ? `&url=${sub.node.fileUrl}` : null,
                      ) // Return null for invalid entries
                      .filter(Boolean) // Filter out null values
                      .join("") // Join without adding commas
                  }`}
                >
                  Prispevky.zip
                </Link>,
              ]
            : dropdownItems
        }
      />

      <Modal dialogId={deleteSectionDialogId} title="Zmazat sekciu">
        <ConfirmDeleteForm
          dialogId={deleteSectionDialogId}
          text="Naozaj si prajete zmazat tuto sekciu?"
          action={async () => {
            "use server";
            return deleteSection({ id: section.id });
          }}
        />
      </Modal>
      <Modal dialogId={updateSectionDialogId} title="Aktualizovat sekciu">
        {section.conference && (
          <SectionForm
            dialogId={updateSectionDialogId}
            conferenceId={section.conference.id}
            section={section}
          />
        )}
      </Modal>
    </div>
  );
}
