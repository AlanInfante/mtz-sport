import type { Metadata } from "next";
import { BannerForm } from "@/components/admin/BannerForm";
import { BannerRow } from "@/components/admin/BannerRow";
import { toArgentinaInput } from "@/lib/schemas/banner";
import { createBanner, deleteBanner, updateBanner } from "@/server/banners/mutations";
import { listBannersForAdmin } from "@/server/banners/queries";

export const metadata: Metadata = { title: "Banners" };

function statusOf(
  item: { isActive: boolean; activeFrom: Date | null; activeTo: Date | null },
  nowMs: number,
) {
  if (!item.isActive) return { label: "Desactivado", variant: "secondary" as const };
  if (item.activeTo && item.activeTo.getTime() <= nowMs) {
    return { label: "Vencido", variant: "destructive" as const };
  }
  if (item.activeFrom && item.activeFrom.getTime() > nowMs) {
    return { label: "Programado", variant: "secondary" as const };
  }
  return { label: "Visible", variant: "default" as const };
}

export default async function AdminBannersPage() {
  const banners = await listBannersForAdmin();
  const nowMs = Date.now();

  return (
    <section className="flex flex-col gap-8">
      <h1 className="text-3xl font-extrabold">Banners del inicio</h1>

      <div className="flex flex-col gap-4 rounded-xl border bg-card p-6">
        <h2 className="text-xl font-semibold">Nuevo banner</h2>
        <BannerForm submitLabel="Crear banner" onSubmit={createBanner} />
      </div>

      {banners.length === 0 ? (
        <p className="text-fg-muted">Todavía no hay banners. Creá el primero con el formulario.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {banners.map((item) => (
            <BannerRow
              key={item.id}
              id={item.id}
              values={{
                imageUrl: item.imageUrl,
                headline: item.headline,
                subtext: item.subtext ?? "",
                ctaText: item.ctaText ?? "",
                ctaLink: item.ctaLink ?? "",
                sortOrder: item.sortOrder,
                activeFrom: toArgentinaInput(item.activeFrom),
                activeTo: toArgentinaInput(item.activeTo),
                isActive: item.isActive,
              }}
              status={statusOf(item, nowMs)}
              onUpdate={updateBanner}
              onDelete={deleteBanner}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
