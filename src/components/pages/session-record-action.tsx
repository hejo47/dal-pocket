"use client";

import { useState } from "react";
import { CalendarCheck2, WalletCards } from "lucide-react";
import { usePocket } from "@/components/providers/pocket-provider";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DateField, FieldError, FieldLabel } from "@/components/ui/form-field";
import { PillButton } from "@/components/ui/pill-button";
import { financeOf, recordSession, sessionRecordDate } from "@/lib/finance";
import type { FixedExpense } from "@/lib/finance";

export function SessionRecordAction({ item, kind, disabled = false }: { item: FixedExpense; kind: "paymentDates" | "sessionDates"; disabled?: boolean }) {
  const pocket = usePocket();
  const [open, setOpen] = useState(false), [date, setDate] = useState(""), [error, setError] = useState("");
  const payment = kind === "paymentDates";
  const label = payment ? "결제 기록" : "수강 기록";
  return <>
    <PillButton size="sm" variant={payment ? "filled" : "outline"} disabled={disabled} aria-label={`${item.memo} ${label}`} onClick={() => {
      const scheduled = sessionRecordDate(item, kind, pocket.today);
      setDate(!payment && scheduled > pocket.today ? pocket.today : scheduled); setError(""); setOpen(true);
    }}>{payment ? <WalletCards size={16} /> : <CalendarCheck2 size={16} />}{label}</PillButton>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent aria-describedby={undefined}>
      <DialogHeader><DialogTitle>{item.memo} · {label}</DialogTitle></DialogHeader>
      <form className="flex flex-col gap-4" onSubmit={(event) => {
        event.preventDefault();
        const finance = financeOf(pocket.data), current = finance.fixedExpenses?.find((entry) => entry.id === item.id);
        if (!current) { setError("삭제된 내역입니다."); return; }
        try {
          const next = recordSession(current, kind, date, pocket.today);
          pocket.saveFinance({ ...finance, fixedExpenses: finance.fixedExpenses?.map((entry) => entry.id === item.id ? next : entry) }); setOpen(false);
        } catch { setError(payment ? "결제 날짜를 확인해주세요." : "수강일은 오늘 또는 이전 날짜를 선택해주세요."); }
      }}>
        <FieldLabel htmlFor={`class-record-${item.id}-${kind}`} required>{payment ? "결제일" : "수강일"}</FieldLabel>
        <DateField id={`class-record-${item.id}-${kind}`} required value={date} min={item.date} max={payment ? undefined : pocket.today} onValueChange={setDate} />
        <FieldError>{error}</FieldError><PillButton type="submit">{payment ? `${item.sessionsPerPayment ?? 4}회분 결제 저장` : "수강 완료"}</PillButton>
      </form>
    </DialogContent></Dialog>
  </>;
}
