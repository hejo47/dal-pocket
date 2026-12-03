"use client";

import { PillButton } from "@/components/ui/pill-button";

export function ChoiceButtons<T extends string>({ label, value, options, onChange, disabled = false }: {
  label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (value: T) => void; disabled?: boolean;
}) {
  return <div role="group" aria-label={label} className="flex gap-1 rounded-[var(--radius-ui)] bg-black-002 p-1">
    {options.map((option) => <PillButton key={option.value} type="button" disabled={disabled} size="sm" className="min-w-0 flex-1" variant={value === option.value ? "filled" : "ghost"} aria-pressed={value === option.value} onClick={() => onChange(option.value)}>{option.label}</PillButton>)}
  </div>;
}
