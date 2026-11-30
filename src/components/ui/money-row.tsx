import { formatMoney } from "@/lib/pocket";
import type { ReactNode } from "react";

export function MoneyRow({ label, amount, nested = false, note }: { label: ReactNode; amount: number | null; nested?: boolean; note?: ReactNode }) {
  return <div className={`flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-black-010 py-3 last:border-0 ${nested ? "pl-4" : ""}`}>
    <dt className="flex min-w-0 items-center gap-2 text-sm leading-150 text-black-030">{nested && <span aria-hidden="true" className="text-[9px] text-black-030">▶</span>}{label}</dt>
    <dd className="ml-auto flex min-w-0 flex-col items-end"><span className="font-numbers break-all text-base font-semibold leading-150 text-black-100">{amount === null ? "??" : formatMoney(amount)}<span className="text-xs font-medium">원</span></span>{note && <span className="mt-1 text-xs font-normal leading-150 text-black-030">{note}</span>}</dd>
  </div>;
}
