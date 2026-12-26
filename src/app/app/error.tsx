"use client";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function WorkspaceError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <Alert variant="destructive">
      <AlertTitle>This page could not load</AlertTitle>
      <AlertDescription className="space-y-3">
        <p>The record may have been removed, or your current role cannot see it.{error.digest ? ` Reference ${error.digest}.` : ""}</p>
        <Button size="sm" variant="outline" onClick={() => retry()}>Try again</Button>
      </AlertDescription>
    </Alert>
  );
}
