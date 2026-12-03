"use client";

import { useState } from "react";
import { ExpenseEditorForm } from "@/components/pages/expense-editor";
import type { ExpenseEditorController } from "@/components/pages/expense-editor";
import { usePocket } from "@/components/providers/pocket-provider";
import { PageSkeleton } from "@/components/ui/screen-title";
import type { ExpenseDraft } from "@/components/providers/pocket-provider";
import { PillButton } from "@/components/ui/pill-button";
import { paymentOwnAmount } from "@/lib/finance";
import { createDemoData, formatMoney } from "@/lib/pocket";

export function ExpensePreview() {
  const { today, ready } = usePocket();
  return ready ? <ExpensePreviewForm key={today} today={today} /> : <PageSkeleton />;
}

function ExpensePreviewForm({ today }: { today: string }) {
  const [editor, setEditor] = useState<ExpenseEditorController["editor"]>({ open: true, expenseId: null, draft: { amount: "", category: "식비", date: today, memo: "", payment: { gross: 0, split: 1, method: "card", settled: false, settledDate: today } } });
  const [result, setResult] = useState("");
  const controller: ExpenseEditorController = {
    editor, today, data: { ...createDemoData(today), isDemo: false, expenses: [] },
    updateDraft: (patch: Partial<ExpenseDraft>) => setEditor((current) => ({ ...current, draft: { ...current.draft, ...patch } })),
    closeEditor: () => setEditor((current) => ({ ...current, open: false })),
    restoreEditorFocus: () => {}, deleteExpense: () => {},
    saveExpense: (amount) => {
      setResult(`${formatMoney(amount)}원 · ${editor.draft.payment?.split === 1 ? "나눠 결제 없음" : `${editor.draft.payment?.split}명으로 나눔 · 내 부담 ${formatMoney(paymentOwnAmount({gross:amount,split:editor.draft.payment?.split??1,shares:editor.draft.payment?.shares}))}원`}`);
      setEditor((current) => ({ ...current, open: false }));
    },
  };
  return <div className="flex flex-col gap-4">
    <h1 className="text-xl font-semibold">로컬 화면 확인</h1>
    <p className="text-sm text-black-030">입력한 내용은 실제 기록에 저장되지 않아요.</p>
    <PillButton onClick={() => setEditor((current) => ({ ...current, open: true }))}>지출 추가 열기</PillButton>
    {result && <p role="status">저장 동작 확인: {result}</p>}
    <ExpenseEditorForm key={String(editor.open)} pocket={controller} />
  </div>;
}
