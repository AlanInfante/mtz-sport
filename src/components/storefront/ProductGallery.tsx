"use client";

import Image from "next/image";
import { useState } from "react";

// Main image is the page's LCP element: it is eager (priority) and sized to the real layout slot.
const MAIN_SIZES = "(min-width: 1024px) 50vw, 100vw";

export function ProductGallery({ name, images }: { name: string; images: string[] }) {
  const [index, setIndex] = useState(0);
  const current = images[index] ?? images[0];

  if (!current) {
    return (
      <div
        role="img"
        aria-label={name}
        className="flex aspect-square w-full items-center justify-center rounded-card bg-muted text-fg-muted"
      >
        Sin foto
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-square w-full overflow-hidden rounded-card bg-muted">
        <Image src={current} alt={name} fill sizes={MAIN_SIZES} priority className="object-cover" />
      </div>
      {images.length > 1 ? (
        <ul className="flex gap-2">
          {images.map((src, position) => (
            <li key={src}>
              <button
                type="button"
                onClick={() => setIndex(position)}
                aria-label={`Ver foto ${position + 1} de ${images.length}`}
                aria-current={position === index}
                className="relative block size-16 overflow-hidden rounded-lg opacity-60 transition-opacity aria-[current=true]:opacity-100 aria-[current=true]:ring-2 aria-[current=true]:ring-primary"
              >
                <Image src={src} alt="" fill sizes="64px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
