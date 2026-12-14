"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { formatMoney } from "@/lib/pocket";

export function SectionCard({ title, action, summary, expanded, onToggle, collapsible = false, children }: {
  title: string; action?: ReactNode; summary?: { label: string; amount: number }; expanded?: boolean; onToggle?: () => void; collapsible?: boolean; children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const contentId = useId();
  const canToggle = collapsible || Boolean(onToggle);
  const isExpanded = expanded ?? (collapsible ? open : true);
  return <section className="flex min-w-0 flex-col gap-3 rounded-[var(--radius-ui)] border border-black-010 p-4">
    <div className="flex min-h-11 items-center justify-between gap-2">
      <h2 className={`min-w-0 text-sm font-semibold leading-150 ${canToggle ? "" : "flex-1"}`}>{canToggle
        ? <button type="button" className="min-h-11 cursor-pointer py-2 text-left" aria-expanded={isExpanded} aria-controls={contentId} onClick={onToggle ?? (() => setOpen(!open))}>{title}</button>
        : title}</h2>
      {action && <div className="shrink-0" onClickCapture={() => { if (!isExpanded) { if (onToggle) onToggle(); else setOpen(true); } }}>{action}</div>}
      {canToggle && <IconButton className="ml-auto shrink-0" label={`${title} ${isExpanded ? "접기" : "펼치기"}`} aria-expanded={isExpanded} aria-controls={contentId} onClick={onToggle ?? (() => setOpen(!open))}><ChevronDown className={`transition-transform ${isExpanded ? "rotate-180" : ""}`} /></IconButton>}
    </div>
    <div id={contentId} hidden={!isExpanded} className={isExpanded ? "flex min-w-0 flex-col gap-3" : undefined}>
      {summary && <div className="flex flex-col gap-1">
        <p className="text-xs leading-150 text-black-030">{summary.label}</p>
        <p className="font-numbers text-2xl font-semibold leading-140">{formatMoney(summary.amount)}<span className="text-sm font-medium">원</span></p>
      </div>}
      {children}
    </div>
  </section>;
}
