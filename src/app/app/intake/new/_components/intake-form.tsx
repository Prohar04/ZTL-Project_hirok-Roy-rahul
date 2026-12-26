"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useApiAction } from "@/hooks/use-api-action";
import { label } from "@/lib/i18n/en";
import { vendorsText } from "@/lib/i18n/vendors";
import {
  categories,
  currencies,
  dataTypes,
  intakeSchema,
  systemAccess,
  type IntakeInput,
} from "@/lib/vendors/schema";

type Values = z.input<typeof intakeSchema>;

const fields = [
  { name: "vendor_name", label: "Supplier name", required: true },
  { name: "website", label: "Website" },
  { name: "registration_number", label: "Registration number" },
  { name: "tax_id", label: "Tax ID" },
] as const;

const select = "border-input bg-background h-9 w-full rounded-lg border px-2 text-sm";

export function IntakeForm({ currency }: { currency: IntakeInput["currency"] }) {
  const { run, pending } = useApiAction();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values, unknown, IntakeInput>({
    resolver: zodResolver(intakeSchema),
    defaultValues: { category: categories[0], currency, data_types: [], system_access: [] },
  });
  const blank = { setValueAs: (value: string) => (value?.trim() ? value : null) };
  const error = (name: keyof Values) =>
    errors[name] ? (
      <p id={`${name}-error`} role="alert" className="text-xs text-destructive">
        {errors[name]?.message}
      </p>
    ) : null;
  const described = (name: keyof Values) => ({
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });

  return (
    <form
      onSubmit={handleSubmit((values) => run("/api/intake", values))}
      className="space-y-5"
      noValidate
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((field) => (
          <div key={field.name} className="space-y-1.5">
            <Label htmlFor={field.name}>
              {field.label}
              {"required" in field ? <span aria-hidden> *</span> : null}
            </Label>
            <Input
              id={field.name}
              {...described(field.name)}
              {...register(field.name, "required" in field ? {} : blank)}
            />
            {error(field.name)}
          </div>
        ))}
        <div className="space-y-1.5">
          <Label htmlFor="category">Category</Label>
          <select id="category" className={select} {...register("category")}>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="needed_by">Needed by</Label>
          <Input id="needed_by" type="date" {...register("needed_by", blank)} />
          {error("needed_by")}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="annual_value">Estimated annual value</Label>
          <Input
            id="annual_value"
            type="number"
            min={0}
            step="any"
            {...described("annual_value")}
            {...register("annual_value", {
              setValueAs: (v) => (v === "" || v === null ? null : Number(v)),
            })}
          />
          {error("annual_value")}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="currency">Currency</Label>
          <select id="currency" className={select} {...register("currency")}>
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="service_description">
          What will they do?<span aria-hidden> *</span>
        </Label>
        <Textarea
          id="service_description"
          rows={4}
          {...described("service_description")}
          {...register("service_description")}
        />
        {error("service_description")}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="business_justification">Business justification</Label>
        <Textarea id="business_justification" rows={3} {...register("business_justification")} />
      </div>
      {(
        [
          ["data_types", "Data they will handle", dataTypes],
          ["system_access", "Access to our systems", systemAccess],
        ] as const
      ).map(([name, legend, options]) => (
        <fieldset key={name} className="space-y-2">
          <legend className="text-sm font-medium">{legend}</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {options.map((option) => (
              <label key={option} className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="size-4" value={option} {...register(name)} />{" "}
                {label(option)}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <Button type="submit" disabled={pending}>
        {pending ? "Checking and screening…" : vendorsText.intake.submit}
      </Button>
    </form>
  );
}
