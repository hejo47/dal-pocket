"use client";

import { useState } from "react";
import { usePocket } from "@/components/providers/pocket-provider";
import { DebtRepaymentsForm } from "@/components/pages/debt-repayments";
import { SettlementSummaryForm } from "@/components/pages/settlement-carryover";
import { FinanceSummaryCard } from "@/components/ui/finance-summary-card";
import { MoneyRow } from "@/components/ui/money-row";
import { PageSkeleton } from "@/components/ui/screen-title";
import { cashFlow, emptyFinance, saveSettlementStatement, completeNetSettlement, removeSettlementPayable } from "@/lib/finance";
import { createDemoData, offsetDate } from "@/lib/pocket";
import type { PocketData } from "@/lib/pocket";

export function FinancePreview() {
  const { today, ready } = usePocket();
  return ready ? <PreviewForm today={today} /> : <PageSkeleton />;
}

function PreviewForm({ today }: { today: string }) {
  const [data, setData] = useState<PocketData>(() => ({ ...createDemoData(today), isDemo: false,
    expenses: [{ id: "preview-mine", date: offsetDate(today, -20), amount: 50000, category: "기타", memo: "내가 결제한 식사" }],
    finance: { ...emptyFinance(), openingDate: offsetDate(today, -30), openingBalance: 600000, payments: {
      "preview-mine": { gross: 100000, split: 2, method: "card", settled: false, settledDate: today },
    } },
  }));
  const flow = cashFlow(data, today.slice(0, 7), today);
  return <div className="flex flex-col gap-5">
    <h1 className="text-xl font-semibold">정산 로컬 확인</h1><p className="text-sm text-black-030">실제 계정에 저장되지 않는 확인용 화면입니다.</p>
    <SettlementSummaryForm month={today.slice(0, 7)} today={today} data={data} onStatement={(amount, date, memo, completed, expenseId, method) => {
      setData(saveSettlementStatement(data, { id: expenseId ?? data.expenses.find((item) => item.date.slice(0, 7) === date.slice(0, 7) && data.finance!.payments[item.id]?.statement)?.id ?? crypto.randomUUID(), amount, date, memo }, completed, method)); return true;
    }} onComplete={(month, method, direction) => {
      try { setData(completeNetSettlement(data, month, today, method, direction)); return true; } catch { return false; }
    }} onDelete={(id) => {
      try { setData(removeSettlementPayable(data, id)); return true; } catch { return false; }
    }} />
    <DebtRepaymentsForm month={today.slice(0, 7)} today={today} finance={data.finance!} onSave={(finance) => setData((current) => ({ ...current, finance }))} />
    <FinanceSummaryCard title="월말 예상 현금 잔액" amount={flow.balance} tone="balance"><dl><MoneyRow label="현금 받은 정산" amount={flow.receivedMonth} /><MoneyRow label="보낸 정산" amount={flow.repaidMonth} /><MoneyRow label="빌린 돈 상환" amount={flow.debtRepaymentMonth} /></dl></FinanceSummaryCard>
  </div>;
}
