"use client";

import Link from "next/link";
import { type CSSProperties, useEffect, useId, useRef, useState } from "react";

// General sports-nutrition reference for people who train strength: 1.6 to 2.2 g per kg per day.
const LOW_G_PER_KG = 1.6;
const HIGH_G_PER_KG = 2.2;
// One typical whey serving.
const SCOOP_G = 25;
const DEFAULT_KG = 75;
const MIN_KG = 40;
const MAX_KG = 150;
// The bar's scale: the most anyone in range could need.
const SCALE_MAX_G = Math.round(MAX_KG * HIGH_G_PER_KG);

function proteinRange(kg: number) {
  return { low: Math.round(kg * LOW_G_PER_KG), high: Math.round(kg * HIGH_G_PER_KG) };
}

/** Counts from the previous value to the new one; jumps straight there under reduced motion. */
function useCountTo(target: number) {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = from.current;
    if (start === target) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      from.current = target;
      setShown(target);
      return;
    }
    const began = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - began) / 400);
      const eased = 1 - (1 - t) ** 3;
      const value = Math.round(start + (target - start) * eased);
      from.current = value;
      setShown(value);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return shown;
}

/**
 * The home's one live thing: slide or type your weight, read your daily protein range on a bar.
 * The server renders it with a 75 kg example, so without JavaScript it still shows a full answer.
 */
export function ProteinCalculator({ proteinHref }: { proteinHref: string }) {
  const inputId = useId();
  const [kg, setKg] = useState(DEFAULT_KG);
  const { low, high } = proteinRange(kg);
  const shownLow = useCountTo(low);
  const shownHigh = useCountTo(high);
  const scoops = Math.max(1, Math.round(low / SCOOP_G / 2));

  return (
    <div className="flex flex-col gap-8 rounded-card bg-surface p-6 text-fg sm:p-10">
      <div className="flex flex-col gap-4">
        <div className="flex items-baseline justify-between gap-4">
          <label htmlFor={inputId} className="text-lg font-bold">
            Tu peso
          </label>
          <span className="text-4xl font-extrabold tracking-tight tabular-nums">
            {kg}
            <span className="text-2xl text-fg-muted"> kg</span>
          </span>
        </div>
        <input
          id={inputId}
          type="range"
          min={MIN_KG}
          max={MAX_KG}
          step={1}
          value={kg}
          onChange={(event) => setKg(Number(event.target.value))}
          aria-describedby={`${inputId}-result`}
          className="h-3 w-full cursor-pointer accent-primary"
        />
      </div>

      <output
        id={`${inputId}-result`}
        htmlFor={inputId}
        aria-live="polite"
        className="flex flex-col gap-4"
      >
        <span className="text-6xl font-extrabold tracking-tight tabular-nums sm:text-7xl">
          {shownLow}–{shownHigh} g
        </span>
        <span className="text-lg">de proteína por día, entre comidas y suplementos.</span>
        {/* The range drawn on a 0 to 330 g scale: it slides and stretches as the weight changes. */}
        <span
          className="relative block h-4 overflow-hidden rounded-full bg-muted"
          aria-hidden="true"
        >
          <span
            className="absolute inset-y-0 rounded-full bg-primary transition-all duration-500"
            style={
              {
                left: `${(low / SCALE_MAX_G) * 100}%`,
                width: `${((high - low) / SCALE_MAX_G) * 100}%`,
              } as CSSProperties
            }
          />
        </span>
        <span className="text-fg-muted">
          Si la mitad sale de la comida, son unos {scoops} {scoops === 1 ? "scoop" : "scoops"} de
          whey ({SCOOP_G} g cada uno) para completar el mínimo.
        </span>
      </output>

      <p className="text-sm text-fg-muted">
        Es la referencia general para quien entrena fuerza: de 1,6 a 2,2 g por kilo de peso. Si
        tenés una condición de salud, consultalo con un profesional.
      </p>
      <Link
        href={proteinHref}
        className="self-start rounded-full bg-inverse px-8 py-3 text-lg font-semibold text-on-inverse transition-transform hover:scale-105 active:scale-95"
      >
        Ver proteínas
      </Link>
    </div>
  );
}
