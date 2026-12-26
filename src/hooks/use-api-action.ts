"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { apiFetch } from "@/lib/api/client";

type Result = { href?: string; message?: string; reload?: boolean } | null;

/** Runs a JSON mutation: toast on failure or success, then refresh or follow `href` from the response. */
export function useApiAction() {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [refreshing, startRefresh] = useTransition();

  async function run<T = Result>(url: string, body?: unknown, options: { method?: string; success?: string } = {}): Promise<T | undefined> {
    setSending(true);
    try {
      const data = await apiFetch<T>(url, {
        method: options.method ?? "POST",
        headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const result = data as Result;
      const message = result?.message ?? options.success;
      if (message) toast.success(message);
      // A full load when the session context changed: mounted layouts would otherwise keep old data.
      if (result?.reload) window.location.assign(result.href ?? window.location.pathname);
      else startRefresh(() => (result?.href ? router.push(result.href) : router.refresh()));
      return data;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setSending(false);
    }
  }

  return { run, pending: sending || refreshing };
}
