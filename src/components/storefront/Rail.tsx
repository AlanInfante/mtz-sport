"use client";

import { type ReactNode, useRef } from "react";

/**
 * A horizontal shelf of cards that snaps card by card. It scrolls by touch, trackpad or the two
 * arrow buttons; the list itself is plain HTML, so without JavaScript it still scrolls.
 */
export function Rail({ label, children }: { label: string; children: ReactNode }) {
  const listRef = useRef<HTMLUListElement>(null);

  function move(direction: 1 | -1) {
    const list = listRef.current;
    if (!list) return;
    const card = list.querySelector("li");
    const step = card ? card.getBoundingClientRect().width + 16 : list.clientWidth * 0.8;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    list.scrollBy({ left: direction * step, behavior: reduce ? "auto" : "smooth" });
  }

  return (
    <div className="flex flex-col gap-4">
      <ul
        ref={listRef}
        aria-label={label}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-2 no-scrollbar *:w-64 *:shrink-0 *:snap-start sm:*:w-72"
      >
        {children}
      </ul>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => move(-1)}
          aria-label={`Anterior en ${label}`}
          className="grid size-12 place-items-center rounded-full bg-card text-2xl font-bold transition-transform hover:scale-110 active:scale-95"
        >
          ‹
        </button>
        <button
          type="button"
          onClick={() => move(1)}
          aria-label={`Siguiente en ${label}`}
          className="grid size-12 place-items-center rounded-full bg-card text-2xl font-bold transition-transform hover:scale-110 active:scale-95"
        >
          ›
        </button>
      </div>
    </div>
  );
}
