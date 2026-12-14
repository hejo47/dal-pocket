"use client";

import { BudgetOverrun } from "@/components/ui/budget-overrun";

import Link from "next/link";
import { IconLink } from "@/components/ui/icon-link";

import { InfoPopover } from "@/components/ui/info-popover";
import { PeriodPicker } from "@/components/ui/period-picker";

import { BudgetUsage } from "@/components/ui/budget-usage";
import { BudgetSummaryRow } from "@/components/ui/budget-summary-row";
import { MoneyRow } from "@/components/ui/money-row";

import { useState } from "react";
import { SquarePen } from "lucide-react";

import { SignInNotice } from "@/components/ui/sign-in-notice";
import { HomePlans } from "@/components/pages/home-plans";
import { HomeFixedReminders } from "@/components/pages/home-fixed-reminders";
import { ExpenseList } from "@/components/pages/expense-list";
import { usePocket } from "@/components/providers/pocket-provider";
import { PageSkeleton, ScreenTitle } from "@/components/ui/screen-title";
import { PillButton } from "@/components/ui/pill-button";

import { BUDGET_LABELS } from "@/lib/ui-copy";
import { dailySpendingAllowance, dailyBudgetStatus, financeSummary, foodBudgetSummary } from "@/lib/finance";
import { formatMoney, getPeriod, getPeriodExpenses, sumExpenses } from "@/lib/pocket";

export function HomePage({ masked = false, checkingAuth = false }: { masked?: boolean; checkingAuth?: boolean } = {}) {
  const pocket = usePocket();
  const [viewDate, setViewDate] = useState<string | null>(null);
  const [visibleExpenses, setVisibleExpenses] = useState({ period: "", count: 8 });
  if (!pocket.ready) return <PageSkeleton />;
  const { data, today, dailyView } = pocket;
  const selectedDate = viewDate ?? today;
  const budgetHref = masked ? "/account" : `/budget?month=${selectedDate.slice(0, 7)}`;
  const editBudget = <IconLink href={budgetHref} label="예산 수정"><SquarePen /></IconLink>;
  const period = getPeriod(dailyView ? "weekly" : data.mode, data.weekStartsOn, selectedDate);
  const summary = financeSummary(data, period, today);
  const month = selectedDate.slice(0, 7);
  const selectedMonth = Number(month.slice(5));
  const day = { start: selectedDate, end: selectedDate };
  const dayExpenses = dailyView ? getPeriodExpenses(data.expenses, day) : [];
  const dayAllowance = dailySpendingAllowance(data, selectedDate, today);
  const daily = dailyView ? dayAllowance : null;
  const dayStatus = dailyBudgetStatus(data, selectedDate, today);
  const dailyStatus = dailyView ? dayStatus : null;
  const overSpent = dailyStatus ? dailyStatus.overSpent : Math.max(0, -summary.remaining);
  const reserved = daily ? daily.reserved : summary.reserved;
  const budget = summary.budget;
  const spent = dailyView ? sumExpenses(dayExpenses) : summary.spent;
  const remaining = daily ? daily.available : summary.remaining;
  const usedPercent = summary.usedPercent;
  const food = foodBudgetSummary(data, period, today);
  const dailyBudget = Math.max(0, Math.floor(summary.remaining / period.remainingDays));
  const periodExpenses = dailyView ? dayExpenses : getPeriodExpenses(data.expenses, period);
  const periodKey = dailyView ? selectedDate : period.start + ":" + period.end;
  const visibleCount = visibleExpenses.period === periodKey ? visibleExpenses.count : 8;
  const selectedDay = Number(selectedDate.slice(8, 10));
  const amountText = (amount: number) => masked ? "??" : formatMoney(amount);
  const budgetTitle = dailyView
    ? `${selectedMonth}월 ${selectedDay}일 예산`
    : data.mode === "weekly"
      ? `${selectedMonth}월 ${period.weekNumber}주차 예산`
      : `${selectedMonth}월 예산`;

  return <div className="flex w-full max-w-content flex-col gap-7">
    <ScreenTitle title={budgetTitle} action={editBudget} />
    <PeriodPicker mode={dailyView ? "daily" : data.mode} date={selectedDate} weekStartsOn={data.weekStartsOn} onChange={(date) => setViewDate(date.slice(0, 7) === today.slice(0, 7) && !dailyView && data.mode === "monthly" ? null : date)} />
    <section aria-label="예산 현황" className="flex flex-col gap-5 border-b border-black-010 pb-6">
      <div className="flex flex-col gap-1">
        <div className="flex items-center">
          <p className="text-sm leading-150 text-black-030">{BUDGET_LABELS.remaining}</p>
          <InfoPopover label="예산 계산 기준">
        <div className="flex flex-col gap-2 text-sm leading-160 text-black-030">
          {daily ? (
            <><p>선택한 날의 지출 전 주간 예산에서 남은 약속 비용을 확보하고, 선택일 포함 남은 {daily.days}일로 나눠 하루 기준액을 정해요. 선택한 날의 약속에 확보한 금액도 포함합니다.</p><p>하루 기준액 {amountText(dayStatus.allowance)}원 − 사용한 금액 {amountText(dayStatus.spent)}원 = 하루 사용 가능액 {amountText(daily.available)}원이에요. 선택한 날의 지출을 남은 날짜에 다시 나누지 않아요.</p></>
          ) : <>
            <p>이월·차감을 반영한 예산에서 사용한 금액을 뺀 잔액이에요. 모두 쓰면 남은 예산은 0원, 초과액은 작은 붉은 글씨로 따로 표시해요.</p>
            {data.mode === "weekly" ? <p>남은 {dayAllowance.days}일과 약속을 반영한 하루 기준액 {amountText(dayStatus.allowance)}원에서 사용한 금액 {amountText(dayStatus.spent)}원을 빼면 {amountText(dayAllowance.available)}원이에요.</p> : <><p>하루 사용 가능액 {amountText(dailyBudget)}원 · 선택한 날 포함 {period.remainingDays}일 기준</p>{!masked && summary.reserved > 0 && <p>약속 비용을 확보한 뒤 하루 사용 가능액은 {formatMoney(summary.dailyAvailable)}원이에요.</p>}</>}
          </>}
          {!masked && food.configured && <p>식비는 전체 예산에 포함돼요. 식비 자체의 미사용액·초과분은 다음 주 식비로 넘기고, 전체 예산 초과에 따른 비례 조정과 겹치는 차감은 한 번만 반영해요.</p>}
          {!masked && <dl className="border-t border-black-010 pt-2">
            <MoneyRow label="배정 예산" amount={summary.baseBudget} />
            <MoneyRow label="이월" amount={summary.carriedIn} />
            <MoneyRow label={period.start.endsWith("-01") ? "이전 달 초과 차감" : "이전 기간 초과 차감"} amount={-summary.carried} />
            <MoneyRow label="조정 후 예산" amount={summary.budget} />
          </dl>}

        </div>
          </InfoPopover>
        </div>
        <p className="font-numbers break-all text-4xl font-semibold leading-130 text-black-100">{amountText(Math.max(0, remaining))}<span className="text-xl font-medium">원</span></p>
      </div>
      {!masked && overSpent > 0 && <p className="text-xs leading-150"><BudgetOverrun amount={overSpent} label={dailyView ? BUDGET_LABELS.daily : data.mode === "weekly" ? BUDGET_LABELS.weekly : BUDGET_LABELS.monthly} /></p>}
      {(masked || budget > 0) && <BudgetUsage percent={masked ? null : usedPercent} label={dailyView || data.mode === "weekly" ? BUDGET_LABELS.weekly : BUDGET_LABELS.monthly} />}
      {!masked && overSpent === 0 && budget > 0 && remaining >= 0 && remaining <= 1000 && (
        <p className="rounded-[var(--radius-ui)] bg-black-002 px-3 py-2 text-sm leading-150">이 금액이면 그냥 아껴라</p>
      )}
      {!dailyView && data.mode === "weekly" && <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-sm leading-150">{BUDGET_LABELS.dailyAvailable}</p>
          <p className="font-numbers ml-auto break-all text-2xl font-semibold leading-140">{amountText(dayAllowance.available)}<span className="text-sm font-medium">원</span></p>
        </div>
        <p className="text-xs leading-150 text-black-030">약속 반영 · 사용한 금액 차감 · 남은 {dayAllowance.days}일 기준</p>
      </div>}
      <div className="flex min-w-0 flex-col gap-3 rounded-[var(--radius-ui)] bg-black-002 p-4">
        <dl className="flex flex-wrap gap-4">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <dt className="text-xs leading-150 text-black-030">{BUDGET_LABELS.spent}</dt>
            <dd className="font-numbers break-all text-xl font-semibold leading-140 text-black-100">{amountText(spent)}<span className="text-sm">원</span></dd>
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <dt className="text-xs leading-150 text-black-030">{daily ? BUDGET_LABELS.weeklyRemaining : data.mode === "weekly" ? BUDGET_LABELS.weekly : BUDGET_LABELS.monthly}</dt>
            <dd className="font-numbers break-all text-xl font-semibold leading-140 text-black-100">{amountText(daily ? daily.remaining : summary.baseBudget)}<span className="text-sm">원</span></dd>
          </div>
        </dl>
      </div>
    <div className="flex flex-col" aria-label="항목별 예산">
      <BudgetSummaryRow title={!masked && food.remaining < 0 ? "식비 초과" : "남은 식비"} amount={masked ? null : food.configured ? Math.abs(food.remaining) : 0}>
        {!masked && (food.configured ? <>
          <div className="flex flex-col gap-3 pt-2"><dl><MoneyRow label="배정 식비" amount={food.budget} /><MoneyRow label="배정 일반 생활비" amount={food.generalBudget} /><MoneyRow label="사용한 식비" amount={food.spent} /></dl>{food.carriedIn > 0 && <p className="text-xs leading-160 text-black-030">이전 주에 실제로 남긴 식비를 반영했어요.</p>}{food.foodDebt > 0 && <p className="text-xs leading-160 text-black-030">이전 주 식비 초과 {formatMoney(food.foodDebt)}원을 식비에서 차감해요.</p>}{food.proportionalCut > food.foodDebt && <p className="text-xs leading-160 text-black-030">전체 예산 초과 비율에 따른 조정액 {formatMoney(food.proportionalCut)}원과 식비 초과분을 중복 차감하지 않아요.</p>}{food.nextPeriod && <div className="flex flex-col gap-2 border-t border-black-010 pt-3"><dl><MoneyRow label="다음 주 예상 식비" amount={food.nextBudget ?? 0} /></dl><p className="text-sm leading-160 text-black-030">(기본 {formatMoney(food.nextBase ?? 0)}원{food.nextAdjustment !== 0 ? " · " + (food.nextAdjustment > 0 ? "미사용 식비 " : "식비 조정 ") + formatMoney(Math.abs(food.nextAdjustment)) + (food.nextAdjustment > 0 ? "원 가산" : "원 차감") : ""})</p><p className="text-xs leading-160 text-black-030">실제 남긴 식비만 이월하며, 일반 생활비 잔액은 식비에 더하지 않아요.</p>{food.nextFoodDebt > 0 && <p className="text-xs leading-160 text-black-030">식비 초과 {formatMoney(food.nextFoodDebt)}원을 다음 주 식비에서 차감해요. 전체 예산에도 이미 포함된 지출이므로 총예산에서 별도로 한 번 더 빼지 않아요.</p>}</div>}{!food.nextPeriod && food.borrowed > 0 && <p className="text-xs text-black-030">이 기간 식비 초과 {formatMoney(food.borrowed)}원</p>}<p className="text-xs leading-160 text-black-030">자취 식료품으로 체크한 지출만 합산합니다. 식비 카테고리만 선택한 지출은 일반 생활비에 반영해요.</p></div>
        </> : <p className="text-xs leading-150 text-black-030">예산 설정에서 식비를 배정해주세요.</p>)}
      </BudgetSummaryRow>
      <HomePlans key={selectedDate} date={selectedDate} amount={reserved} masked={masked} />
    </div>
      {masked && <SignInNotice checking={checkingAuth}>로그인하면 내 금액과 지출 내역을 볼 수 있어요.</SignInNotice>}
    </section>
    {!masked && <HomeFixedReminders />}
    <section className="flex flex-col gap-2"><div className="flex items-center justify-between gap-3"><div className="flex flex-wrap items-center gap-2"><h2 className="text-sm font-semibold leading-150">{dailyView ? `${selectedMonth}월 ${selectedDay}일` : data.mode === "weekly" ? `${selectedMonth}월 ${period.weekNumber}주차` : `${selectedMonth}월`} 지출</h2><span className="font-numbers text-xs leading-150 text-black-030">{amountText(sumExpenses(periodExpenses))}원 · 전체 {masked ? "??" : periodExpenses.length}건</span></div><Link className="shrink-0 py-2 text-xs font-medium leading-150 text-black-030 underline underline-offset-4 hover:text-black-100" href={masked ? "/account" : `/expenses?date=${selectedDate}&category=${encodeURIComponent("전체")}`}>전체 내역</Link></div>{masked ? <div className="rounded-[var(--radius-ui)] border border-black-010 bg-black-002 px-3 py-4 text-sm text-black-030">로그인 후 내역을 볼 수 있어요.</div> : <ExpenseList expenses={periodExpenses.slice(0, visibleCount)} grouped />}{!masked && visibleCount < periodExpenses.length && <PillButton variant="outline" className="w-full" onClick={() => setVisibleExpenses({ period: periodKey, count: visibleCount + 8 })}>더보기 · {Math.min(visibleCount, periodExpenses.length)}/{periodExpenses.length}건</PillButton>}</section>

  </div>;
}
