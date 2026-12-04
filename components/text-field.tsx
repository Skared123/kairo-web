"use client";

import { useId, type ComponentProps } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useHydrated } from "@/lib/use-hydrated";

type TextFieldProps<T extends FieldValues> = {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
} & Omit<ComponentProps<typeof Input>, "name" | "id">;

/** A labelled input wired to React Hook Form, showing its error under it (shadcn/ui's Field pattern). */
export function TextField<T extends FieldValues>({ control, name, label, ...input }: TextFieldProps<T>) {
  // Unique per instance: Next.js keeps previous pages mounted but hidden, so a fixed id could repeat.
  const id = useId();
  // Read-only until React runs: text typed before then would be lost on save.
  const hydrated = useHydrated();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <Input
            {...input}
            {...field}
            readOnly={!hydrated || input.readOnly}
            id={id}
            aria-invalid={fieldState.invalid}
          />
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
        </Field>
      )}
    />
  );
}
