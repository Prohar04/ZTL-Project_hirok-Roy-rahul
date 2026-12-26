"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { apiFetch } from "@/lib/api/client";
import { en } from "@/lib/i18n/en";
import { createClient } from "@/lib/supabase/client";

/** Silently opens an anonymous session and builds the private demo workspace. No sign-up, ever. */
export function WorkspaceGate({ configured }: { configured: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState("Opening a private session");
  const started = useRef(false);

  async function start() {
    setError(null);
    try {
      const supabase = createClient();
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        const { error: signInError } = await supabase.auth.signInAnonymously();
        if (signInError) {
          throw new Error(
            signInError.message.toLowerCase().includes("disabled")
              ? "Anonymous sign-ins are turned off for this deployment. The operator needs to enable them in Supabase."
              : signInError.message,
          );
        }
      }
      setStep("Preparing your demo workspace: vendors, contracts, assessments and a year of spend");
      await apiFetch("/api/workspace/bootstrap", { method: "POST" });
      // A full load so the server renders with the new session and workspace.
      window.location.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not prepare the workspace.");
    }
  }

  useEffect(() => {
    if (!configured || started.current) return;
    started.current = true;
    start();
  }, [configured]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="font-heading text-3xl">{en.product}</h1>
      {!configured ? (
        <Alert>
          <AlertTitle>Not configured yet</AlertTitle>
          <AlertDescription>This deployment has no database credentials, so the workspace cannot open. The public pages still work.</AlertDescription>
        </Alert>
      ) : error ? (
        <>
          <Alert variant="destructive">
            <AlertTitle>The workspace could not open</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
          <Button onClick={start}>Try again</Button>
        </>
      ) : (
        <p role="status" className="text-muted-foreground flex items-center gap-2 text-sm"><Spinner /> {step}…</p>
      )}
      <p className="text-muted-foreground text-xs">{en.noAccount}</p>
      <Link href="/" className="text-sm underline">Back to the product page</Link>
    </main>
  );
}
