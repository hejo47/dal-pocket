"use client";

import { useState } from "react";
import { Plus, SquarePen, Trash2 } from "lucide-react";
import { usePocket } from "@/components/providers/pocket-provider";
import { SectionCard } from "@/components/ui/section-card";
import { MoneyRow } from "@/components/ui/money-row";
import { MoneyAmount } from "@/components/ui/money-amount";
import { IconButton } from "@/components/ui/icon-button";
import { RecordRemoveButton } from "@/components/ui/record-remove-button";
import { ChoiceButtons } from "@/components/ui/choice-buttons";
import { ActionButtonRow } from "@/components/ui/action-button-row";
import { PillButton } from "@/components/ui/pill-button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DateField, FieldError, FieldLabel, TextField } from "@/components/ui/form-field";
import { settlementNetting, financeOf, payableSummary } from "@/lib/finance";
import type { SettlementMethod } from "@/lib/finance";
import { formatMoney, getPeriod, isDateKey, parseAmount, shortDate, validAmount } from "@/lib/pocket";
import type { Expense, PocketData } from "@/lib/pocket";

export function SettlementCarryover({ month }: { month: string }) {
  const pocket = usePocket();
  return <SettlementSummaryForm month={month} today={pocket.today} data={pocket.data} onStatement={pocket.registerSettlementStatement} onComplete={pocket.completeSettlement} onDelete={pocket.deletePayable} onEditExpense={pocket.openEditor} />;
}

export function SettlementSummaryForm({ month, today, data, onStatement, onComplete, onDelete, onEditExpense }: {
  month: string; today: string; data: PocketData;
  onStatement: (amount: number, date: string, memo: string, completed?: boolean, expenseId?: string, method?: SettlementMethod) => boolean;
  onComplete: (month: string, method: SettlementMethod) => boolean;
  onDelete: (expenseId: string) => boolean;
  onEditExpense?: (expense: Expense) => void;
}) {
  const [open, setOpen] = useState(false), [editingId, setEditingId] = useState<string | null>(null);
  const [amount, setAmount] = useState(""), [date, setDate] = useState(today), [error, setError] = useState("");
  const [completed, setCompleted] = useState(false), [initialCompleted, setInitialCompleted] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [method, setMethod] = useState<SettlementMethod>("offset");
  const [statementMethod, setStatementMethod] = useState<SettlementMethod>("offset");
  const finance = financeOf(data), net = settlementNetting(data, month);
  const end = getPeriod("monthly", data.weekStartsOn, month + "-01").end;
  const statement = data.expenses.find((item) => item.date.startsWith(month) && finance.payments[item.id]?.statement);
  const records = data.expenses.filter((expense) => {
    const payment = finance.payments[expense.id];
    return payment?.paidBy === "other" && expense.date <= end && (expense.date < month + "-01" || payment.statement) && (expense.date.startsWith(month) || payableSummary(payment, expense.amount, end).outstanding > 0 || payment.repayments?.some((entry) => entry.date.startsWith(month)) || payment.settled && payment.settledDate.startsWith(month));
  }).sort((a, b) => b.date.localeCompare(a.date));
  const receiving = net.netReceivable > 0, difference = receiving ? net.netReceivable : net.netPayable;
  const finished = difference === 0 && records.every((expense) => finance.payments[expense.id].settled || payableSummary(finance.payments[expense.id], expense.amount).outstanding === 0);
  function edit(expense?: Expense) {
    if (expense && !finance.payments[expense.id]?.statement) { onEditExpense?.(expense); return; }
    setEditingId(expense?.id ?? null); setAmount(expense ? String(expense.amount) : ""); setDate(expense?.date ?? today); setError("");
    const done = expense ? finance.payments[expense.id].settled || payableSummary(finance.payments[expense.id], expense.amount).outstanding === 0 : false;
    setCompleted(done); setInitialCompleted(done); setStatementMethod(expense && finance.payments[expense.id].repayments?.length ? "cash" : "offset"); setOpen(true);
  }
  return <>
    <SectionCard title="정산" collapsible>
      <dl><MoneyRow label="받을 금액" amount={net.receivable} /><MoneyRow label="보낼 금액" amount={net.payable} /></dl>
      <div className="flex items-center justify-between gap-3 border-t border-black-010 pt-3"><span className="text-sm font-semibold">{difference ? receiving ? "받을 차액" : "보낼 차액" : "차액"}</span><MoneyAmount amount={difference} className="text-xl font-semibold" /></div>
      <div className="flex gap-2"><PillButton variant="outline" size="sm" className="flex-1" onClick={() => edit(statement)}><Plus size={16} />보낼 정산 {statement ? "수정" : "등록"}</PillButton><PillButton size="sm" className="flex-1" disabled={finished || month !== today.slice(0, 7)} onClick={() => { setMethod("offset"); setError(""); setCompleteOpen(true); }}>정산 완료</PillButton></div>
      {records.length > 0 && <div className="flex flex-col border-t border-black-010">{records.map((expense) => {
        const payment = finance.payments[expense.id], paid = payableSummary(payment, expense.amount, end);
        const done = paid.outstanding === 0 || payment.settled && payment.settledDate <= end && paid.outstanding <= (net.offsets[expense.id] ?? 0);
        return <div key={expense.id} className="flex min-w-0 items-center justify-between gap-2 border-b border-black-010 py-3 last:border-0">
          <div className="flex min-w-0 flex-col gap-1"><span className="text-xs text-black-030">{shortDate(expense.date)} · {done ? "정산 완료" : "미정산"}</span><span className="break-words text-sm font-semibold">{expense.memo || "보낼 정산"}</span><MoneyAmount amount={expense.amount} className="text-base font-semibold" />{paid.sentAmount > 0 && <span className="text-xs text-black-030">송금 {formatMoney(paid.sentAmount)}원</span>}</div>
          <div className="flex shrink-0"><IconButton label="보낼 정산 수정" onClick={() => edit(expense)}><SquarePen /></IconButton><RecordRemoveButton label="보낼 정산 삭제" onClick={() => onDelete(expense.id)} /></div>
        </div>;
      })}</div>}
      {!open && <FieldError>{error}</FieldError>}
    </SectionCard>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent aria-describedby={undefined}>
      <DialogHeader><DialogTitle>보낼 정산 {editingId ? "수정" : "등록"}</DialogTitle></DialogHeader>
      <form className="pocket-dialog-scroll flex flex-col gap-3" onSubmit={(event) => {
        event.preventDefault(); const parsed = parseAmount(amount);
        if (!validAmount(parsed) || !isDateKey(date) || date > today) { setError("날짜와 금액을 확인해주세요."); return; }
        if (onStatement(parsed, date, "상대 정산표", !editingId || completed !== initialCompleted ? completed : undefined, editingId ?? undefined, statementMethod)) setOpen(false);
        else setError("정산 금액과 상태를 확인해주세요.");
      }}>
        <FieldLabel htmlFor="settlement-total" required>정산 금액</FieldLabel><TextField id="settlement-total" required inputMode="numeric" placeholder="0" value={amount ? formatMoney(parseAmount(amount)) : ""} onChange={(event) => setAmount(event.target.value.replace(/\D/g, "").slice(0, 9))} />
        <FieldLabel htmlFor="settlement-total-date" required>날짜</FieldLabel><DateField id="settlement-total-date" required max={today} value={date} onValueChange={setDate} />
        <FieldLabel>정산 상태</FieldLabel><ChoiceButtons label="정산 상태" value={completed ? "completed" : "pending"} options={[{ value: "pending", label: "미정산" }, { value: "completed", label: "정산 완료" }]} onChange={(value) => setCompleted(value === "completed")} />
        {completed && !initialCompleted && <><FieldLabel>처리 방식</FieldLabel><ChoiceButtons label="정산 처리 방식" value={statementMethod} options={[{ value: "offset", label: "상쇄" }, { value: "cash", label: "송금" }]} onChange={setStatementMethod} /></>}
        <FieldError>{error}</FieldError><ActionButtonRow buttons={[
          ...(editingId ? [{ label: "보낼 정산 삭제", icon: <Trash2 size={20} />, variant: "outline" as const, onClick: () => { if (onDelete(editingId)) setOpen(false); } }] : []),
          { label: "저장", type: "submit" },
        ]} />
      </form>
    </DialogContent></Dialog>
    <Dialog open={completeOpen} onOpenChange={setCompleteOpen}><DialogContent aria-describedby={undefined}>
      <DialogHeader><DialogTitle>정산 완료</DialogTitle></DialogHeader>
      <div className="flex flex-col gap-4"><MoneyRow label={receiving ? "받을 차액" : "보낼 차액"} amount={difference} />
        <ChoiceButtons label="정산 처리 방식" value={method} options={[{ value: "offset", label: "상쇄" }, { value: "cash", label: receiving ? "입금" : "송금" }]} onChange={setMethod} />
        <FieldError>{error}</FieldError><PillButton onClick={() => { if (onComplete(month, method)) setCompleteOpen(false); else setError("정산 내역을 확인해주세요."); }}>{method === "offset" ? "상쇄 완료" : receiving ? "입금 완료" : "송금 완료"}</PillButton>
      </div>
    </DialogContent></Dialog>
  </>;
}
