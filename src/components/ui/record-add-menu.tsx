"use client";

import type { ReactElement } from "react";
import { CalendarPlus, ReceiptText } from "lucide-react";
import { AddRecordMenu } from "@/components/ui/add-record-menu";

export function RecordAddMenu({ trigger, onExpense, onPlan, expenseDisabled = false, side = "bottom" }: {
  trigger: ReactElement; onExpense: () => void; onPlan: () => void; expenseDisabled?: boolean; side?: "top" | "bottom";
}) {
  return <AddRecordMenu trigger={trigger} side={side} items={[
    { label: "지출 등록", icon: <ReceiptText />, onSelect: onExpense, disabled: expenseDisabled },
    { label: "약속 등록", icon: <CalendarPlus />, onSelect: onPlan },
  ]} />;
}
