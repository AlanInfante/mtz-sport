import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ComboEditor, type ComboEditorActions } from "@/components/admin/ComboEditor";
import { formatMoney } from "@/lib/money";
import { getComboForAdmin, listVariantOptions } from "@/server/combos/admin-queries";
import {
  adjustComboStock,
  createCombo,
  publishCombo,
  setComboItems,
  unpublishCombo,
  updateCombo,
} from "@/server/combos/mutations";

export const metadata: Metadata = { title: "Combo" };

const actions: ComboEditorActions = {
  createCombo: createCombo as ComboEditorActions["createCombo"],
  updateCombo,
  setComboItems,
  publishCombo,
  unpublishCombo,
  adjustComboStock,
};

export default async function AdminComboPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  if (id === "nuevo") {
    return (
      <section className="flex flex-col gap-6">
        <h1 className="text-3xl font-extrabold">Nuevo combo</h1>
        <p className="text-fg-muted">
          Primero cargá nombre y precio. Después vas a poder elegir qué productos incluye y
          publicarlo.
        </p>
        <ComboEditor combo={null} items={[]} options={[]} actions={actions} />
      </section>
    );
  }

  if (!z.uuid().safeParse(id).success) notFound();
  const [detail, options] = await Promise.all([getComboForAdmin(id), listVariantOptions()]);
  if (!detail) notFound();
  const { combo, items } = detail;

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-3xl font-extrabold">{combo.name}</h1>
      <ComboEditor
        combo={{
          id: combo.id,
          isPublished: combo.isPublished,
          stockQuantity: combo.stockQuantity,
          stockReserved: combo.stockReserved,
          savingsLabel:
            combo.savingsCents > 0
              ? `Ahorro calculado: ${formatMoney(combo.savingsCents, combo.currency)}.`
              : "Sin ahorro calculado todavía.",
          values: {
            name: combo.name,
            slug: combo.slug,
            priceCents: combo.priceCents,
            primaryImageUrl: combo.primaryImageUrl ?? "",
            seoTitle: combo.seoTitle ?? "",
            seoDescription: combo.seoDescription ?? "",
            isFeatured: combo.isFeatured,
          },
        }}
        items={items.map(({ variantId, quantityLabel }) => ({ variantId, quantityLabel }))}
        options={options}
        actions={actions}
      />
    </section>
  );
}
