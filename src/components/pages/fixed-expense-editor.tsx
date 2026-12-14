"use client";

import { useState } from "react";
import { usePocket } from "@/components/providers/pocket-provider";
import { DateField, FieldLabel, FieldHint, FieldError, SelectField, TextField } from "@/components/ui/form-field";
import { PillButton } from "@/components/ui/pill-button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { financeOf, changeSessionStart, validSavingsLinks, sessionSchedule } from "@/lib/finance";
import type { FixedExpense } from "@/lib/finance";
import { parseAmount, validAmount, getPeriod, isDateKey } from "@/lib/pocket";

export function FixedExpenseEditor({ month, kind, item: editing, onClose }: { month: string; kind?: "utilities"; item?: FixedExpense; onClose: () => void }) {
  const pocket = usePocket(), finance = financeOf(pocket.data), allItems = finance.fixedExpenses ?? [];
  const utilities = kind === "utilities", title = utilities ? "공과금" : "고정 내역";
  const monthEnd = getPeriod("monthly", 1, month + "-01").end;
  const initialDate = editing?.date ?? (pocket.today.startsWith(month) ? pocket.today : month + "-01");
  const schedule = editing ? sessionSchedule(editing, pocket.today) : null;
  const [error, setError] = useState("");
  const [memo, setMemo] = useState(editing?.memo ?? ""), [amount, setAmount] = useState(editing ? String(editing.amount) : "");
  const [date, setDate] = useState(initialDate), [endMonth, setEndMonth] = useState(editing?.endMonth ?? "");
  const [method, setMethod] = useState<"cash" | "card">(editing?.method ?? "cash");
  const [cadence, setCadence] = useState<"monthly" | "sessions">(editing?.cadence ?? "monthly");
  const [sessions, setSessions] = useState(String(editing?.sessionsPerPayment ?? 4));
  const [saving, setSaving] = useState(editing?.kind === "savings");
  const [interval, setIntervalDays] = useState(String(schedule?.interval ?? 7));
  const [nextSession, setNextSession] = useState(editing?.nextSessionDate ?? schedule?.next ?? initialDate);
  const methodOptions = [{ value: "cash", label: "현금·체크카드 (즉시 출금)" }, { value: "card", label: "신용카드 (카드 결제일 출금)" }];
  const form = <form className="pocket-dialog-scroll flex min-w-0 flex-col gap-3" onSubmit={(event) => {
      event.preventDefault();
      const parsed = parseAmount(amount);
      if (!validAmount(parsed) || cadence === "monthly" && endMonth && endMonth < date.slice(0, 7)) return;
      const item: FixedExpense = { id: editing?.id ?? crypto.randomUUID(), date, amount: parsed, memo, method, cadence, includeInBudget: editing?.includeInBudget ?? false };
      if (utilities) { item.kind = "utilities"; item.cadence = "monthly"; item.endMonth = date.slice(0, 7); item.includeInBudget = false; }
      else if (cadence === "monthly") { item.endMonth = endMonth || undefined; if (saving) { item.kind = "savings"; item.method = "cash"; item.includeInBudget = false; } }
      else {
        try {
          const history = editing ? changeSessionStart(editing, date) : { sessionDates: [], paymentDates: [date] };
          if (!Number.isInteger(Number(interval)) || Number(interval) < 1 || Number(interval) > 366 || !isDateKey(nextSession) || nextSession < date) { setError("수강 간격은 1~366일, 다음 수강일은 첫 결제일 이후로 설정해주세요."); return; }
          item.sessionIntervalDays = Number(interval);
          item.nextSessionDate = nextSession;
          item.sessionsPerPayment = Number(sessions);
          item.sessionDates = history.sessionDates ?? [];
          item.paymentDates = history.paymentDates ?? [date];
        } catch {
          setError("첫 결제일은 이미 등록한 수강·결제 날짜보다 뒤로 옮길 수 없어요.");
          return;
        }
      }
      const next = { ...finance, fixedExpenses: editing ? allItems.map((entry) => entry.id === editing.id ? item : entry) : [...allItems, item] };
      if (!validSavingsLinks(next)) { setError("납입 기록이 있습니다. 납입 기록이 적용 범위에서 벗어나지 않도록 종류·결제 수단·기간을 확인해주세요."); return; }
      pocket.saveFinance(next);
      onClose();
    }}>
      <FieldLabel htmlFor={`${kind ?? "fixed"}-name`} required>{utilities ? "공과금 이름" : "내역 이름"}</FieldLabel><TextField id={`${kind ?? "fixed"}-name`} required maxLength={80} value={memo} placeholder={utilities ? "전기, 가스, 수도, 관리비 등" : "월세, 구독료, 학원비 등"} onChange={(event) => setMemo(event.target.value)} />
      {!utilities && <><FieldLabel htmlFor="fixed-type">내역 종류</FieldLabel><SelectField id="fixed-type" disabled={cadence === "sessions"} value={saving ? "savings" : "expense"} options={[{ value: "expense", label: "고정 지출" }, { value: "savings", label: "고정 저축" }]} onChange={(event) => { const isSaving = event.target.value === "savings"; setSaving(isSaving); if (isSaving) { setCadence("monthly"); setMethod("cash"); } }} /></>}
      {!utilities && !saving && <><FieldLabel htmlFor={`${kind ?? "fixed"}-cadence`}>결제 기준</FieldLabel><SelectField id={`${kind ?? "fixed"}-cadence`} disabled={Boolean(editing)} value={cadence} options={[{ value: "monthly", label: "매달 같은 날짜" }, { value: "sessions", label: "수강 횟수 단위로 선불 결제" }]} onChange={(event) => setCadence(event.target.value as typeof cadence)} /></>}
      {cadence === "sessions" && <><FieldLabel htmlFor={`${kind ?? "fixed"}-sessions`}>한 번 결제로 이용할 횟수</FieldLabel><TextField id={`${kind ?? "fixed"}-sessions`} disabled={Boolean(editing)} type="number" min={1} max={100} required value={sessions} onChange={(event) => setSessions(event.target.value)} /></>}
      {cadence === "sessions" && <><FieldLabel htmlFor="fixed-session-interval" required>수강 간격 · 일</FieldLabel><TextField id="fixed-session-interval" type="number" required min={1} max={366} value={interval} onChange={(event) => setIntervalDays(event.target.value)} /><FieldHint>매주 1회는 7일, 격주 1회는 14일입니다.</FieldHint><FieldLabel htmlFor="fixed-next-session" required>다음 수강 예정일</FieldLabel><DateField id="fixed-next-session" required min={date} value={nextSession} onValueChange={setNextSession} /></>}
      <FieldLabel htmlFor={`${kind ?? "fixed"}-amount`} required>{utilities ? "이번 달 금액" : saving ? "매달 저축 예정액" : cadence === "monthly" ? "매달 지출 금액" : "한 번 결제하는 금액"}</FieldLabel><TextField id={`${kind ?? "fixed"}-amount`} required inputMode="numeric" value={amount} onChange={(event) => setAmount(event.target.value.replace(/\D/g, ""))} />
      {!saving && <><FieldLabel htmlFor={`${kind ?? "fixed"}-method`}>결제 수단</FieldLabel><SelectField id={`${kind ?? "fixed"}-method`} value={method} options={methodOptions} onChange={(event) => setMethod(event.target.value as typeof method)} /></>}
      <FieldLabel htmlFor={`${kind ?? "fixed"}-date`} required>{utilities ? "결제 날짜" : saving ? "첫 납입 예정일 · 매달 같은 날짜" : cadence === "monthly" ? "첫 결제일 · 매달 같은 날짜에 반복" : "첫 선불 결제일"}</FieldLabel><DateField id={`${kind ?? "fixed"}-date`} required min={utilities ? month + "-01" : undefined} max={utilities ? monthEnd : undefined} value={date} onValueChange={(value) => { setDate(value); if (nextSession < value) setNextSession(value); }} />
      {cadence === "sessions" && editing && <FieldHint>첫 결제일을 바꾸면 최초 결제 기록의 날짜도 함께 수정합니다. 이후 수강·결제 기록은 유지해요.</FieldHint>}
      <FieldError>{error}</FieldError>
      {!utilities && cadence === "monthly" && <><FieldLabel htmlFor={`${kind ?? "fixed"}-end`}>마지막 적용 월 · 선택</FieldLabel><DateField id={`${kind ?? "fixed"}-end`} mode="month" min={date.slice(0, 7)} value={endMonth} onValueChange={setEndMonth} /></>}
      <FieldHint>{saving ? "매월 납입 완료를 누르면 저축 내역에 자동 반영합니다. 완료 전에는 예정액, 완료 후에는 실제 납입액을 한 번만 현금에서 차감해요." : <>생활 예산에서 제외하고 별도 합계로 표시합니다. 현금은 결제일, 신용카드는 설정한 카드 결제일에 출금합니다. {utilities ? "해당 월에만 반영하며 다음 달로 자동 반복하지 않습니다." : cadence === "sessions" ? "등록 시 첫 결제 1건이 기록됩니다. 수강 간격과 남은 횟수로 예상 재결제를 계산합니다. 실제 결제한 날에는 결제 기록을 추가하세요." : "29~31일이 없는 달은 말일에 적용합니다."}</>}</FieldHint><div className="flex flex-wrap gap-2">
        <PillButton type="submit">{editing ? "수정 저장" : utilities ? "공과금 저장" : "고정 내역 저장"}</PillButton>
        <PillButton type="button" variant="outline" onClick={() => onClose()}>취소</PillButton>
      </div>
    </form>;

  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}><DialogContent aria-describedby={undefined}>
    <DialogHeader><DialogTitle>{title} {editing ? "수정" : "등록"}</DialogTitle></DialogHeader>{form}
  </DialogContent></Dialog>;
}
