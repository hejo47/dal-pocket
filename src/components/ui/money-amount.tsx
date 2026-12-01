import { formatMoney } from "@/lib/pocket";
import { cn } from "@/lib/utils";

export function MoneyAmount({ amount, balance = false, className, unitClassName }: {
  amount: number | null; balance?: boolean; className?: string; unitClassName?: string;
}) {
  const color = balance && amount !== null && amount !== 0
    ? amount > 0 ? "text-budget-accent" : "text-red-2"
    : "text-black-100";
  return <span className={cn("font-numbers break-all", color, className)}>
    {balance && amount !== null && amount > 0 ? "+" : ""}{amount === null ? "??" : formatMoney(amount)}<span className={cn("text-xs font-medium", unitClassName)}>원</span>
  </span>;
}
