"use client";

import { useRouter } from "next/navigation";
import type { Result } from "@/lib/result";
import { ComboForm, type ComboFormValues } from "./ComboForm";
import { ComboItemsEditor } from "./ComboItemsEditor";
import { PublishControls } from "./PublishControls";
import { StockAdjuster } from "./StockAdjuster";

type Item = { variantId: string; quantityLabel: string };

export type ComboEditorActions = {
  createCombo: (values: ComboFormValues) => Promise<Result<{ id: string }>>;
  updateCombo: (id: string, values: ComboFormValues) => Promise<Result<unknown>>;
  setComboItems: (id: string, items: Item[]) => Promise<Result<unknown>>;
  publishCombo: (id: string) => Promise<Result<unknown>>;
  unpublishCombo: (id: string) => Promise<Result<unknown>>;
  adjustComboStock: (
    id: string,
    quantity: number,
    reason?: string,
  ) => Promise<Result<{ previous: number; next: number }>>;
};

export function ComboEditor({
  combo,
  items,
  options,
  actions,
}: {
  combo: {
    id: string;
    isPublished: boolean;
    stockQuantity: number;
    stockReserved: number;
    savingsLabel: string;
    values: ComboFormValues;
  } | null;
  items: Item[];
  options: { id: string; label: string; suggestedItemLabel: string }[];
  actions: ComboEditorActions;
}) {
  const router = useRouter();

  if (!combo) {
    return (
      <ComboForm
        submitLabel="Crear combo"
        onSubmit={async (values) => {
          const result = await actions.createCombo(values);
          if (result.ok) router.push(`/admin/combos/${result.data.id}`);
          return result;
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <PublishControls
        isPublished={combo.isPublished}
        onPublish={() => actions.publishCombo(combo.id)}
        onUnpublish={() => actions.unpublishCombo(combo.id)}
      />
      <ComboForm
        initial={combo.values}
        submitLabel="Guardar cambios"
        onSubmit={(values) => actions.updateCombo(combo.id, values)}
      />
      <section className="flex flex-col gap-3" aria-labelledby="combo-stock">
        <h2 id="combo-stock" className="text-xl font-semibold">
          Stock del combo
        </h2>
        <p>
          Hay <strong>{combo.stockQuantity}</strong> combos en stock
          {combo.stockReserved > 0 ? ` (${combo.stockReserved} reservados)` : ""}.{" "}
          {combo.savingsLabel}
        </p>
        <div>
          <StockAdjuster
            itemId={combo.id}
            current={combo.stockQuantity}
            onAdjust={actions.adjustComboStock}
          />
        </div>
      </section>
      <ComboItemsEditor
        initial={items}
        options={options}
        onSave={(next) => actions.setComboItems(combo.id, next)}
      />
    </div>
  );
}
