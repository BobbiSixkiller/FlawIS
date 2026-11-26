"use client";
import { ModalBody, ModalFooter } from "@/components/form/modal-form-layout";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { FormContainer } from "@/components/form/form";
import useUser from "@/hooks/use-user";
import { uploadToMinio } from "@/lib/utilsClient";
import {
  AttendanceFragment,
  FieldType,
  FormFragment,
  Status,
} from "@/lib/graphql/generated/graphql";
import { useTranslation } from "@/hooks/use-translation";
import { createRegistrationSchema } from "@/lib/validation/registration-form-schema";
import { useDialogStore } from "@/stores/dialogStore";
import { useMessageStore } from "@/stores/messageStore";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import { updateCourseAttendee } from "../../actions";
import RegistrationFormFields from "../../_components/registration-form-fields";

interface AttendeeApplicationViewProps {
  attendee: AttendanceFragment["attendee"];
  registrationForm: FormFragment;
  dialogId: string;
}

export default function AttendeeApplicationView({
  attendee,
  registrationForm: currentForm,
  dialogId,
}: AttendeeApplicationViewProps) {
  const registrationForm = attendee.applicationForm || currentForm;
  const { lng } = useParams<{ lng: string }>();
  const user = useUser();
  const closeDialog = useDialogStore((s) => s.closeDialog);
  const setMessage = useMessageStore((s) => s.setMessage);

  const canEdit = attendee.status === Status.Applied;

  const existingAnswers = useMemo(() => {
    return (attendee.application?.answers ?? {}) as Record<
      string,
      string | string[]
    >;
  }, [attendee.application?.answers]);

  const defaultValues = useMemo(() => {
    const defaults: Record<string, string | string[] | File[] | undefined> = {};

    registrationForm.fields.forEach((field) => {
      if (field.type === FieldType.FileUpload) {
        defaults[`field_${field.id}`] = undefined;
      } else {
        const val = existingAnswers[field.id];

        if (val !== undefined) {
          defaults[`field_${field.id}`] = val;
        }
      }
    });

    return defaults;
  }, [registrationForm.fields, existingAnswers]);

  const { t } = useTranslation(lng, "validation");
  const schema = useMemo(
    () => createRegistrationSchema(registrationForm.fields, t, false),
    [registrationForm.fields, t],
  );

  const onSubmit = async (vals: Record<string, unknown>) => {
    const answers: Record<string, string | string[]> = {};

    await Promise.all(
      registrationForm.fields.map(async (field) => {
        const fieldName = `field_${field.id}`;
        const val = vals[fieldName];

        if (field.type === FieldType.FileUpload) {
          if (val === undefined) {
            const existing = existingAnswers[field.id];
            answers[field.id] = Array.isArray(existing) ? existing : [];
            return;
          }

          const files = (val as File[]) ?? [];
          const newUrls = await Promise.all(
            files.map((file) =>
              uploadToMinio("courses", `${user?.email}/${file.name}`, file),
            ),
          );

          answers[field.id] = newUrls;
        } else {
          answers[field.id] = (val as string) ?? "";
        }
      }),
    );

    const res = await updateCourseAttendee({
      id: attendee.id,
      application: {
        form: registrationForm.id,
        formVersion: registrationForm.version,
        revision: attendee.application.revision,
        answers,
      },
    });

    setMessage(res.message, res.success);

    if (res.success) {
      closeDialog(dialogId);
    }
  };

  type FormValues = z.input<typeof schema>;

  return (
    <FormContainer schema={schema} defaultValues={defaultValues}>
      {(methods) => (
        <form
          onSubmit={methods.handleSubmit(onSubmit)}
          className="flex min-h-0 min-w-0 flex-col gap-4"
        >
          <ModalBody className="space-y-4">
            {!canEdit && (
              <p className="text-sm text-amber-600 dark:text-amber-400">
                Prihlaska bola spracovana a nie je mozne ju upravovat.
              </p>
            )}

            <RegistrationFormFields
              fields={registrationForm.fields}
              canEdit={canEdit}
              existingAnswers={existingAnswers}
              lng={lng}
            />
          </ModalBody>
          <ModalFooter pending={methods.formState.isSubmitting}>
            {canEdit && (
              <Button
                type="submit"
                className="w-full"
                disabled={methods.formState.isSubmitting}
              >
                Uložiť
              </Button>
            )}
          </ModalFooter>
        </form>
      )}
    </FormContainer>
  );
}
