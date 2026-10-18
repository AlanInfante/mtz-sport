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
        className="group flex w-full flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-shadow hover:shadow-md"
      >
        <div className="relative aspect-square w-full overflow-hidden bg-muted">
          <CatalogImage src={combo.primaryImageUrl} alt={combo.name} />
          {combo.savingsCents > 0 ? (
            <Badge className="absolute left-3 top-3 bg-primary text-primary-foreground">
              Ahorrás {formatMoney(combo.savingsCents, combo.currency)}
            </Badge>
          ) : null}
        </div>
        <div className="flex flex-1 flex-col gap-1 p-4">
          <h3 className="font-semibold leading-snug">{combo.name}</h3>
          <p className="mt-auto pt-2 text-lg font-extrabold">
            {formatMoney(combo.priceCents, combo.currency)}
          </p>
          {combo.inStock ? null : <p className="text-sm text-destructive">Sin stock</p>}
        </div>
      </Link>
    </li>
  );
}
