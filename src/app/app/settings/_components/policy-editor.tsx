"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApiAction } from "@/hooks/use-api-action";
import { label } from "@/lib/i18n/en";
import { vendorsText } from "@/lib/i18n/vendors";
import {
  approverRoles,
  policySchema,
  policySubjects,
  type PolicyInput,
} from "@/lib/vendors/settings-schema";

const select = "border-input bg-background h-9 w-full rounded-lg border px-2 text-sm";
const step = { label: "Approval", role: "approver", group: 1, due_days: 5 };

export function PolicyEditor({ trigger, policy }: { trigger: string; policy?: PolicyInput }) {
  const [open, setOpen] = useState(false);
  const { run, pending } = useApiAction();
  const defaults: PolicyInput = policy
    ? { ...policy, min_amount: policy.min_amount === null ? null : Number(policy.min_amount) }
    : {
        id: null,
        name: "",
        subject_type: "vendor_onboarding",
        tiers: [],
        min_amount: null,
        sensitive_data_only: false,
        active: true,
        steps: [step],
      };
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PolicyInput>({ resolver: zodResolver(policySchema), defaultValues: defaults });
  const steps = useFieldArray({ control, name: "steps" });
  const id = policy?.id ?? "new";

  async function submit(values: PolicyInput) {
    if ((await run("/api/settings/policies", values, { success: "Saved" })) !== undefined)
      setOpen(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) reset(defaults);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {trigger}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{trigger}</DialogTitle>
          <DialogDescription>{vendorsText.settings.policiesHint}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-name`}>Name</Label>
            <Input id={`${id}-name`} aria-invalid={Boolean(errors.name)} {...register("name")} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-subject`}>Applies to</Label>
              <select id={`${id}-subject`} className={select} {...register("subject_type")}>
                {policySubjects.map((s) => (
                  <option key={s} value={s}>
                    {label(s)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-amount`}>Minimum amount</Label>
              <Input
                id={`${id}-amount`}
                type="number"
                min={0}
                step="any"
                {...register("min_amount", {
                  setValueAs: (v) => (v === "" || v === null ? null : Number(v)),
                })}
              />
            </div>
          </div>
          <fieldset className="flex flex-wrap gap-4 text-sm">
            <legend className="mb-1 font-medium">Tiers (none selected means any)</legend>
            {(["critical", "high", "medium", "low"] as const).map((tier) => (
              <label key={tier} className="flex items-center gap-2">
                <input type="checkbox" className="size-4" value={tier} {...register("tiers")} />{" "}
                {label(tier)}
              </label>
            ))}
          </fieldset>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" className="size-4" {...register("sensitive_data_only")} /> Only
              when sensitive data is involved
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" className="size-4" {...register("active")} /> Active
            </label>
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Steps</legend>
            {steps.fields.map((field, i) => (
              <div
                key={field.id}
                className="grid grid-cols-2 gap-2 rounded-lg border p-2 sm:grid-cols-[1fr_1fr_5rem_5rem_auto]"
              >
                <Input
                  aria-label={`Step ${i + 1} name`}
                  aria-invalid={Boolean(errors.steps?.[i]?.label)}
                  {...register(`steps.${i}.label`)}
                />
                <select
                  aria-label={`Step ${i + 1} role`}
                  className={select}
                  {...register(`steps.${i}.role`)}
                >
                  {approverRoles.map((r) => (
                    <option key={r} value={r}>
                      {label(r)}
                    </option>
                  ))}
                </select>
                <Input
                  aria-label={`Step ${i + 1} group`}
                  title="Group"
                  type="number"
                  min={1}
                  max={9}
                  {...register(`steps.${i}.group`, { valueAsNumber: true })}
                />
                <Input
                  aria-label={`Step ${i + 1} days to decide`}
                  title="Days to decide"
                  type="number"
                  min={1}
                  max={90}
                  {...register(`steps.${i}.due_days`, { valueAsNumber: true })}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={steps.fields.length === 1}
                  onClick={() => steps.remove(i)}
                >
                  {vendorsText.vendors.remove}
                </Button>
              </div>
            ))}
            <p className="text-xs text-muted-foreground">
              Columns: step name, role, group number, days to decide.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={steps.fields.length >= 8}
              onClick={() => steps.append(step)}
            >
              Add step
            </Button>
          </fieldset>
          {Object.keys(errors).length ? (
            <p role="alert" className="text-xs text-destructive">
              Check the name and each step: every field needs a valid value.
            </p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Working…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
