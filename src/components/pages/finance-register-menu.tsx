"use client";

import { BanknoteArrowDown, BanknoteArrowUp, CalendarSync, Coins, PiggyBank, ReceiptText, WalletCards } from "lucide-react";
import { AddRecordMenu } from "@/components/ui/add-record-menu";
import { FloatingAction, FloatingAddButton } from "@/components/ui/floating-action";

export type FinanceRecordKind = "income" | "savings" | "installment" | "utilities" | "fixed" | "debt";

export function FinanceRegisterMenu({ onSelect, onExpense }: { onSelect: (kind: FinanceRecordKind) => void; onExpense: () => void }) {
  return <FloatingAction><AddRecordMenu side="top" trigger={<FloatingAddButton id="finance-register" label="분석 내역 등록" />} items={[
    { label: "지출", icon: <ReceiptText />, onSelect: onExpense },
    { label: "수입", icon: <BanknoteArrowDown />, onSelect: () => onSelect("income") },
    { label: "저축", icon: <PiggyBank />, onSelect: () => onSelect("savings") },
    { label: "할부", icon: <WalletCards />, onSelect: () => onSelect("installment") },
    { label: "공과금", icon: <Coins />, onSelect: () => onSelect("utilities") },
    { label: "고정 내역", icon: <CalendarSync />, onSelect: () => onSelect("fixed") },
    { label: "상환", icon: <BanknoteArrowUp />, onSelect: () => onSelect("debt") },
  ]} /></FloatingAction>;
}
