"use client";

import { CalendarCheck2, PiggyBank } from "lucide-react";
import { usePocket } from "@/components/providers/pocket-provider";
import { FixedSavingPayment } from "@/components/pages/fixed-saving-payment";
import { SessionRecordAction } from "@/components/pages/session-record-action";
import { financeOf, homeFixedReminders, sessionRecordDate } from "@/lib/finance";
import { formatMoney, shortDate } from "@/lib/pocket";

export function HomeFixedReminders() {
  const pocket = usePocket();
  const reminders = homeFixedReminders(financeOf(pocket.data), pocket.today);
  if (!reminders.length) return null;
  return <section aria-label="수강·납입 일정" className="flex min-w-0 flex-col gap-2">
    <h2 className="text-sm font-semibold">수강·납입 일정</h2>
    <div className="divide-y divide-black-010 rounded-[var(--radius-ui)] bg-black-002 px-3">
      {reminders.map(({ item, date, kind }) => <div key={item.id} className="flex min-w-0 flex-col gap-3 py-3">
        <div className="flex items-start gap-2">
          {kind === "savings" ? <PiggyBank size={18} className="mt-0.5 shrink-0" /> : <CalendarCheck2 size={18} className="mt-0.5 shrink-0" />}
          <div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{item.memo}</p><p className="mt-1 text-xs text-black-030">{shortDate(date)} · {kind === "savings" ? `${formatMoney(item.amount)}원 납입` : "수강"}</p></div>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {kind === "savings" ? <FixedSavingPayment item={item} month={pocket.today.slice(0, 7)} compact /> : <>
            <SessionRecordAction item={item} kind="sessionDates" disabled={date > pocket.today} />
            {sessionRecordDate(item, "paymentDates", pocket.today) <= date && <SessionRecordAction item={item} kind="paymentDates" />}
          </>}
        </div>
      </div>)}
    </div>
  </section>;
}
