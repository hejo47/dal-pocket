"use client";

import Link from "next/link";
import { FinanceSummaryCard } from "@/components/ui/finance-summary-card";
import { SectionCard } from "@/components/ui/section-card";
import { Settings2 } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { PeriodPicker } from "@/components/ui/period-picker";
import { Switch } from "@/components/ui/switch";

import { SpendingBreakdown } from "@/components/pages/analysis-page";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { InfoPopover } from "@/components/ui/info-popover";
import { MoneyRow } from "@/components/ui/money-row";
import { SettlementCarryover } from "@/components/pages/settlement-carryover";
import { SavingsSection, SavingsEditor } from "@/components/pages/savings-section";
import { DebtRepayments, DebtRepaymentEditor } from "@/components/pages/debt-repayments";
import { InstallmentsSection, InstallmentEditor } from "@/components/pages/installments-section";
import { FixedExpenses } from "@/components/pages/fixed-expenses";
import { FixedExpenseEditor } from "@/components/pages/fixed-expense-editor";
import { CardBillDetails, cardUsageLabel } from "@/components/pages/card-bill-details";
import { FinanceRegisterMenu, type FinanceRecordKind } from "@/components/pages/finance-register-menu";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { usePocket } from "@/components/providers/pocket-provider";
import { DateField, FieldLabel, FieldHint, TextField, SelectField } from "@/components/ui/form-field";
import { RecordRemoveButton } from "@/components/ui/record-remove-button";
import { PillButton } from "@/components/ui/pill-button";
import { ScreenTitle, PageSkeleton } from "@/components/ui/screen-title";
import { financeOf, cashFlow, cardBillSummary, nextMonth, monthlyOutlook } from "@/lib/finance";
import type { Finance } from "@/lib/finance";
import { formatMoney, isDateKey, parseAmount, validAmount } from "@/lib/pocket";
function FinanceView({ initialMonth }: { initialMonth: string }) {
 const pocket = usePocket(); const finance = financeOf(pocket.data);
 const [month,setMonth] = useState(initialMonth);
 const [date,setDate] = useState(pocket.today); const [amount,setAmount] = useState(""); const [memo,setMemo] = useState("");
 const [balance,setBalance] = useState(String(finance.openingBalance)); const [openingDate,setOpeningDate] = useState(finance.openingDate === "2000-01-01" ? pocket.today : finance.openingDate);
 const [billingDay,setBillingDay] = useState(String(finance.billingDay)); const [closingDay,setClosingDay] = useState(String(finance.closingDay ?? 31)); const [billingOffset,setBillingOffset] = useState(String(finance.billingOffset ?? 1));
 const [registration, setRegistration] = useState<FinanceRecordKind | null>(null);
 const [settingsOpen, setSettingsOpen] = useState(false);
 const [cardDiscount, setCardDiscount] = useState("");
 const [settlementPrepay, setSettlementPrepay] = useState(Boolean(finance.settlementCardPrepaymentFrom));
 const [prepayFrom, setPrepayFrom] = useState(finance.settlementCardPrepaymentFrom ?? pocket.today.slice(0, 7) + "-01");
 const flow = cashFlow(pocket.data,month,pocket.today);
 const outlook = monthlyOutlook(pocket.data, month, pocket.today);
 const followingMonth = nextMonth(month);
 const bill = cardBillSummary(pocket.data, month, pocket.today);
 const followingBill = cardBillSummary(pocket.data, followingMonth, pocket.today);
 function save(next: Finance) { pocket.saveFinance(next); }
 function saveSettings(event: FormEvent<HTMLFormElement>) {
   event.preventDefault();
   const discount = Number(cardDiscount || 0);
   if (!Number.isSafeInteger(discount) || discount < 0 || discount > 1_000_000_000) return;
   const cardBillDiscounts = { ...finance.cardBillDiscounts };
   if (discount > 0) cardBillDiscounts[month] = discount;
   else delete cardBillDiscounts[month];
   save({ ...finance, openingBalance: Number(balance), openingDate, billingDay: Number(billingDay), closingDay: Number(closingDay), billingOffset: Number(billingOffset), settlementCardPrepaymentFrom: settlementPrepay ? prepayFrom : undefined, cardBillDiscounts });
   setSettingsOpen(false);
 }
 function closeRegistration() { setRegistration(null); requestAnimationFrame(() => document.getElementById("finance-register")?.focus({ preventScroll: true })); }
 return <div className="flex w-full min-w-0 max-w-content flex-col gap-6">
   <ScreenTitle title="지출 분석" subtitle="선택한 달의 수입과 지출" action={<IconButton label="현금·카드 설정" onClick={() => { setCardDiscount(String(finance.cardBillDiscounts?.[month] ?? "")); setSettingsOpen(true); }}><Settings2 /></IconButton>} />
   <FinanceRegisterMenu onSelect={(kind) => { setDate(pocket.today.startsWith(month) ? pocket.today : month + "-01"); setAmount(""); setMemo(""); setRegistration(kind); }} onExpense={() => pocket.openEditor()} />
    <PeriodPicker date={month + "-01"} onChange={(date) => setMonth(date.slice(0, 7))} />
 <FinanceSummaryCard title="이달 소비" amount={outlook.consumed}>
   <div className="flex items-center justify-between gap-3 text-xs text-black-030"><span>지출 {outlook.count}건</span><Link className="py-1 underline underline-offset-4" href={`/expenses?month=${month}`}>소비 내역</Link></div>
   <dl className="border-t border-black-010"><MoneyRow label="이달 수입" amount={flow.incomeMonth} /></dl>
 </FinanceSummaryCard>
 <FinanceSummaryCard title={`${Number(month.slice(5))}월 통장 출금`} amount={flow.outflowMonth}>
   <dl>
     <MoneyRow label={<span className="inline-flex items-center">카드값<CardBillDetails bill={bill} /></span>} amount={bill.total} note={cardUsageLabel(bill)} />
     <MoneyRow label={<span className="inline-flex items-center">현금 고정비<InfoPopover label="고정비용 내역">
       <p className="font-semibold text-black-100">고정비용</p>
       <dl>{outlook.fixedEntries.map((entry) => <MoneyRow key={entry.id} label={<span>{entry.memo}<span className="ml-1 text-xs">{entry.method === "card" ? "카드" : "현금"}{entry.expected > 0 ? " · 예상" : ""}</span></span>} amount={entry.amount} />)}</dl>
       {!outlook.fixedEntries.length && <p>예정된 내역이 없습니다.</p>}
     </InfoPopover></span>} amount={outlook.fixedCash} />
   </dl>
   <dl className="border-t border-black-010">
     <MoneyRow label="현금 결제" amount={flow.cashMonth} />
     <MoneyRow label="보낸 정산" amount={flow.repaidMonth} />
     <MoneyRow label="상환" amount={flow.debtRepaymentMonth} />
     {flow.cardPrepaymentMonth > 0 && <MoneyRow label="카드 선결제" amount={flow.cardPrepaymentMonth} />}
   </dl>
 </FinanceSummaryCard>
 <FinanceSummaryCard title={`${Number(followingMonth.slice(5))}월 카드 결제 예상`} amount={followingBill.total} tone="forecast" action={<CardBillDetails bill={followingBill} />}>
   <p className="text-xs text-black-030">{cardUsageLabel(followingBill)}</p>
 </FinanceSummaryCard>
 <FinanceSummaryCard title={`${Number(month.slice(5))}월 월말 예상 현금 잔액`} amount={finance.openingDate === "2000-01-01" ? null : flow.balance} tone="balance" action={<InfoPopover label="현금 잔액 내역"><dl>
       <MoneyRow label="전월말 현금 잔액" amount={flow.monthOpeningBalance} balance />
       <MoneyRow label="이달 수입" amount={flow.incomeMonth} />
       <MoneyRow label="이달 받은 정산" amount={flow.receivedMonth} />
       <MoneyRow label="이달 출금" amount={-flow.outflowMonth} />
       {flow.debtRepaymentMonth > 0 && <MoneyRow label="상환" amount={-flow.debtRepaymentMonth} nested />}
       <MoneyRow label="이달 순저축" amount={-flow.savingsMonthTransfer} />
       <MoneyRow label="월말 예상 현금 잔액" amount={flow.balance} balance />
     </dl></InfoPopover>}>
   <dl><MoneyRow label={flow.monthOpeningBalance < 0 ? "전월 부족액" : "전월 잔액"} amount={flow.monthOpeningBalance} balance /></dl>

     {finance.openingDate === "2000-01-01" && <p className="text-xs text-red-2">제목 옆 설정 아이콘에서 시작 잔액과 기준일을 먼저 저장해주세요.</p>}

 </FinanceSummaryCard>
 <SettlementCarryover month={month} key={`settlements-${month}`} />
 <SpendingBreakdown month={month} />
 <div id="savings" className="scroll-mt-4"><SavingsSection month={month} key={`savings-${month}`} /></div>
 <DebtRepayments month={month} key={`debt-${month}`} />
 <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
 <DialogContent><DialogHeader><DialogTitle>현금·카드 설정</DialogTitle><DialogDescription>현금 잔액의 시작일과 카드 출금 기준을 설정해요.</DialogDescription></DialogHeader>
 <form className="pocket-dialog-scroll flex flex-col gap-3" onSubmit={saveSettings}>
 <FieldLabel htmlFor="card-discount">{Number(month.slice(5))}월 청구 할인</FieldLabel><TextField id="card-discount" type="number" min={0} max={1000000000} value={cardDiscount} placeholder="0" onChange={(event) => setCardDiscount(event.target.value)} />
 <FieldLabel htmlFor="opening-date">현금 계산 시작일</FieldLabel><DateField id="opening-date" required value={openingDate} onValueChange={(value) => setOpeningDate(value)} /><FieldLabel htmlFor="opening-balance">시작일의 현금 잔액</FieldLabel><TextField id="opening-balance" type="number" min={-1000000000} max={1000000000} required value={balance} onChange={(event)=>setBalance(event.target.value)} />
 <FieldLabel htmlFor="closing-day">카드 이용 마감일 (말일은 31)</FieldLabel><TextField id="closing-day" type="number" required min={1} max={31} value={closingDay} onChange={(event)=>setClosingDay(event.target.value)} /><FieldLabel htmlFor="billing-offset">마감 월로부터 출금 월</FieldLabel><SelectField id="billing-offset" value={billingOffset} options={[{value:"0",label:"마감한 당월"},{value:"1",label:"다음 달"},{value:"2",label:"다다음 달"}]} onChange={(event)=>setBillingOffset(event.target.value)} /><FieldLabel htmlFor="billing-day">카드 결제일</FieldLabel><TextField id="billing-day" type="number" required min={1} max={31} value={billingDay} onChange={(event)=>setBillingDay(event.target.value)} /><FieldHint>예: 마감일 31 · 다음 달 · 결제일 15 → 전월 1일~말일 사용분이 이번 달 15일에 출금됩니다. 이 화면의 잔액은 월말까지 등록된 예정 수입·출금을 포함한 예상치입니다.</FieldHint><div className="flex items-center justify-between gap-3 border-t border-black-010 pt-3"><FieldLabel htmlFor="settlement-card-prepay">받은 정산금 바로 카드 납부</FieldLabel><Switch id="settlement-card-prepay" checked={settlementPrepay} onCheckedChange={setSettlementPrepay} /></div>{settlementPrepay && <><FieldLabel htmlFor="settlement-card-prepay-from" required>적용 시작일</FieldLabel><DateField id="settlement-card-prepay-from" required max={pocket.today} value={prepayFrom} onValueChange={setPrepayFrom} /></>}<PillButton type="submit">기준 저장</PillButton></form></DialogContent></Dialog>
 <Dialog open={registration === "income"} onOpenChange={(open) => { if (!open) closeRegistration(); }}>
   <DialogContent>
     <DialogHeader><DialogTitle>수입 등록</DialogTitle><DialogDescription>날짜와 금액을 입력해주세요.</DialogDescription></DialogHeader>
 <form className="pocket-dialog-scroll flex flex-col gap-3" onSubmit={(event)=>{event.preventDefault(); const parsed=parseAmount(amount); if(!validAmount(parsed)||!isDateKey(date))return; const item={id:crypto.randomUUID(),date,amount:parsed,memo};save({...finance,incomes:[...finance.incomes,item]});setAmount("");setMemo("");closeRegistration();}}><FieldLabel htmlFor="finance-date">예정·발생 날짜</FieldLabel><DateField id="finance-date" required value={date} onValueChange={setDate} /><FieldLabel htmlFor="finance-amount">금액</FieldLabel><TextField id="finance-amount" required inputMode="numeric" value={amount} onChange={(event)=>setAmount(event.target.value.replace(/\D/g,""))} /><FieldLabel htmlFor="finance-memo">내용·메모</FieldLabel><TextField id="finance-memo" maxLength={80} value={memo} onChange={(event)=>setMemo(event.target.value)} /><PillButton type="submit">등록</PillButton></form>
   </DialogContent>
 </Dialog>
 <SectionCard key={`incomes-${month}`} title="수입" collapsible summary={{ label: "이달 수입", amount: finance.incomes.filter((item) => item.date.startsWith(month)).reduce((sum, item) => sum + item.amount, 0) }}>
   {finance.incomes.filter((item) => item.date.startsWith(month)).map((item) => <div key={item.id} className="flex items-center justify-between gap-2 border-t border-black-010 py-3"><div className="flex min-w-0 flex-col gap-1"><span className="text-xs text-black-030">{item.date}</span><span className="break-words text-sm">{item.memo || "내용 없음"}</span><span className="font-numbers text-base font-semibold">{formatMoney(item.amount)}원</span></div><RecordRemoveButton label={`${item.memo || "기록"} 삭제`} onClick={() => save({ ...finance, incomes: finance.incomes.filter((entry) => entry.id !== item.id) })} /></div>)}
   <FieldHint>등록한 내역이 이곳에 표시됩니다.</FieldHint>
 </SectionCard>
 <InstallmentsSection month={month} key={`installments-${month}`} />
 <FixedExpenses month={month} kind="utilities" key={`utilities-${month}`} />
 <div id="fixed-costs" className="scroll-mt-4"><FixedExpenses month={month} key={`fixed-${month}`} /></div>
 {registration === "savings" && <SavingsEditor month={month} onClose={closeRegistration} />}
 {registration === "installment" && <InstallmentEditor month={month} onClose={closeRegistration} />}
 {(registration === "fixed" || registration === "utilities") && <FixedExpenseEditor month={month} kind={registration === "utilities" ? "utilities" : undefined} onClose={closeRegistration} />}
 {registration === "debt" && <DebtRepaymentEditor month={month} today={pocket.today} finance={finance} onSave={save} onClose={closeRegistration} />}
 </div>;
}
export function FinancePage(){const pocket=usePocket();const setting=financeOf(pocket.data);const requestedMonth=useSearchParams().get("month");const month=requestedMonth && isDateKey(requestedMonth + "-01") ? requestedMonth : pocket.today.slice(0,7);return pocket.ready ? <FinanceView initialMonth={month} key={`${month}-${setting.openingDate}-${setting.openingBalance}-${setting.billingDay}-${setting.closingDay}-${setting.billingOffset}`} /> : <PageSkeleton />;}
