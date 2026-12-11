"use client";

import { useState } from "react";
import { Popover } from "radix-ui";
import { Calculator, Delete } from "lucide-react";
import { TextField } from "@/components/ui/form-field";
import { IconButton } from "@/components/ui/icon-button";
import { PillButton } from "@/components/ui/pill-button";
import { calculateMoneyExpression } from "@/lib/money-calculator";
import { formatMoney } from "@/lib/pocket";
import { cn } from "@/lib/utils";

export function CalculatorAmountField({ id, label, value, disabled, size = "default", placeholder, onChange }: {
  id: string; label: string; value: string; disabled?: boolean; size?: "default" | "large"; placeholder?: string; onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [expression, setExpression] = useState("");
  const result = calculateMoneyExpression(expression);
  return <div className={cn("flex min-w-0 items-center gap-1", size === "large" && "rounded-[var(--radius-ui)] border border-black-010 px-3 py-3")}>
    <TextField id={id} aria-label={label} inputMode="numeric" autoComplete="off" required disabled={disabled} placeholder={placeholder} className={cn("font-numbers min-w-0 flex-1", size === "large" && "rounded-none border-0 p-0 text-3xl")} value={value === "" ? "" : formatMoney(Number(value))} onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, 9))} />
    <span className={cn("text-black-030", size === "large" ? "text-sm" : "text-xs")}>원</span>
    <Popover.Root open={open} onOpenChange={(next) => { setOpen(next); if (next) setExpression(value); }}>
      <Popover.Trigger asChild><IconButton label={`${label} 계산기`} disabled={disabled}><Calculator /></IconButton></Popover.Trigger>
      <Popover.Portal><Popover.Content aria-label={`${label} 계산기`} side="bottom" align="end" sideOffset={6} collisionPadding={15} style={{maxHeight:"var(--radix-popover-content-available-height)"}} className="z-[60] flex overflow-y-auto w-72 max-w-[calc(100vw-30px)] flex-col gap-3 rounded-[var(--radius-ui)] border border-black-010 bg-white p-4 shadow-modal">
        <p className="text-sm font-semibold">{label} 계산기</p>
        <TextField aria-label="계산식" inputMode="decimal" autoComplete="off" placeholder="예: 12000 + 8000" value={expression} maxLength={120} onChange={(event) => setExpression(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); if (result !== null) {onChange(String(result));setOpen(false);} } }} />
        <p aria-live="polite" className="font-numbers min-h-6 text-right text-lg font-semibold">{result === null ? "—" : formatMoney(result) + "원"}</p>
        <div className="grid grid-cols-4 gap-1.5">{["7","8","9","÷","4","5","6","×","1","2","3","−","0","00",".","+"].map((key) => <PillButton key={key} variant="soft" size="sm" onClick={() => setExpression((current) => (current + (key === "−" ? "-" : key)).slice(0, 120))}>{key}</PillButton>)}</div>
        <div className="flex gap-2"><PillButton variant="outline" size="sm" onClick={() => setExpression("")}>초기화</PillButton><IconButton label="한 글자 지우기" onClick={() => setExpression((current) => current.slice(0,-1))}><Delete /></IconButton><PillButton className="ml-auto" size="sm" disabled={result === null} onClick={() => { if (result !== null) { onChange(String(result)); setOpen(false); } }}>적용</PillButton></div>
      </Popover.Content></Popover.Portal>
    </Popover.Root>
  </div>;
}
