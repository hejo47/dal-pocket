"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Trash2 } from "lucide-react";

import { CalculatorAmountField } from "@/components/ui/calculator-amount-field";
import { ChoiceButtons } from "@/components/ui/choice-buttons";
import { Switch } from "@/components/ui/switch";
import { SettlementEditor } from "@/components/pages/settlement-editor";
import { settlementRecords, repaymentRecords, paymentOwnAmount, equalPaymentShares, validPaymentShares, settlementNetting, nonCashSettlementAmount, settlementSummary, payableSummary } from "@/lib/finance";
import { usePocket } from "@/components/providers/pocket-provider";
import { ActionButtonRow } from "@/components/ui/action-button-row";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DateField, FieldError, FieldHint, FieldLabel, SelectField, TextField } from "@/components/ui/form-field";

import { formatMoney, isDateKey, parseAmount, validAmount } from "@/lib/pocket";

export type ExpenseEditorController = Pick<ReturnType<typeof usePocket>, "editor" | "updateDraft" | "today" | "data" | "saveExpense" | "closeEditor" | "restoreEditorFocus" | "deleteExpense">;

export function ExpenseEditor() {
  const pocket = usePocket();
  return <ExpenseEditorForm key={`${pocket.editor.open}-${pocket.editor.expenseId}`} pocket={pocket} />;
}

export function ExpenseEditorForm({ pocket }: { pocket: ExpenseEditorController }) {
  const { editor, updateDraft } = pocket;
  const [error, setError] = useState("");
  const payment = { split: 1, method: "card" as "cash" | "card", settled: false, settledDate: pocket.today, note: "", groceries: false, ...editor.draft.payment, gross: parseAmount(editor.draft.amount) };
  const updatePayment = (patch: Partial<typeof payment>) => updateDraft({ payment: { ...payment, ...patch } });
  const editing = editor.expenseId !== null;
  const [splitEnabled, setSplitEnabled] = useState(payment.split > 1 || payment.paidBy === "other");
  const hasSettlements = settlementRecords(payment).length > 0 || repaymentRecords(payment).length > 0 || (payment.cashReceipts?.length ?? 0) > 0 || (payment.nonCashSettlements?.length ?? 0) > 0;
  const offsetAmount = editor.expenseId ? settlementNetting(pocket.data, pocket.today.slice(0, 7)).offsets[editor.expenseId] ?? 0 : 0;
  function toggleSplit(enabled: boolean) {
    if (!enabled && hasSettlements) return;
    setSplitEnabled(enabled);
    updateDraft({ splitInput: enabled ? "" : undefined, shareInputs: undefined, payment: { ...payment, shares: undefined, split: 1, paidBy: "self", settled: false, settlements: [], repayments: [] } });
    setError("");
  }
  const splitInput = editor.draft.splitInput ?? (!editing && payment.split === 1 ? "" : String(payment.split));
  const splitValid = editor.draft.splitInput === undefined && payment.split === 1 || Number.isInteger(Number(splitInput)) && Number(splitInput) >= 1 && Number(splitInput) <= 100 && splitInput.trim() !== "";
  function submit(event: FormEvent) {
    event.preventDefault();
    const amount = parseAmount(editor.draft.amount);
    if (!validAmount(amount)) { setError("지출 금액을 1원부터 1억 원까지 입력해주세요."); return; }
    if (!isDateKey(editor.draft.date) || editor.draft.date > pocket.today) { setError("오늘 또는 이전 날짜를 선택해주세요."); return; }
    if (splitEnabled && !splitValid) { setError("나눌 인원을 1명부터 100명까지 입력해주세요."); return; }
    if (payment.shares && !validPaymentShares(payment)) { setError("각자 부담액의 합계를 전체 결제 금액과 맞춰주세요."); return; }
    if (settlementRecords(payment).reduce((sum,receipt)=>sum+receipt.count,0) > payment.split - 1) { setError("이미 정산받은 인원보다 나눌 인원이 작습니다. 정산 기록을 먼저 수정해주세요."); return; }
    if (repaymentRecords(payment).reduce((sum, sent) => sum + sent.amount, 0) > paymentOwnAmount(payment)) { setError("이미 보낸 정산금보다 내 부담액이 작습니다. 송금 상태를 먼저 수정해주세요."); return; }
    const settledAmount = nonCashSettlementAmount(payment) + (payment.paidBy === "other" ? payableSummary(payment).sentAmount : settlementSummary(payment).receivedAmount);
    if (settledAmount > (payment.paidBy === "other" ? paymentOwnAmount(payment) : payment.gross - paymentOwnAmount(payment))) { setError("금액이 이미 정산한 금액보다 작습니다."); return; }
    setError("");
    pocket.saveExpense(amount);
  }
  return <Dialog open={editor.open} onOpenChange={(open) => { if (!open) pocket.closeEditor(); }}>
    <DialogContent onCloseAutoFocus={(event) => { event.preventDefault(); pocket.restoreEditorFocus(); }} onOpenAutoFocus={(event) => {
      event.preventDefault();
      document.querySelector<HTMLButtonElement>("[data-dialog-close]")?.focus({ preventScroll: true });
    }}>
      <DialogHeader><DialogTitle>{editing ? "지출 수정" : "지출 추가"}</DialogTitle><DialogDescription>금액과 카테고리를 입력해주세요.</DialogDescription></DialogHeader>
      <form id="expense-form" onSubmit={submit} className="flex min-h-0 flex-col gap-5">
        <div className="pocket-dialog-scroll flex flex-col gap-5">
          <div className="flex flex-col gap-2"><FieldLabel htmlFor="expense-amount" required>{splitEnabled ? "전체 결제 금액" : "지출 금액"}</FieldLabel><CalculatorAmountField id="expense-amount" label={splitEnabled ? "전체 결제 금액" : "지출 금액"} size="large" placeholder="0" value={editor.draft.amount} onChange={(amount) => { updateDraft({ amount }); setError(""); }} /></div>

          <div className="flex flex-col gap-3">
            {payment.paidBy !== "other" && <div className="flex flex-col gap-2"><p className="text-sm font-medium">결제 방법</p><ChoiceButtons label="결제 방법" value={payment.method} options={[{value:"card",label:"신용카드"},{value:"cash",label:"현금·체크카드"}]} onChange={(method) => updatePayment({method})} /></div>}
          <section className="flex flex-col gap-3 rounded-[var(--radius-ui)] border border-black-010 p-3" aria-labelledby="expense-split-label">
            <div className="flex items-center justify-between gap-4"><div className="flex min-w-0 flex-col gap-1"><div className="flex items-center gap-2"><FieldLabel htmlFor="expense-split-enabled"><span id="expense-split-label">정산 받기</span></FieldLabel><span className="rounded bg-black-002 px-1.5 py-0.5 text-xs text-black-030">선택</span></div></div><Switch id="expense-split-enabled" aria-labelledby="expense-split-label" checked={splitEnabled} disabled={hasSettlements} onCheckedChange={toggleSplit} /></div>
            {hasSettlements && <FieldHint>정산 기록이 있는 지출은 정산 받기를 유지해요.</FieldHint>}
            {splitEnabled && <div className="flex flex-col gap-2 border-t border-black-010 pt-3">
              <FieldLabel htmlFor="expense-split">나눌 인원 (본인 포함)</FieldLabel>
              <TextField id="expense-split" disabled={Boolean(payment.shares && hasSettlements)} type="text" inputMode="numeric" required maxLength={3} placeholder="본인 포함 인원수" value={splitInput} onChange={(event) => { const value=event.target.value.replace(/\D/g, ""); const count=Number(value); const nextSplit=count >= 1 && count <= 100 ? count : payment.split; updateDraft({ splitInput:value, shareInputs:undefined, payment:{...payment, shares:payment.shares && nextSplit > 1 ? equalPaymentShares(payment.gross,nextSplit) : undefined, settlements:settlementRecords(payment), split:nextSplit} }); setError(""); }} />
              {splitValid && payment.split > 1 && <ChoiceButtons label="나누는 방식" value={payment.shares ? "custom" : "equal"} options={[{value:"equal",label:"균등하게"},{value:"custom",label:"금액 직접 입력"}]} disabled={hasSettlements} onChange={(mode) => { updateDraft({shareInputs:undefined,payment:{...payment,shares:mode === "custom" ? equalPaymentShares(payment.gross,payment.split) : undefined,settlements:[]}}); setError(""); }} />}
              {payment.shares ? <div className="flex flex-col gap-3 rounded-[var(--radius-ui)] bg-black-002 p-3">
                {payment.shares.map((amount, index) => <div className="flex flex-col gap-1.5" key={index}>
                  <FieldLabel htmlFor={`expense-share-${index}`}>{index === 0 ? "내 부담액" : `상대 ${index} 부담액`}</FieldLabel>
                  <CalculatorAmountField id={`expense-share-${index}`} label={index === 0 ? "내 부담액" : `상대 ${index} 부담액`} value={editor.draft.shareInputs?.[index] ?? String(amount)} disabled={settlementRecords(payment).some((receipt) => receipt.person === index)} onChange={(value) => {
                    const inputs=payment.shares!.map((amount,index)=>editor.draft.shareInputs?.[index] ?? String(amount)); inputs[index]=value;
                    updateDraft({shareInputs:inputs,payment:{...payment,shares:inputs.map((value)=>Number(value))}});setError("");
                  }} />
                </div>)}
                <p className={`font-numbers text-xs ${validPaymentShares(payment) ? "text-black-030" : "text-red-2"}`}>합계 {formatMoney(payment.shares.reduce((sum,amount)=>sum+amount,0))}원 / 전체 {formatMoney(payment.gross)}원</p>
              </div> : splitInput.trim() !== "" && splitValid ? <FieldHint>총 {formatMoney(payment.gross)}원 ÷ {payment.split}명 = 내 부담 {formatMoney(paymentOwnAmount(payment))}원</FieldHint> : <FieldHint>본인을 포함한 인원수를 입력하면 내 부담액을 계산해요.</FieldHint>}
              <FieldLabel htmlFor="expense-payer">누가 결제했나요?</FieldLabel>
              <SelectField id="expense-payer" disabled={hasSettlements} value={payment.paidBy ?? "self"} options={[{ value: "self", label: "내가 결제 · 받을 정산" }, { value: "other", label: "다른 사람이 결제 · 보낼 정산" }]} onChange={(event) => updatePayment({ paidBy: event.target.value as "self" | "other" })} />
              {(payment.split > 1 || payment.paidBy === "other") && validPaymentShares(payment) && <SettlementEditor payment={payment} onChange={updatePayment} today={pocket.today} offsetAmount={offsetAmount} />}
            </div>}
          </section>
          </div>
          <div className="flex flex-col gap-2"><FieldLabel htmlFor="expense-category" required>카테고리</FieldLabel><SelectField id="expense-category" value={editor.draft.category} options={pocket.data.categories.map((category) => ({ value: category, label: category }))} onChange={(event) => updateDraft({ category: event.target.value, payment: { ...payment, groceries: event.target.value === "식비" && Boolean(payment.groceries) } })} /></div>
          {editor.draft.category === "식비" && <div className="flex items-center justify-between gap-4 rounded-[var(--radius-ui)] border border-black-010 p-3">
            <div className="flex min-w-0 flex-col gap-1"><p id="expense-groceries-label" className="text-sm font-medium">자취 식료품 구매</p><p id="expense-groceries-hint" className="text-xs leading-150 text-black-030">주 식비에 반영해요.</p></div>
            <div className="flex shrink-0 items-center gap-2"><Switch aria-labelledby="expense-groceries-label" aria-describedby="expense-groceries-hint" checked={payment.groceries ?? false} onCheckedChange={(checked) => updatePayment({ groceries: checked })} /></div>
          </div>}

          <div className="flex flex-col gap-2"><FieldLabel htmlFor="expense-date" required>날짜</FieldLabel><DateField id="expense-date" required max={pocket.today} value={editor.draft.date} onValueChange={(value) => { updateDraft({ date: value }); setError(""); }} /></div>
          <div className="flex flex-col gap-2"><FieldLabel htmlFor="expense-memo">소비 내용 <span className="text-xs">선택</span></FieldLabel><TextField id="expense-memo" maxLength={80} placeholder="예: 친구와 점심" value={editor.draft.memo} onChange={(event) => updateDraft({ memo: event.target.value })} /></div>


          <div className="flex flex-col gap-2"><FieldLabel htmlFor="expense-note">추가 메모</FieldLabel><TextField id="expense-note" maxLength={200} placeholder="약속, 정산 관련 내용 등" value={payment.note} onChange={(event)=>updatePayment({note:event.target.value})} /></div>
          {pocket.data.isDemo && !editing && <FieldHint>첫 지출을 저장하면 예시 내역 대신 내 기록을 시작합니다.</FieldHint>}
          <FieldError>{error}</FieldError>
        </div>
        <DialogFooter><ActionButtonRow buttons={[
          ...(editing ? [{ label: "지출 삭제", icon: <Trash2 size={20} />, variant: "outline" as const, onClick: pocket.deleteExpense }] : []),
          { label: "저장", type: "submit" },
        ]} /></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
