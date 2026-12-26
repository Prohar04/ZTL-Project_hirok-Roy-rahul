"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { slides } from "@/lib/content/deck";

const keys: Record<string, number> = {
  ArrowRight: 1,
  PageDown: 1,
  ArrowLeft: -1,
  PageUp: -1,
  Home: -slides.length,
  End: slides.length,
};

export function PitchDeck() {
  const [index, setIndex] = useState(0);
  const move = (step: number) =>
    setIndex((i) => Math.max(0, Math.min(slides.length - 1, i + step)));
  const slide = slides[index];

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const step = keys[event.key];
      if (!step || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      move(step);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <section aria-roledescription="slide deck" aria-label="Pitch deck">
      <div
        aria-live="polite"
        aria-label={`Slide ${index + 1} of ${slides.length}`}
        role="group"
        aria-roledescription="slide"
        className="flex min-h-96 flex-col justify-center rounded-sm border border-t-4 border-t-primary bg-card p-6 sm:aspect-video sm:p-14"
      >
        <h2 className="font-heading text-4xl text-balance sm:text-6xl">{slide.title}</h2>
        <ul className="mt-6 space-y-3 text-lg sm:text-2xl">
          {slide.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </div>
      <div className="mt-4 flex items-center justify-between gap-4">
        <Button
          variant="outline"
          size="icon-lg"
          aria-label="Previous slide"
          disabled={index === 0}
          onClick={() => move(-1)}
        >
          <ChevronLeftIcon />
        </Button>
        <ol className="flex flex-wrap justify-center gap-1">
          {slides.map((s, i) => (
            <li key={s.title}>
              <button
                type="button"
                aria-label={`Slide ${i + 1}: ${s.title}`}
                aria-current={i === index ? "step" : undefined}
                onClick={() => setIndex(i)}
                className="size-8 rounded-full text-sm text-muted-foreground tabular-nums aria-[current=step]:bg-primary aria-[current=step]:text-primary-foreground"
              >
                {i + 1}
              </button>
            </li>
          ))}
        </ol>
        <Button
          variant="outline"
          size="icon-lg"
          aria-label="Next slide"
          disabled={index === slides.length - 1}
          onClick={() => move(1)}
        >
          <ChevronRightIcon />
        </Button>
      </div>
    </section>
  );
}
