import { Button } from "@/components/ui/button";
import Heading from "@/components/heading";
import Modal from "@/components/modal";
import ModalTrigger from "@/components/modal-trigger";
import Icon from "@/components/icon";
import CourseForm from "./_components/course-form";
import { getCourses } from "./actions";
import OfferingList from "@/components/offering-list";
import Link from "next/link";

export default async function CoursesPage({
  params,
}: {
  params: Promise<{ lng: string }>;
}) {
  const { lng } = await params;
  const createCourseDialogId = "create-course";

  const initialData = await getCourses({ sort: [] });

  return (
    <div className="flex flex-col gap-6">
      <Heading
        lng={lng}
        heading="Kurzy"
        subHeading="Kurzy na falkute"
        items={[
          <Button
            key={0}
            size="sm"
            variant="secondary"
            nativeButton={false}
            role="link"
            render={<Link href="/courses/categories" />}
          >
            <Icon name="tag" className="size-5" /> Kategórie
          </Button>,
          <ModalTrigger key={1} dialogId={createCourseDialogId} size="sm">
            <Icon name="plus" className="size-5" /> Nový
          </ModalTrigger>,
        ]}
      />

      <OfferingList
        kind="course"
        initialData={initialData}
        vars={{ sort: [] }}
        hrefBase="/courses"
        lng={lng}
      />

      <Modal layout="wizard" dialogId={createCourseDialogId} title="Novy kurz">
        <CourseForm dialogId={createCourseDialogId} />
      </Modal>
    </div>
  );
}
