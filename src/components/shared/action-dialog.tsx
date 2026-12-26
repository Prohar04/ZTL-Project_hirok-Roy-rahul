"use client";

import { useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useApiAction } from "@/hooks/use-api-action";
import { label as codeLabel } from "@/lib/i18n/en";

export type Field = {
  name: string;
  label: string;
  type?: "text" | "textarea" | "email" | "number" | "date" | "select" | "multiselect" | "checkbox";
  /** Strings are labelled automatically; pass pairs for ids. */
  options?: (string | { value: string; label: string })[];
  required?: boolean;
  defaultValue?: string | number | boolean | string[] | null;
  help?: string;
};

type Props = {
  trigger: ReactNode;
  title: string;
  description?: string;
  url: string;
  method?: "POST" | "PATCH" | "DELETE";
  fields: Field[];
  /** Fixed values sent with the form. */
  values?: Record<string, unknown>;
  submitLabel?: string;
  success?: string;
  variant?: "default" | "outline" | "secondary" | "destructive" | "ghost";
  size?: "default" | "sm";
};

/**
 * A button that opens a form and sends JSON. The server's Zod schema is authoritative. Empty optional
 * fields are sent as null, numbers as numbers, multiselects as arrays and checkboxes as booleans.
 */
export function ActionDialog({ trigger, title, description, url, method = "POST", fields, values, submitLabel = "Save", success = "Saved", variant = "default", size = "sm" }: Props) {
  const [open, setOpen] = useState(false);
  const { run, pending } = useApiAction();
  const defaults = Object.fromEntries(fields.map((f) => [f.name, f.defaultValue ?? (f.type === "multiselect" ? [] : f.type === "checkbox" ? false : "")]));
  const { register, handleSubmit, reset, formState: { errors } } = useForm<Record<string, unknown>>({ defaultValues: defaults });

  async function submit(data: Record<string, unknown>) {
    const body: Record<string, unknown> = { ...values };
    for (const field of fields) {
      const value = data[field.name];
      if (field.type === "multiselect") body[field.name] = Array.isArray(value) ? value : value ? [value] : [];
      else if (field.type === "checkbox") body[field.name] = Boolean(value);
      else if (value === "" || value === undefined || value === null) body[field.name] = null;
      else body[field.name] = field.type === "number" ? Number(value) : value;
    }
    const result = await run(url, body, { method, success });
    if (result !== undefined) {
      setOpen(false);
      reset(defaults);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (next) reset(defaults); }}>
      <DialogTrigger asChild>
        <Button variant={variant} size={size}>{trigger}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : <DialogDescription className="sr-only">{title}</DialogDescription>}
        </DialogHeader>
        <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
          {fields.map((field) => {
            const id = `${title}-${field.name}`.replace(/\W+/g, "-");
            const rules = field.required ? { required: `${field.label} is required` } : {};
            const options = (field.options ?? []).map((o) => (typeof o === "string" ? { value: o, label: codeLabel(o) } : o));
            const error = errors[field.name]?.message as string | undefined;
            return (
              <div key={field.name} className="space-y-1.5">
                {field.type === "checkbox" ? (
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="size-4" {...register(field.name, rules)} /> {field.label}
                  </label>
                ) : field.type === "multiselect" ? (
                  <fieldset className="space-y-1">
                    <legend className="text-sm font-medium">{field.label}</legend>
                    <div className="grid grid-cols-2 gap-1">
                      {options.map((option) => (
                        <label key={option.value} className="flex items-center gap-2 text-sm">
                          <input type="checkbox" className="size-4" value={option.value} {...register(field.name)} /> {option.label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ) : (
                  <>
                    <Label htmlFor={id}>{field.label}{field.required ? <span aria-hidden> *</span> : null}</Label>
                    {field.type === "textarea" ? (
                      <Textarea id={id} rows={4} aria-invalid={Boolean(error)} {...register(field.name, rules)} />
                    ) : field.type === "select" ? (
                      <select id={id} aria-invalid={Boolean(error)} className="border-input bg-background h-9 w-full rounded-lg border px-2 text-sm" {...register(field.name, rules)}>
                        <option value="">Select…</option>
                        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                      </select>
                    ) : (
                      <Input id={id} type={field.type ?? "text"} step={field.type === "number" ? "any" : undefined} aria-invalid={Boolean(error)} {...register(field.name, rules)} />
                    )}
                  </>
                )}
                {field.help ? <p className="text-muted-foreground text-xs">{field.help}</p> : null}
                {error ? <p role="alert" className="text-destructive text-xs">{error}</p> : null}
              </div>
            );
          })}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" variant={variant === "destructive" ? "destructive" : "default"} disabled={pending}>{pending ? "Working…" : submitLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
