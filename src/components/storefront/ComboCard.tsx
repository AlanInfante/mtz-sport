import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/money";
import { CatalogImage } from "./ProductCard";

export type ComboCardData = {
  slug: string;
  name: string;
  priceCents: number;
  savingsCents: number;
  currency: string;
  primaryImageUrl: string | null;
  inStock: boolean;
};

export function ComboCard({ combo }: { combo: ComboCardData }) {
  return (
    <li className="flex">
      <Link
        href={`/combo/${combo.slug}`}
        className="group flex w-full flex-col overflow-hidden rounded-card bg-card transition-[translate,box-shadow] duration-300 hover:-translate-y-2 hover:shadow-md text-fg"
      >
        <div className="relative aspect-square w-full overflow-hidden bg-muted">
          <div className="relative size-full transition-transform duration-500 group-hover:scale-105">
            <CatalogImage src={combo.primaryImageUrl} alt={combo.name} />
          </div>
          {combo.savingsCents > 0 ? (
            <Badge className="absolute left-3 top-3 h-auto bg-primary px-3 py-1 text-sm font-bold text-primary-fg">
              Ahorrás {formatMoney(combo.savingsCents, combo.currency)}
            </Badge>
          ) : null}
        </div>
        <div className="flex flex-1 flex-col gap-1 p-4">
          <h3 className="text-lg font-bold leading-snug underline-offset-4 group-hover:underline">
            {combo.name}
          </h3>
          <p className="mt-auto pt-3 text-2xl font-extrabold tracking-tight tabular-nums">
            {formatMoney(combo.priceCents, combo.currency)}
          </p>
          {combo.inStock ? null : (
            <p className="text-sm font-semibold text-destructive">Sin stock</p>
          )}
        </div>
      </Link>
    </li>
  );
}
