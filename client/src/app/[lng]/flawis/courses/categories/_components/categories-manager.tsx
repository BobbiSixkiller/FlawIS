"use client";

import { useState } from "react";
import ConfirmDeleteForm from "@/components/form/confirm-delete-form";
import { localizedText } from "@/lib/i18n/text";
import Modal from "@/components/modal";
import ModalTrigger from "@/components/modal-trigger";
import Icon from "@/components/icon";
import { deleteCategoryAction } from "../../actions";
import CategoryForm from "./category-form";
import { CategoryFragment } from "@/lib/graphql/generated/graphql";

const CREATE_DIALOG_ID = "create-category";
const EDIT_DIALOG_ID = "edit-category";
const DELETE_DIALOG_ID = "delete-category";

export default function CategoriesManager({
  initialCategories,
  lng,
}: {
  initialCategories: CategoryFragment[];
  lng: string;
}) {
  const [selectedCategory, setSelectedCategory] = useState<
    CategoryFragment | undefined
  >(undefined);
  const t = localizedText(lng);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <ModalTrigger dialogId={CREATE_DIALOG_ID} size="sm">
          <Icon name="plus" className="size-5" /> Nová kategória
        </ModalTrigger>
      </div>

      {initialCategories.length === 0 ? (
        <p className="text-sm text-muted-foreground dark:text-muted-foreground">
          Žiadne kategórie. Vytvorte prvú kategóriu.
        </p>
      ) : (
        <div className="rounded-lg border dark:border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted dark:bg-card">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-foreground dark:text-muted-foreground">
                  Názov
                </th>
                <th className="px-4 py-3 text-left font-medium text-foreground dark:text-muted-foreground">
                  Slug
                </th>
                <th className="px-4 py-3 text-right font-medium text-foreground dark:text-muted-foreground">
                  Akcie
                </th>
              </tr>
            </thead>
            <tbody className="divide-y dark:divide-border">
              {initialCategories.map((cat) => (
                <tr key={String(cat.id)} className="dark:bg-card">
                  <td className="px-4 py-3 text-foreground dark:text-foreground">
                    {cat.name}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground dark:text-muted-foreground font-mono text-xs">
                    {cat.slug}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      <ModalTrigger
                        dialogId={EDIT_DIALOG_ID}
                        size="icon"
                        variant="ghost"
                        onClick={() => setSelectedCategory(cat)}
                      >
                        <Icon name="pencil" className="size-4" />
                      </ModalTrigger>
                      <ModalTrigger
                        dialogId={DELETE_DIALOG_ID}
                        size="icon"
                        variant="destructive"
                        aria-label={t(
                          `Zmazať kategóriu ${cat.name}`,
                          `Delete category ${cat.name}`,
                        )}
                        onClick={() => setSelectedCategory(cat)}
                      >
                        <Icon name="trash" className="size-4" />
                      </ModalTrigger>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal dialogId={CREATE_DIALOG_ID} title="Nová kategória">
        <CategoryForm dialogId={CREATE_DIALOG_ID} />
      </Modal>

      <Modal
        dialogId={DELETE_DIALOG_ID}
        title={t("Zmazať kategóriu", "Delete category")}
      >
        {selectedCategory && (
          <ConfirmDeleteForm
            dialogId={DELETE_DIALOG_ID}
            text={t(
              `Naozaj chcete zmazať kategóriu ${selectedCategory.name}?`,
              `Delete the category ${selectedCategory.name}?`,
            )}
            action={() => deleteCategoryAction({ id: selectedCategory.id })}
          />
        )}
      </Modal>

      <Modal dialogId={EDIT_DIALOG_ID} title="Upraviť kategóriu">
        <CategoryForm dialogId={EDIT_DIALOG_ID} category={selectedCategory} />
      </Modal>
    </div>
  );
}
