"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import {
  type CarouselApi,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  Carousel as UiCarousel,
} from "@/components/ui/carousel";

export type HeroSlide = {
  id: string;
  imageUrl: string;
  headline: string;
  subtext: string | null;
  ctaText: string | null;
  ctaLink: string | null;
};

const AUTOPLAY_MS = 6000;

/**
 * Homepage hero. Autoplay is off for visitors who prefer reduced motion, pauses while the pointer
 * or keyboard focus is inside, and never starts for a single slide.
 */
export function Carousel({ slides }: { slides: HeroSlide[] }) {
  const [api, setApi] = useState<CarouselApi>();
  const [paused, setPaused] = useState(false);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (!api) return;
    const onSelect = () => setCurrent(api.selectedScrollSnap());
    onSelect();
    api.on("select", onSelect);
    return () => {
      api.off("select", onSelect);
    };
  }, [api]);

  useEffect(() => {
    if (!api || paused || slides.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => api.scrollNext(), AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [api, paused, slides.length]);

  return (
    <section
      aria-roledescription="carrusel"
      aria-label="Novedades y ofertas"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="relative"
    >
      <UiCarousel setApi={setApi} opts={{ loop: slides.length > 1 }}>
        <CarouselContent>
          {slides.map((slide, index) => (
            <CarouselItem key={slide.id}>
              <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-muted sm:aspect-hero">
                <Image
                  src={slide.imageUrl}
                  alt=""
                  fill
                  sizes="(min-width: 1280px) 1232px, 100vw"
                  priority={index === 0}
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-overlay/70 via-overlay/30 to-transparent" />
                <div className="absolute inset-0 flex flex-col items-start justify-center gap-3 p-6 text-on-overlay sm:p-12">
                  <h2 className="max-w-xl text-3xl font-extrabold leading-tight sm:text-5xl">
                    {slide.headline}
                  </h2>
                  {slide.subtext ? (
                    <p className="max-w-md text-base text-on-overlay/90 sm:text-lg">
                      {slide.subtext}
                    </p>
                  ) : null}
                  {slide.ctaText && slide.ctaLink ? (
                    <Link href={slide.ctaLink} className={buttonVariants({ size: "lg" })}>
                      {slide.ctaText}
                    </Link>
                  ) : null}
                </div>
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
        {slides.length > 1 ? (
          <>
            <CarouselPrevious className="left-3" />
            <CarouselNext className="right-3" />
          </>
        ) : null}
      </UiCarousel>
      {slides.length > 1 ? (
        <p className="mt-2 text-center text-sm text-fg-muted" aria-live="polite">
          {current + 1} / {slides.length}
        </p>
      ) : null}
    </section>
  );
}
