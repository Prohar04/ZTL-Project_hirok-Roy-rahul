"use client";

import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useApiAction } from "@/hooks/use-api-action";

type Props = {
  url: string;
  body?: unknown;
  method?: "POST" | "PATCH" | "DELETE";
  children: ReactNode;
  success?: string;
  /** Asks before running: use for destructive or irreversible actions. */
  confirm?: string;
  variant?: "default" | "outline" | "secondary" | "destructive" | "ghost";
  size?: "default" | "sm";
};

export function ActionButton({ url, body, method, children, success, confirm, variant = "outline", size = "sm" }: Props) {
  const { run, pending } = useApiAction();
  const [asking, setAsking] = useState(false);
  const go = () => run(url, body ?? {}, { method, success }).then(() => setAsking(false));
  return (
    <>
      <Button variant={variant} size={size} disabled={pending} onClick={confirm ? () => setAsking(true) : go}>
        {pending ? "Working…" : children}
      </Button>
      {confirm ? (
        <Dialog open={asking} onOpenChange={setAsking}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Are you sure?</DialogTitle>
              <DialogDescription>{confirm}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAsking(false)}>Cancel</Button>
              <Button variant={variant === "destructive" ? "destructive" : "default"} disabled={pending} onClick={go}>Confirm</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
    </>
  );
}
