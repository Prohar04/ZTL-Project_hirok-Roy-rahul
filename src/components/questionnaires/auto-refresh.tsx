"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Re-reads the page while documents are being processed, for about a minute. */
export function AutoRefresh({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    let left = 15;
    const timer = setInterval(() => (left-- > 0 ? router.refresh() : clearInterval(timer)), 4000);
    return () => clearInterval(timer);
  }, [active, router]);
  return null;
}
