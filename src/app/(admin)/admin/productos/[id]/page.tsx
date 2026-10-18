import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ProductEditor, type ProductEditorActions } from "@/components/admin/ProductEditor";
import { getProductForAdmin, listCategoriesForAdmin } from "@/server/catalog/admin-queries";
import {
  adjustStock,
  createProduct,
  createVariant,
  deleteVariant,
  publishProduct,
  unpublishProduct,
  updateProduct,
  updateVariant,
} from "@/server/catalog/mutations";

export const metadata: Metadata = { title: "Producto" };

const actions: ProductEditorActions = {
  createProduct: createProduct as ProductEditorActions["createProduct"],
  updateProduct,
  publishProduct,
  unpublishProduct,
  createVariant,
  updateVariant,
  deleteVariant,
  adjustStock,
};

export default async function AdminProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const categories = (await listCategoriesForAdmin()).map(({ id, name }) => ({ id, name }));

  if (id === "nuevo") {
    return (
      <section className="flex flex-col gap-6">
        <h1 className="text-3xl font-extrabold">Nuevo producto</h1>
        <p className="text-fg-muted">
          Primero cargá los datos del producto. Después vas a poder agregar sus variantes y
          publicarlo.
        </p>
        <ProductEditor categories={categories} product={null} variants={[]} actions={actions} />
      </section>
    );
  }

  if (!z.uuid().safeParse(id).success) notFound();
  const detail = await getProductForAdmin(id);
  if (!detail) notFound();
  const { product, variants } = detail;

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-3xl font-extrabold">{product.name}</h1>
      <ProductEditor
        categories={categories}
        product={{
          id: product.id,
          isPublished: product.isPublished,
          values: {
            categoryId: product.categoryId,
            name: product.name,
            slug: product.slug,
            description: product.description ?? "",
            brand: product.brand ?? "",
            primaryImageUrl: product.primaryImageUrl ?? "",
            seoTitle: product.seoTitle ?? "",
            seoDescription: product.seoDescription ?? "",
            isNew: product.isNew,
          },
        }}
        variants={variants}
        actions={actions}
      />
    </section>
  );
}
