import type { Metadata } from "next";
import { CategoryForm } from "@/components/admin/CategoryForm";
import { CategoryRow } from "@/components/admin/CategoryRow";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listCategoriesForAdmin } from "@/server/catalog/admin-queries";
import { createCategory, deleteCategory, updateCategory } from "@/server/catalog/mutations";

export const metadata: Metadata = { title: "Categorías" };

export default async function AdminCategoriesPage() {
  const categories = await listCategoriesForAdmin();

  return (
    <section className="flex flex-col gap-8">
      <h1 className="text-3xl font-extrabold">Categorías</h1>

      <div className="flex flex-col gap-4 rounded-xl border bg-card p-6">
        <h2 className="text-xl font-semibold">Nueva categoría</h2>
        <CategoryForm submitLabel="Crear categoría" onSubmit={createCategory} />
      </div>

      {categories.length === 0 ? (
        <p className="text-fg-muted">
          Todavía no hay categorías. Creá la primera con el formulario.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Slug</TableHead>
              <TableHead>Orden</TableHead>
              <TableHead>Productos</TableHead>
              <TableHead>
                <span className="sr-only">Acciones</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {categories.map((item) => (
              <CategoryRow
                key={item.id}
                category={item}
                productCount={item.productCount}
                onUpdate={updateCategory}
                onDelete={deleteCategory}
              />
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
