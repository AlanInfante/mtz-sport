import { KettlebellMark } from "./KettlebellMark";

const ROWS = [
  { term: "Sale de", value: "Castelar" },
  { term: "Llega a", value: "Tu casa, en Zona Oeste" },
  { term: "Pagás con", value: "Mercado Pago o efectivo" },
  { term: "Coordinamos", value: "Por WhatsApp" },
];

/**
 * The local-delivery promise drawn as MTZ's own parcel label: the printed thing of this shop's
 * world, in the brand's black and red, instead of a stock picture.
 */
export function DeliveryLabel() {
  return (
    <div className="relative flex flex-col overflow-hidden rounded-card bg-inverse text-on-inverse">
      <div className="flex items-center justify-between gap-4 bg-primary px-6 py-4 text-primary-fg sm:px-8">
        <span className="text-2xl font-extrabold tracking-tight uppercase sm:text-3xl">
          Entrega local
        </span>
        <KettlebellMark className="w-10 shrink-0 text-inverse" />
      </div>
      <div className="flex items-end justify-between gap-4 px-6 pt-6 sm:px-8 sm:pt-8">
        <span className="text-6xl leading-none font-extrabold tracking-tight text-primary-text uppercase sm:text-8xl">
          MTZ
        </span>
        <span className="pb-2 text-right font-semibold text-on-inverse-muted">
          Castelar
          <br />
          Buenos Aires
        </span>
      </div>
      <dl className="flex flex-col gap-2 p-4 sm:p-6">
        {ROWS.map((row, index) => (
          <div
            key={row.term}
            className={`flex flex-col gap-1 rounded-input px-4 py-3 sm:flex-row sm:items-baseline sm:justify-between ${index % 2 === 0 ? "bg-inverse-raised" : ""}`}
          >
            <dt className="font-semibold text-on-inverse-muted">{row.term}</dt>
            <dd className="text-xl font-extrabold tracking-tight sm:text-2xl">{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
