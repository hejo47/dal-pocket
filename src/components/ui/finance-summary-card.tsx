import type { ReactNode } from "react";
import { MoneyAmount } from "@/components/ui/money-amount";

export function FinanceSummaryCard({ title, amount, tone = "plain", action, children }: {
  title: string; amount: number | null; tone?: "plain" | "forecast" | "balance"; action?: ReactNode; children?: ReactNode;
}) {
  const surface = tone === "forecast" ? "border-black-010 bg-black-002" : "border-black-010 bg-white";
  return <section aria-label={title} className={`flex min-w-0 flex-col gap-4 rounded-[var(--radius-ui)] border p-5 ${surface}`}>
    <div className="flex min-w-0 flex-col gap-2"><div className="flex items-center gap-1"><h2 className="text-sm font-semibold text-black-030">{title}</h2>{action}</div>
      {amount !== null && <p><MoneyAmount amount={amount} balance={tone === "balance"} className="text-3xl font-semibold leading-130" unitClassName="ml-0.5 text-base" /></p>}
    </div>
    {children}
  </section>;
}
