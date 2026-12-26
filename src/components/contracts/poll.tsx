"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { Spinner } from "@/components/ui/spinner";

/** Refreshes the page while a document is being read. */
export function Poll({ label }: { label: string }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(timer);
  }, [router]);
  return (
    <p role="status" className="text-muted-foreground flex items-center gap-2 text-sm">
      <Spinner aria-hidden /> {label}
    </p>
  );
}
