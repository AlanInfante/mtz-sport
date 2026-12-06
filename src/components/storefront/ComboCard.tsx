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
    <li className="reveal flex">
      <Link
        href={`/combo/${combo.slug}`}
        className="group flex w-full flex-col overflow-hidden rounded-card bg-card text-fg"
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
          <h3 className="text-lg font-bold leading-snug">{combo.name}</h3>
          <p className="mt-auto pt-3 text-2xl font-extrabold tracking-tight">
            {formatMoney(combo.priceCents, combo.currency)}
          </p>
          {combo.inStock ? null : (
            <p className="text-sm font-semibold text-destructive">Sin stock</p>
          )}
        </div>
        <span className="bg-primary py-3 text-center text-sm font-bold text-primary-fg uppercase transition-colors group-hover:bg-inverse group-hover:text-on-inverse">
          Ver combo
        </span>
      </Link>
    </li>
  );
}
