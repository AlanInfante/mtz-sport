import { KettlebellMark } from "./KettlebellMark";

const PROMISES = ["Entrega en Zona Oeste", "Mercado Pago o efectivo"];

/**
 * The red band under the hero: what the shop sells and how, sliding past in the logo's red with
 * the kettlebell between words. Decorative (the same words are in the page), so hidden from AT;
 * it stops for visitors who ask for less motion.
 */
export function HomeMarquee({ words }: { words: string[] }) {
  const run = [...words, ...PROMISES];
  return (
    <div aria-hidden="true" className="bleed overflow-hidden bg-primary py-4 text-primary-fg">
      {/* Two identical runs side by side; the track slides one run's width and loops seamlessly. */}
      <div className="flex w-max animate-marquee">
        {[0, 1].map((copy) => (
          <ul key={copy} className="flex shrink-0 items-center">
            {run.map((word) => (
              <li key={word} className="flex items-center">
                <span className="px-8 text-3xl font-extrabold tracking-tighter whitespace-nowrap sm:text-5xl">
                  {word}
                </span>
                <KettlebellMark className="w-8 text-inverse sm:w-10" />
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}
