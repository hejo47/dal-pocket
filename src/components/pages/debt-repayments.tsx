"use client";

import { useState } from "react";
import { Plus, SquarePen } from "lucide-react";
import { usePocket } from "@/components/providers/pocket-provider";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { DateField, FieldError, FieldLabel, TextField } from "@/components/ui/form-field";
import { IconButton } from "@/components/ui/icon-button";
import { PillButton } from "@/components/ui/pill-button";
import { RecordRemoveButton } from "@/components/ui/record-remove-button";
import { SectionCard } from "@/components/ui/section-card";
import { financeOf } from "@/lib/finance";
import type { Finance, MoneyEntry } from "@/lib/finance";
import { formatMoney, isDateKey, parseAmount, shortDate, validAmount } from "@/lib/pocket";

export function DebtRepayments({ month }: { month: string }) {
  const pocket = usePocket();
  return <DebtRepaymentsForm month={month} today={pocket.today} finance={financeOf(pocket.data)} onSave={pocket.saveFinance} showAdd={false} />;
}

export function DebtRepaymentsForm({ month, today, finance, onSave, showAdd = true }: { month: string; today: string; finance: Finance; onSave: (finance: Finance) => void; showAdd?: boolean }) {
  const [editor, setEditor] = useState<{ item?: MoneyEntry } | null>(null);
  const entries = (finance.debtRepayments ?? []).filter((item) => item.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date));
  return <>
    <SectionCard title="빌린 돈 상환" collapsible summary={{ label: "이달 상환", amount: entries.reduce((sum, item) => sum + item.amount, 0) }} action={showAdd ? <IconButton label="상환 등록" onClick={() => setEditor({})}><Plus /></IconButton> : undefined}>
      {entries.map((item) => <div key={item.id} className="flex items-center justify-between gap-2 border-t border-black-010 py-3">
        <div className="flex min-w-0 flex-col gap-1"><span className="text-xs text-black-030">{shortDate(item.date)}</span><span className="break-words text-sm">{item.memo || "빌린 돈 상환"}</span><span className="font-numbers text-base font-semibold">{formatMoney(item.amount)}원</span></div>
        <div className="flex shrink-0"><IconButton label={`${item.memo || "상환"} 수정`} onClick={() => setEditor({ item })}><SquarePen /></IconButton><RecordRemoveButton label={`${item.memo || "상환"} 삭제`} onClick={() => onSave({ ...finance, debtRepayments: finance.debtRepayments?.filter((entry) => entry.id !== item.id) })} /></div>
      </div>)}
      {!entries.length && <p className="text-xs text-black-030">등록한 상환 내역이 없습니다.</p>}
    </SectionCard>
    {editor && <DebtRepaymentEditor key={editor.item?.id ?? "new"} item={editor.item} month={month} today={today} finance={finance} onSave={onSave} onClose={() => setEditor(null)} />}
  </>;
}

export function DebtRepaymentEditor({ month, today, finance, onSave, item, onClose }: { month: string; today: string; finance: Finance; onSave: (finance: Finance) => void; item?: MoneyEntry; onClose: () => void }) {
  const id = item?.id ?? null;
  const [date, setDate] = useState(item?.date ?? (today.startsWith(month) ? today : month + "-01"));
  const [amount, setAmount] = useState(item ? String(item.amount) : ""), [memo, setMemo] = useState(item?.memo ?? ""), [error, setError] = useState("");
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}><DialogContent><DialogHeader><DialogTitle>{id ? "상환 수정" : "상환 등록"}</DialogTitle><DialogDescription>빌린 돈을 갚은 내역</DialogDescription></DialogHeader>
      <form className="pocket-dialog-scroll flex flex-col gap-3" onSubmit={(event) => {
        event.preventDefault(); const parsed = parseAmount(amount);
        if (!validAmount(parsed) || !isDateKey(date) || date > today) { setError("상환 날짜와 금액을 확인해주세요."); return; }
        const entry = { id: id ?? crypto.randomUUID(), date, amount: parsed, memo: memo.trim() };
        onSave({ ...finance, debtRepayments: id ? (finance.debtRepayments ?? []).map((item) => item.id === id ? entry : item) : [...finance.debtRepayments ?? [], entry] }); onClose();
      }}>
        <FieldLabel htmlFor="debt-date" required>상환 날짜</FieldLabel><DateField id="debt-date" required value={date} max={today} onValueChange={setDate} />
        <FieldLabel htmlFor="debt-amount" required>상환 금액</FieldLabel><TextField id="debt-amount" required inputMode="numeric" value={amount ? formatMoney(parseAmount(amount)) : ""} onChange={(event) => setAmount(event.target.value.replace(/\D/g, "").slice(0, 9))} />
        <FieldLabel htmlFor="debt-memo">메모</FieldLabel><TextField id="debt-memo" maxLength={80} value={memo} onChange={(event) => setMemo(event.target.value)} />
        <FieldError>{error}</FieldError><PillButton type="submit">저장</PillButton>
      </form>
    </DialogContent></Dialog>;
}
