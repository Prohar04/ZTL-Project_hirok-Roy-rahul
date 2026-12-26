"use client";

import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useApiAction } from "@/hooks/use-api-action";
import { ai } from "@/lib/i18n/ai";

/** `initial` only fills the box: nothing runs until the person presses Ask. */
export function AskForm({ initial, disabled }: { initial: string; disabled: boolean }) {
  const [prompt, setPrompt] = useState(initial);
  const { run, pending } = useApiAction();
  // Kept until the request succeeds, so pressing Ask again after a network error repeats nothing.
  const requestId = useRef<{ id: string; prompt: string } | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (requestId.current?.prompt !== prompt) requestId.current = { id: crypto.randomUUID(), prompt };
    if (await run("/api/ai/ask", { prompt, requestId: requestId.current.id })) requestId.current = null;
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Label htmlFor="ask">Your question or request</Label>
      <Textarea id="ask" rows={3} required minLength={3} maxLength={2000} placeholder={ai.command.placeholder} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={pending || disabled || prompt.trim().length < 3}>
          {pending ? <Spinner /> : null}
          {pending ? ai.command.asking : ai.command.ask}
        </Button>
      </div>
      <ul className="flex flex-wrap gap-2" aria-label="Example questions">
        {ai.command.examples.map((example) => (
          <li key={example}>
            <Button type="button" variant="outline" size="sm" className="h-auto py-1 text-left whitespace-normal" onClick={() => setPrompt(example)}>
              {example}
            </Button>
          </li>
        ))}
      </ul>
    </form>
  );
}
