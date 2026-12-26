"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useApiAction } from "@/hooks/use-api-action";

export function DraftEditor({ id, title, body }: { id: string; title: string; body: string }) {
  const [values, setValues] = useState({ title, body });
  const { run, pending } = useApiAction();
  const changed = values.title !== title || values.body !== body;

  function save(event: FormEvent) {
    event.preventDefault();
    void run(`/api/drafts/${id}`, { action: "edit", ...values }, { method: "PATCH", success: "Saved" });
  }

  return (
    <form onSubmit={save} className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="draft-title">Title</Label>
        <Input id="draft-title" required maxLength={200} value={values.title} onChange={(e) => setValues({ ...values, title: e.target.value })} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="draft-body">Text</Label>
        <Textarea id="draft-body" required rows={22} maxLength={20000} className="font-mono text-sm" value={values.body} onChange={(e) => setValues({ ...values, body: e.target.value })} />
      </div>
      <Button type="submit" size="sm" disabled={pending || !changed}>{pending ? "Saving…" : "Save changes"}</Button>
    </form>
  );
}
