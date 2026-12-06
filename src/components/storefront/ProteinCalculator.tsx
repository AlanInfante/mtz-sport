"use client";

import Link from "next/link";
import { useId, useState } from "react";

// General sports-nutrition reference for people who train strength: 1.6 to 2.2 g per kg per day.
const LOW_G_PER_KG = 1.6;
const HIGH_G_PER_KG = 2.2;
// One typical whey serving.
const SCOOP_G = 25;
const DEFAULT_KG = 75;

function proteinRange(kg: number) {
  return { low: Math.round(kg * LOW_G_PER_KG), high: Math.round(kg * HIGH_G_PER_KG) };
}

/**
 * The home's one live thing: type your weight, read your daily protein range. The server renders
 * it with a 75 kg example, so without JavaScript it still shows a correct, complete answer.
 */
export function ProteinCalculator({ proteinHref }: { proteinHref: string }) {
  const inputId = useId();
  const [text, setText] = useState(String(DEFAULT_KG));
  const kg = Number.parseInt(text, 10);
  const valid = Number.isFinite(kg) && kg >= 30 && kg <= 250;
  const { low, high } = proteinRange(valid ? kg : DEFAULT_KG);

  return (
    <div className="flex flex-col gap-6 rounded-card bg-surface p-6 text-fg sm:p-8">
      <label htmlFor={inputId} className="text-lg font-bold">
        ¿Cuánto pesás?
      </label>
      <div className="flex items-center gap-3">
        <input
          id={inputId}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={text}
          onChange={(event) => setText(event.target.value.replace(/\D/g, "").slice(0, 3))}
          aria-describedby={`${inputId}-result`}
          className="w-32 rounded-input bg-background px-4 py-3 text-3xl font-extrabold tabular-nums outline-none focus-visible:ring-3 focus-visible:ring-ring"
        />
        <span className="text-2xl font-bold text-fg-muted">kg</span>
      </div>
      <output
        id={`${inputId}-result`}
        htmlFor={inputId}
        aria-live="polite"
        className="flex flex-col gap-1"
      >
        {valid ? (
          <>
            <span className="text-5xl font-extrabold tracking-tight tabular-nums">
              {low}–{high} g
            </span>
            <span className="text-fg-muted">
              de proteína por día, entre comidas y suplementos. Un scoop de whey suma unos {SCOOP_G}{" "}
              g.
            </span>
          </>
        ) : (
          <span className="text-fg-muted">Ingresá un peso entre 30 y 250 kg.</span>
        )}
      </output>
      <p className="text-sm text-fg-muted">
        Es la referencia general para quien entrena fuerza: de 1,6 a 2,2 g por kilo de peso. Si
        tenés una condición de salud, consultalo con un profesional.
      </p>
      <Link
        href={proteinHref}
        className="self-start rounded-lg bg-inverse px-6 py-3 font-bold text-on-inverse uppercase transition-colors hover:bg-primary hover:text-primary-fg"
      >
        Ver proteínas
      </Link>
    </div>
  );
}
