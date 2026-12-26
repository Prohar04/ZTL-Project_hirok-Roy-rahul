import Link from "next/link";

import { AiBadge } from "@/components/shared/badges";
import { Section } from "@/components/shared/section";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { Block } from "@/lib/ai/tools";
import { ai } from "@/lib/i18n/ai";
import type { Tables } from "@/types/database";

import { ActionList } from "./action-list";

const kinds = ["facts", "estimates", "forecasts", "recommendations"] as const;

export function AiResult({ task, actions }: { task: Tables<"ai_tasks">; actions: Tables<"ai_actions">[] }) {
  const { blocks = [] } = task.output as { blocks?: Block[] };
  return (
    <div className="space-y-4" aria-live="polite">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <AiBadge provider={task.provider} />
        <span className="font-medium">{task.prompt}</span>
      </div>
      {task.provider === "rules" ? <p className="text-muted-foreground text-xs">{ai.command.ruleBased}</p> : null}
      {task.answer ? (
        <Alert variant={task.status === "failed" || task.kind === "refusal" ? "destructive" : "default"}>
          {task.provider === "model" ? <AlertTitle>{ai.command.narrative}</AlertTitle> : null}
          <AlertDescription className="whitespace-pre-wrap">{task.answer}</AlertDescription>
        </Alert>
      ) : null}
      {actions.length ? (
        <Section title={ai.command.actions}>
          <ActionList actions={actions} />
        </Section>
      ) : null}
      {blocks.map((block, index) => (
        <Section key={index} title={block.title} description={block.period}>
          <div className="space-y-4 text-sm">
            {kinds.map((kind) =>
              block[kind]?.length ? (
                <div key={kind}>
                  <h3 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">{ai.command[kind]}</h3>
                  <ul className="mt-1 list-disc space-y-1 pl-5">
                    {block[kind].map((line, i) => <li key={i} className="break-words">{line}</li>)}
                  </ul>
                </div>
              ) : null,
            )}
            {block.citations?.length ? (
              <div>
                <h3 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">{ai.command.sources}</h3>
                <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                  {block.citations.map((source) => (
                    <li key={source.href + source.label}><Link href={source.href} className="underline underline-offset-4">{source.label}</Link></li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </Section>
      ))}
      <p className="text-muted-foreground text-xs">{ai.command.disclaimer}</p>
    </div>
  );
}
