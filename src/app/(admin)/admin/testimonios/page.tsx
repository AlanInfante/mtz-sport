import type { Metadata } from "next";
import { TestimonialForm } from "@/components/admin/TestimonialForm";
import { TestimonialRow } from "@/components/admin/TestimonialRow";
import {
  createTestimonial,
  deleteTestimonial,
  updateTestimonial,
} from "@/server/testimonials/mutations";
import { listTestimonialsForAdmin } from "@/server/testimonials/queries";

export const metadata: Metadata = { title: "Testimonios" };

export default async function AdminTestimonialsPage() {
  const items = await listTestimonialsForAdmin();

  return (
    <section className="flex flex-col gap-8">
      <h1 className="text-3xl font-extrabold">Testimonios</h1>

      <div className="flex flex-col gap-4 rounded-xl border bg-card p-6">
        <h2 className="text-xl font-semibold">Nuevo testimonio</h2>
        <TestimonialForm submitLabel="Crear testimonio" onSubmit={createTestimonial} />
      </div>

      {items.length === 0 ? (
        <p className="text-fg-muted">
          Todavía no cargaste testimonios. Los que publiques se ven en el inicio.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <TestimonialRow
              key={item.id}
              id={item.id}
              values={{
                customerName: item.customerName,
                quote: item.quote,
                photoUrl: item.photoUrl ?? "",
                sortOrder: item.sortOrder,
                isPublished: item.isPublished,
              }}
              onUpdate={updateTestimonial}
              onDelete={deleteTestimonial}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
