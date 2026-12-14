"use client";

import { FixedSavingPayment } from "@/components/pages/fixed-saving-payment";
import { FixedExpenseEditor } from "@/components/pages/fixed-expense-editor";
import { SessionRecordAction } from "@/components/pages/session-record-action";
import { useState } from "react";
import { SectionCard } from "@/components/ui/section-card";
import { IconButton } from "@/components/ui/icon-button";
import { Pencil, Trash2 } from "lucide-react";
import { IconContainer } from "@/components/ui/icon-container";
import { usePocket } from "@/components/providers/pocket-provider";
import { DateField, FieldLabel, FieldHint, FieldError } from "@/components/ui/form-field";
import { PillButton } from "@/components/ui/pill-button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { financeOf, fixedDueDate, changeSessionRecordDate, fixedCharges, sessionSchedule, sessionForecast } from "@/lib/finance";
import type { FixedExpense } from "@/lib/finance";
import { formatMoney, shortDate, getPeriod, isDateKey } from "@/lib/pocket";

function SessionRecords({ item, month }: { item: FixedExpense; month: string }) {
  const pocket = usePocket();
  const finance = financeOf(pocket.data);
  const [editingRecord, setEditingRecord] = useState<{ kind: "paymentDates" | "sessionDates"; index: number; originalDate: string } | null>(null);
  const [recordDate, setRecordDate] = useState("");
  const [recordError, setRecordError] = useState("");
  const attended = item.sessionDates ?? [];
  const paid = item.paymentDates ?? [];
  const currentPayment = paid.map((date, index) => ({ date, index })).filter((entry) => entry.date <= pocket.today).sort((a, b) => b.date.localeCompare(a.date))[0];
  const nextPayment = [...paid].filter((date) => date > pocket.today).sort()[0];
  const schedule = sessionSchedule(item, pocket.today);
  const expected = sessionForecast(item, month + "-01", getPeriod("monthly", 1, month + "-01").end, pocket.today);
  const editingFirst = editingRecord?.kind === "paymentDates" && editingRecord.index === 0 && editingRecord.originalDate === item.date;
  function editRecord(kind: "paymentDates" | "sessionDates", index: number) {
    const originalDate = item[kind]?.[index];
    if (!originalDate) return;
    setEditingRecord({ kind, index, originalDate });
    setRecordDate(originalDate);
    setRecordError("");
  }
  function update(patch: Partial<FixedExpense>) {
    pocket.saveFinance({ ...finance, fixedExpenses: (finance.fixedExpenses ?? []).map((entry) => entry.id === item.id ? { ...entry, ...patch } : entry) });
  }
  return <div className="flex min-w-0 flex-col gap-3 rounded-[var(--radius-ui)] bg-black-002 p-3">
    <div className="flex items-center justify-between gap-2"><p className="text-xs leading-160">이번 회차 결제일 · {currentPayment ? shortDate(currentPayment.date) : "결제 전"}</p>{currentPayment && <IconButton label="이번 회차 결제일 수정" onClick={() => editRecord("paymentDates", currentPayment.index)}><Pencil /></IconButton>}</div>
    {nextPayment && <p className="text-xs text-black-030">다음 회차 결제일 · {shortDate(nextPayment)}</p>}
    <div className="flex flex-wrap gap-2"><SessionRecordAction item={item} kind="sessionDates" /><SessionRecordAction item={item} kind="paymentDates" />{attended.length > 0 && <PillButton variant="outline" size="sm" onClick={() => update({ sessionDates: attended.slice(0, -1) })}>최근 수강 취소</PillButton>}</div>
    {paid.length > 1 && (paid.length - 1) * (item.sessionsPerPayment ?? 4) >= attended.length && <PillButton variant="outline" size="sm" className="self-start" onClick={() => update({ paymentDates: paid.slice(0, -1) })}>최근 결제 기록 취소</PillButton>}
    <details><summary className="cursor-pointer py-2 text-xs">수강·결제 기록 보기·수정</summary>{(["paymentDates", "sessionDates"] as const).map((kind) => <div key={kind} className="flex flex-col gap-1"><p className="mt-2 text-xs font-semibold">{kind === "paymentDates" ? "결제 기록" : "수강 기록"}</p>{(item[kind] ?? []).map((record, index) => <div key={index} className="flex items-center justify-between gap-2 border-t border-black-010 py-1"><span className="text-xs">{shortDate(record)} · {index + 1}{kind === "paymentDates" ? "번째 결제" : "회 수강"}</span><IconButton label={`${kind === "paymentDates" ? "결제" : "수강"} ${index + 1}번째 날짜 수정`} onClick={() => editRecord(kind, index)}><Pencil /></IconButton></div>)}{!item[kind]?.length && <FieldHint>기록 없음</FieldHint>}</div>)}</details>
    {schedule.interval && schedule.next ? <div className="flex flex-col gap-1 text-xs leading-160"><p>{schedule.interval}일 간격 · 다음 수강 {shortDate(schedule.next)}</p><p>{expected.length ? `${Number(month.slice(5))}월 예상 재결제 ${expected.map(shortDate).join(", ")} · ${formatMoney(expected.length * item.amount)}원` : `${Number(month.slice(5))}월 예상 추가 결제 없음`}</p></div> : <FieldHint>수정 버튼에서 수강 간격과 다음 수강 예정일을 설정하면 예상 결제액을 계산해요.</FieldHint>}
    <Dialog open={editingRecord !== null} onOpenChange={(open) => { if (!open) setEditingRecord(null); }}><DialogContent><DialogHeader><DialogTitle>{editingRecord?.kind === "paymentDates" ? "회차 결제일 수정" : "수강 날짜 수정"}</DialogTitle><DialogDescription>{item.memo}</DialogDescription></DialogHeader>
      <form className="pocket-dialog-scroll flex flex-col gap-3" onSubmit={(event) => {
        event.preventDefault();
        if (!editingRecord || !isDateKey(recordDate)) return;
        if (item[editingRecord.kind]?.[editingRecord.index] !== editingRecord.originalDate) { setRecordError("기록이 변경됐습니다. 닫고 다시 선택해주세요."); return; }
        if (editingRecord.kind === "sessionDates" && recordDate > pocket.today) { setRecordError("수강일은 오늘 또는 이전 날짜로 선택해주세요."); return; }
        try {
          const next = changeSessionRecordDate(item, editingRecord.kind, editingRecord.index, recordDate);
          pocket.saveFinance({ ...finance, fixedExpenses: (finance.fixedExpenses ?? []).map((entry) => entry.id === item.id ? next : entry) });
          setEditingRecord(null);
        } catch { setRecordError(editingFirst ? "이미 등록된 수강·다른 결제보다 뒤로 첫 결제일을 옮길 수 없어요." : "첫 결제일 또는 이후 날짜를 선택해주세요."); }
      }}><FieldLabel htmlFor={`session-record-${item.id}`} required>날짜</FieldLabel><DateField id={`session-record-${item.id}`} required value={recordDate} min={editingFirst ? undefined : item.date} max={editingRecord?.kind === "sessionDates" ? pocket.today : undefined} onValueChange={(value) => { setRecordDate(value); setRecordError(""); }} /><FieldError>{recordError}</FieldError><PillButton type="submit">날짜 수정 저장</PillButton></form>
    </DialogContent></Dialog>
  </div>;
}

export function FixedExpenses({ month, kind }: { month: string; kind?: "utilities" }) {
  const pocket = usePocket();
  const finance = financeOf(pocket.data);
  const allItems = finance.fixedExpenses ?? [];
  const utilities = kind === "utilities";
  const title = utilities ? "공과금" : "고정 내역";
  const items = allItems.filter((item) => utilities ? item.kind === "utilities" && item.date.slice(0, 7) === month : item.kind !== "utilities");
  const monthEnd = getPeriod("monthly", 1, month + "-01").end;
  const monthlyTotal = items.reduce((sum, item) => sum + fixedCharges(item, month + "-01", monthEnd).length * item.amount, 0);
  const [expanded, setExpanded] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = items.find((item) => item.id === editingId);

  return <><SectionCard title={title} summary={utilities ? { label: "이달 공과금", amount: monthlyTotal } : undefined} expanded={expanded} onToggle={() => setExpanded(!expanded)}>
    {items.length ? items.map((item) => { return <div key={item.id} className="flex min-w-0 flex-col gap-3 border-t border-black-010 py-3"><div className="flex items-center justify-between gap-3"><div className="flex min-w-0 flex-col gap-1"><p className="break-words text-sm">{item.memo}</p><p className="font-numbers text-sm">{utilities ? shortDate(item.date) : item.kind === "savings" ? "매월 저축" : item.cadence === "sessions" ? (item.sessionsPerPayment ?? 4) + "회분" : "매월"} <strong className="text-base font-semibold">{formatMoney(item.amount)}원</strong></p>{!utilities && item.cadence !== "sessions" && <p className="text-xs leading-160 text-black-030">{item.date}부터 {item.endMonth ? item.endMonth + "까지" : "반복"} · 생활 예산 제외</p>}{!utilities && item.kind !== "savings" && item.cadence !== "sessions" && <p className="text-xs text-black-030">{fixedDueDate(item, month) ? month + " 카드 사용·현금 결제일: " + fixedDueDate(item, month) : month + "에는 적용되지 않음"}</p>}</div><div className="flex shrink-0 gap-1">
      <PillButton type="button" variant="ghost" size="icon" aria-label={item.memo + " 수정"} title="수정" aria-haspopup="dialog" onClick={() => setEditingId(item.id)}><IconContainer><Pencil /></IconContainer></PillButton>
      <PillButton type="button" variant="ghost" size="icon" aria-label={item.memo + " 삭제"} title="삭제" onClick={() => {
        if (!window.confirm(item.memo + (utilities ? " 공과금을 삭제할까요?" : " 고정 내역을 삭제할까요?"))) return;
        pocket.saveFinance({ ...finance, fixedExpenses: allItems.filter((entry) => entry.id !== item.id), savings: (finance.savings ?? []).map((saving) => saving.fixedExpenseId === item.id ? { ...saving, fixedExpenseId: undefined } : saving) });
        if (editingId === item.id) setEditingId(null);
      }}><IconContainer><Trash2 /></IconContainer></PillButton>
    </div></div>
      {item.kind !== "savings" && <p className="text-xs text-black-030">{item.method === "card" ? "신용카드" : "현금·체크카드"}</p>}
      {item.kind === "savings" && <FixedSavingPayment key={`${item.id}-${month}`} item={item} month={month} />}
      {item.cadence === "sessions" && <SessionRecords item={item} month={month} />}
    </div>; }) : <FieldHint>{utilities ? "이번 달 등록된 공과금이 없습니다." : "등록된 고정 내역이 없습니다."}</FieldHint>}
  </SectionCard>{editing && <FixedExpenseEditor key={editing.id} item={editing} kind={kind} month={month} onClose={() => setEditingId(null)} />}</>;
}
