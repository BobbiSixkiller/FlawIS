import { BreadcrumbLabel } from "@/components/breadcrumb-labels";
import { getCourse } from "@/app/[lng]/flawis/courses/[id]/actions";
import CourseRegistrationForm from "@/app/[lng]/flawis/courses/[id]/_components/course-registration-form";
import Modal from "@/components/modal";
import { redirect } from "next/navigation";

export default async function InterceptingModal({
  params,
}: {
  params: Promise<{ lng: string; id: string }>;
}) {
  const { id } = await params;
  const course = await getCourse({ id });

  if (course && course.attending) {
    return redirect(`/${id}`);
  }

  return (
    <Modal
      layout="wizard"
      dialogId="course-signup"
      isInterceptingRoute
      title="Prihlasit sa na kurz"
    >
      <BreadcrumbLabel
        param="id"
        value={id}
        path={`/courses/${encodeURIComponent(id)}`}
        label={course.name}
      />
      <CourseRegistrationForm course={course} />
    </Modal>
  );
}
