"use client";

import { PlanBudget } from "@/components/pages/plan-budget";
import { PeriodPicker } from "@/components/ui/period-picker";

import { useSearchParams } from "next/navigation";
import { BUDGET_LABELS } from "@/lib/ui-copy";
import { useState } from "react";

import { usePocket } from "@/components/providers/pocket-provider";
import { FieldHint, FieldLabel, SelectField, TextField } from "@/components/ui/form-field";
import { PillButton } from "@/components/ui/pill-button";
import { PageSkeleton, ScreenTitle } from "@/components/ui/screen-title";
import { monthDays, monthSettings } from "@/lib/finance";
import { formatMoney, isDateKey, parseAmount, WEEKDAYS } from "@/lib/pocket";

function BudgetForm({ month, daily }: { month: string; daily: boolean }) {
  const pocket = usePocket();
  const setting = monthSettings(pocket.data, month);
  const weekly = !daily && pocket.data.mode === "weekly";
  const days = monthDays(month);
  const [amount, setAmount] = useState(String(daily ? Math.round(setting.budget / days) : weekly ? Math.round(setting.budget * 7 / days) : setting.budget));
  const [groceries, setGroceries] = useState(String(setting.groceries));
  const [weekStart, setWeekStart] = useState(pocket.data.weekStartsOn);
  const parsed = parseAmount(amount);
  const monthlyTotal = daily ? parsed * days : weekly ? Math.round(parsed * days / 7) : parsed;
  const groceriesLimit = daily ? parsed * 7 : parsed;

  return <form className="flex flex-col gap-5 rounded-[var(--radius-ui)] border border-black-020 bg-black-002 p-4" onSubmit={(event) => {
    event.preventDefault();
    if (monthlyTotal > 0 && monthlyTotal <= 100_000_000 && parseAmount(groceries) <= groceriesLimit) {
      pocket.saveMonthlyBudget(month, monthlyTotal, parseAmount(groceries), weekStart);
    }
  }}>
    <div className="flex flex-col gap-2">
      <FieldLabel htmlFor="budget-amount" required>{daily ? BUDGET_LABELS.daily : weekly ? BUDGET_LABELS.weekly : BUDGET_LABELS.monthly}</FieldLabel>
      <TextField id="budget-amount" required inputMode="numeric" value={amount} onChange={(event) => setAmount(event.target.value.replace(/\D/g, ""))} />
      <p className="font-numbers text-xl">{daily || weekly ? "이 달 배정 합계" : "주별 편성 합계"} {formatMoney(monthlyTotal)}원</p>
    </div>
    <div className="flex flex-col gap-2">
      <FieldLabel htmlFor="groceries">주 식비 배정 (자취 식료품)</FieldLabel>
      <TextField id="groceries" inputMode="numeric" value={groceries} onChange={(event) => setGroceries(event.target.value.replace(/\D/g, ""))} />
      <FieldHint>주 예산 안에서 배정하며, 자취 식료품으로 체크한 지출만 사용액에 합산합니다. 월간 설정에서는 주별 편성액에 반영됩니다.</FieldHint>
    </div>
    <div className="flex flex-col gap-2">
      <FieldLabel htmlFor="week-start">주 시작 요일</FieldLabel>
      <SelectField id="week-start" value={weekStart} options={WEEKDAYS.map((day, index) => ({ value: String(index), label: day }))} onChange={(event) => setWeekStart(Number(event.target.value))} />
    </div>
    <FieldHint>{daily ? "하루 금액에 이 달의 날짜 수를 곱해 월 예산을 저장합니다." : weekly ? "주당 금액을 입력합니다. 월초·월말의 짧은 주는 날짜 비율로 계산합니다." : "월 총액을 이 달의 주별로 나눕니다. 월초·월말의 짧은 주는 날짜 비율로 배정합니다."} 초과 지출은 다음 주 예산에서 차감합니다.</FieldHint>
    <PillButton type="submit" disabled={monthlyTotal <= 0 || monthlyTotal > 100_000_000 || parseAmount(groceries) > groceriesLimit}>{month} {daily ? BUDGET_LABELS.daily : weekly ? BUDGET_LABELS.weekly : BUDGET_LABELS.monthly} 저장</PillButton>
  </form>;
}

function BudgetView({ initialMonth }: { initialMonth: string }) {
  const pocket = usePocket();
  const daily = pocket.dailyView;
  const [month, setMonth] = useState(initialMonth);
  const setting = monthSettings(pocket.data, month);
  return <div className="flex w-full min-w-0 max-w-content flex-col gap-5">
    <PeriodPicker date={month + "-01"} onChange={(date) => setMonth(date.slice(0, 7))} />
    <ScreenTitle title={`${Number(month.slice(5))}월 ${daily ? BUDGET_LABELS.daily : pocket.data.mode === "weekly" ? BUDGET_LABELS.weekly : BUDGET_LABELS.monthly}`} subtitle={daily ? "하루에 쓸 금액을 입력하세요" : pocket.data.mode === "weekly" ? "주당 금액을 입력하세요" : "월 총액을 주별로 나눠 편성합니다"} />
    <BudgetForm daily={daily} key={`${daily}-${month}-${pocket.data.mode}-${setting.budget}-${setting.groceries}`} month={month} />
    <PlanBudget key={month} month={month} />
  </div>;
}

export function BudgetPage() {
  const pocket = usePocket();
  const month = useSearchParams().get("month");
  const initialMonth = month && isDateKey(month + "-01") ? month : pocket.today.slice(0, 7);
  return pocket.ready ? <BudgetView key={initialMonth} initialMonth={initialMonth} /> : <PageSkeleton />;
}
