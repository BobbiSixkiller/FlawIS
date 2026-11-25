import FormLibraryDialogs, {
  FormActions,
  CreateFormButton,
  FormLibraryError,
} from "./_components/form-library-dialogs";
import { localizedText as tr } from "@/lib/i18n/text";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";

import { getFormLibrary, getFormVersions } from "@/lib/reviews/actions";
import { executeGqlFetch } from "@/lib/graphql/actions";
import { CoursesDocument } from "@/lib/graphql/generated/graphql";

export default async function FormsPage({
  params,
  searchParams,
}: {
  params: Promise<{ lng: string }>;
  searchParams: Promise<{ form?: string | string[] }>;
}) {
  const [{ lng }, query, forms, response] = await Promise.all([
    params,
    searchParams,
    getFormLibrary(),
    executeGqlFetch(
      CoursesDocument,
      { sort: [], first: 100 },
      null,
      undefined,
      "no-store",
    ),
  ]);
  const selected = forms.find((form) => form.id === query.form);
  const initialHistory = selected
    ? {
        definition: {
          id: selected.id,
          name: selected.name,
          description: selected.description,
        },
        versions: await getFormVersions(selected.id),
      }
    : null;
  const t = tr(lng);
  return (
    <FormLibraryDialogs
      key={selected?.id || "library"}
      initialHistory={initialHistory}
      lng={lng}
      courses={
        response.data?.courses.edges?.flatMap((e) =>
          e?.node ? [{ id: e.node.id, name: e.node.name }] : [],
        ) || []
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">
              {t("Knižnica formulárov", "Form library")}
            </h1>
            <p className="text-muted-foreground">
              {t(
                "Opakovane použiteľné formuláre. Publikované verzie sa nemenia.",
                "Reusable forms. Published versions are immutable.",
              )}
            </p>
          </div>
          <CreateFormButton lng={lng} />
        </div>
        <FormLibraryError />
        <div className="grid gap-4 md:grid-cols-2">
          {forms.map(({ id, name, description, latestVersion }) => (
            <Card key={id}>
              <CardHeader>
                <CardTitle>{name}</CardTitle>
                <CardDescription>{description}</CardDescription>
              </CardHeader>
              <CardContent>
                <Badge variant="secondary">v{latestVersion}</Badge>
              </CardContent>
              <CardFooter className="mt-auto flex-wrap gap-2">
                <FormActions definition={{ id, name, description }} lng={lng} />
              </CardFooter>
            </Card>
          ))}
        </div>
        {!forms.length && (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>
                {t(
                  "Vytvorte prvý zdieľaný formulár",
                  "Create your first shared form",
                )}
              </EmptyTitle>
            </EmptyHeader>
          </Empty>
        )}
      </div>
    </FormLibraryDialogs>
  );
}
