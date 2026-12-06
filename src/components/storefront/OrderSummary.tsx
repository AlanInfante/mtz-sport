import { formatMoney } from "@/lib/money";

type Line = {
  id: string;
  nameSnapshot: string;
  unitPriceCents: number;
  currency: string;
  quantity: number;
};

/** Order lines exactly as they were frozen at purchase time (never the live catalog price). */
export function OrderSummary({
  lines,
  totalCents,
  currency,
}: {
  lines: Line[];
  totalCents: number;
  currency: string;
}) {
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-2">
        {lines.map((line) => (
          <li key={line.id} className="flex justify-between gap-4 rounded-input bg-card px-4 py-3">
            <span>
              {line.nameSnapshot}
              <span className="block text-sm text-fg-muted">
                {line.quantity} × {formatMoney(line.unitPriceCents, line.currency)}
              </span>
            </span>
            <span className="font-semibold">
              {formatMoney(line.unitPriceCents * line.quantity, line.currency)}
            </span>
          </li>
        ))}
      </ul>
      <p className="flex justify-between text-lg">
        <span className="font-semibold">Total</span>
        <span className="text-2xl font-extrabold" data-testid="order-total">
          {formatMoney(totalCents, currency)}
        </span>
      </p>
    </div>
  );
}
