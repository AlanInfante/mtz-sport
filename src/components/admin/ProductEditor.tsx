"use client";

import { useRouter } from "next/navigation";
import type { Result } from "@/lib/result";
import type { ProductData } from "@/lib/schemas/catalog";
import { ProductForm, type ProductFormValues } from "./ProductForm";
import { PublishControls } from "./PublishControls";
import { StockAdjuster } from "./StockAdjuster";
import { type VariantRowData, VariantsManager } from "./VariantsManager";

type VariantPayload = {
  sku: string;
  optionLabel: string;
  priceCents: number;
  stockQuantity?: number;
  isActive: boolean;
};

export type ProductEditorActions = {
  createProduct: (values: ProductData) => Promise<Result<{ id: string }>>;
  updateProduct: (id: string, values: ProductData) => Promise<Result<unknown>>;
  publishProduct: (id: string) => Promise<Result<unknown>>;
  unpublishProduct: (id: string) => Promise<Result<unknown>>;
  createVariant: (productId: string, payload: VariantPayload) => Promise<Result<unknown>>;
  updateVariant: (id: string, payload: VariantPayload) => Promise<Result<unknown>>;
  deleteVariant: (id: string) => Promise<Result<unknown>>;
  adjustStock: (
    variantId: string,
    newQuantity: number,
    reason?: string,
  ) => Promise<Result<{ previous: number; next: number }>>;
};

export function ProductEditor({
  categories,
  product,
  variants,
  actions,
}: {
  categories: { id: string; name: string }[];
  product: { id: string; isPublished: boolean; values: ProductFormValues } | null;
  variants: VariantRowData[];
  actions: ProductEditorActions;
}) {
  const router = useRouter();

  if (!product) {
    return (
      <ProductForm
        categories={categories}
        submitLabel="Crear producto"
        onSubmit={async (values) => {
          const result = await actions.createProduct(values);
          if (result.ok) router.push(`/admin/productos/${result.data.id}`);
          return result;
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <PublishControls
        isPublished={product.isPublished}
        onPublish={() => actions.publishProduct(product.id)}
        onUnpublish={() => actions.unpublishProduct(product.id)}
      />
      <ProductForm
        categories={categories}
        initial={product.values}
        submitLabel="Guardar cambios"
        onSubmit={(values) => actions.updateProduct(product.id, values)}
      />
      <VariantsManager
        variants={variants}
        onCreate={(payload) => actions.createVariant(product.id, payload)}
        onUpdate={actions.updateVariant}
        onDelete={actions.deleteVariant}
        renderStock={(variant) => (
          <StockAdjuster
            itemId={variant.id}
            current={variant.stockQuantity}
            onAdjust={actions.adjustStock}
          />
        )}
      />
    </div>
  );
}
