"use client";

import { SectionCard } from "@/components/ui/section-card";
import { Plus, Settings2 } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { PeriodPicker } from "@/components/ui/period-picker";

import { SpendingBreakdown } from "@/components/pages/analysis-page";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { InfoPopover } from "@/components/ui/info-popover";
import { MoneyRow } from "@/components/ui/money-row";
import { SettlementCarryover } from "@/components/pages/settlement-carryover";
import { SavingsSection } from "@/components/pages/savings-section";
import { InstallmentsSection } from "@/components/pages/installments-section";
import { FixedExpenses } from "@/components/pages/fixed-expenses";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { usePocket } from "@/components/providers/pocket-provider";
import { DateField, FieldLabel, FieldHint, TextField, SelectField } from "@/components/ui/form-field";
import { RecordRemoveButton } from "@/components/ui/record-remove-button";
import { PillButton } from "@/components/ui/pill-button";
import { ScreenTitle, PageSkeleton } from "@/components/ui/screen-title";
import { financeOf, cashFlow, installmentDue, nextMonth, settlementCarryover } from "@/lib/finance";
import type { Finance } from "@/lib/finance";
import { formatMoney, isDateKey, parseAmount, validAmount } from "@/lib/pocket";
function FinanceView({ initialMonth }: { initialMonth: string }) {
 const pocket = usePocket(); const finance = financeOf(pocket.data);
 const [month,setMonth] = useState(initialMonth);
 const [date,setDate] = useState(pocket.today); const [amount,setAmount] = useState(""); const [memo,setMemo] = useState("");
 const [balance,setBalance] = useState(String(finance.openingBalance)); const [openingDate,setOpeningDate] = useState(finance.openingDate === "2000-01-01" ? pocket.today : finance.openingDate);
 const [billingDay,setBillingDay] = useState(String(finance.billingDay)); const [closingDay,setClosingDay] = useState(String(finance.closingDay ?? 31)); const [billingOffset,setBillingOffset] = useState(String(finance.billingOffset ?? 1));
 const [registerOpen, setRegisterOpen] = useState(false);
 const [settingsOpen, setSettingsOpen] = useState(false);
 const flow = cashFlow(pocket.data,month);
 const pending = settlementCarryover(pocket.data, month);
 const shortfall = Math.max(0, -(flow.balance + pending.receivable));
 const followingMonth = nextMonth(month);
 const nextInstallment = finance.installments.reduce((sum, item) => sum + installmentDue(item, followingMonth), 0);
 function save(next: Finance) { pocket.saveFinance(next); }
 return <div className="flex w-full min-w-0 max-w-content flex-col gap-6"><ScreenTitle title="지출 분석·현금 흐름" subtitle="선택한 달의 수입과 지출" action={<IconButton label="현금·카드 설정" onClick={() => setSettingsOpen(true)}><Settings2 /></IconButton>} />
    <PeriodPicker date={month + "-01"} onChange={(date) => setMonth(date.slice(0, 7))} />
 <section className="flex flex-col gap-4 rounded-xl border border-black-010 p-4">
   <dl>
     <MoneyRow label="이달 수입" amount={finance.incomes.filter((entry) => entry.date.slice(0, 7) === month).reduce((sum, entry) => sum + entry.amount, 0)} />
     <MoneyRow label={<span className="font-semibold text-black-100">이달 소비</span>} amount={flow.consumptionMonth} />
     <MoneyRow label="카드값" amount={flow.dueThisMonth - flow.fixedCardMonth} note={flow.cardSettlements > 0 ? `받은 정산 ${formatMoney(flow.cardSettlements)}원` : undefined} />
     <MoneyRow label="받을 정산" amount={pending.receivable} nested />
     {flow.cashMonth > 0 && <MoneyRow label="현금 지출" amount={flow.cashMonth} />}
     <MoneyRow label={<span className="inline-flex items-center">고정비용<InfoPopover label="고정비용 내역">
       <p className="font-semibold text-black-100">고정비용</p>
       <dl>{flow.fixedMonthEntries.map((entry) => <MoneyRow key={entry.id} label={<span>{entry.memo}<span className="ml-1 text-xs">{entry.method === "card" ? "카드" : "현금"}{entry.expected > 0 ? " · 예상" : ""}</span></span>} amount={entry.amount} />)}</dl>
       {!flow.fixedMonthEntries.length && <p>등록된 내역이 없습니다.</p>}
     </InfoPopover></span>} amount={flow.fixedCashMonth + flow.fixedCardMonth} />
     <MoneyRow label="현금" amount={flow.fixedCashMonth} nested />
     <MoneyRow label="카드" amount={flow.fixedCardMonth} nested />
   </dl>
   <div><h3 className="text-sm font-semibold">할부</h3><dl>
     <MoneyRow label="이달" amount={flow.installmentMonth} nested />
     <MoneyRow label="다음 달" amount={nextInstallment} nested />
     <MoneyRow label="남은 원금" amount={flow.installmentOutstanding} nested />
   </dl></div>
   {flow.repaidMonth > 0 && <dl><MoneyRow label="보낸 정산" amount={flow.repaidMonth} /></dl>}
   {flow.monthOpeningBalance !== 0 && <dl className="border-t border-black-010"><MoneyRow label={flow.monthOpeningBalance < 0 ? "전월 부족액" : "전월 잔액"} amount={Math.abs(flow.monthOpeningBalance)} /></dl>}
   <div className="flex flex-col gap-2 border-t border-black-010 pt-4">
     <div className="flex items-center"><h2 className="text-sm font-semibold">{Number(month.slice(5))}월 월말 예상 현금 잔액</h2><InfoPopover label="현금 잔액 내역"><dl>
       <MoneyRow label="전월말 현금 잔액" amount={flow.monthOpeningBalance} />
       <MoneyRow label="이달 수입" amount={flow.incomeMonth} />
       <MoneyRow label="이달 받은 정산" amount={flow.receivedMonth} />
       <MoneyRow label="이달 출금" amount={-flow.consumptionMonth} />
       <MoneyRow label="이달 순저축" amount={-flow.savingsMonthTransfer} />
       <MoneyRow label="월말 예상 현금 잔액" amount={flow.balance} />
     </dl></InfoPopover></div>
     {finance.openingDate === "2000-01-01" ? <p className="text-xs text-red-2">제목 옆 설정 아이콘에서 시작 잔액과 기준일을 먼저 저장해주세요.</p> : <>
       <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><p className={"font-numbers text-3xl " + (flow.balance < 0 ? "text-red-2" : "text-black-100")}>{formatMoney(flow.balance)}원</p><span className="font-numbers text-xs text-black-030">미수금 {formatMoney(pending.receivable)}원</span></div>
       {flow.balance < 0 && pending.receivable > 0 && <p className="text-xs text-black-030">미수금 제외 금액 <span className="font-numbers font-semibold">{formatMoney(shortfall)}원</span></p>}
     </>}
   </div>
 </section>
 <SettlementCarryover month={month} />
 <SpendingBreakdown month={month} />
 <div id="savings" className="scroll-mt-4"><SavingsSection month={month} /></div>
 <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
 <DialogContent><DialogHeader><DialogTitle>현금·카드 설정</DialogTitle><DialogDescription>현금 잔액의 시작일과 카드 출금 기준을 설정해요.</DialogDescription></DialogHeader>
 <form className="pocket-dialog-scroll flex flex-col gap-3" onSubmit={(event)=>{event.preventDefault();save({...finance,openingBalance:Number(balance),openingDate,billingDay:Number(billingDay),closingDay:Number(closingDay),billingOffset:Number(billingOffset)});setSettingsOpen(false);}}>
 <FieldLabel htmlFor="opening-date">현금 계산 시작일</FieldLabel><DateField id="opening-date" required value={openingDate} onValueChange={(value) => setOpeningDate(value)} /><FieldLabel htmlFor="opening-balance">시작일의 현금 잔액</FieldLabel><TextField id="opening-balance" type="number" min={-1000000000} max={1000000000} required value={balance} onChange={(event)=>setBalance(event.target.value)} />
 <FieldLabel htmlFor="closing-day">카드 이용 마감일 (말일은 31)</FieldLabel><TextField id="closing-day" type="number" required min={1} max={31} value={closingDay} onChange={(event)=>setClosingDay(event.target.value)} /><FieldLabel htmlFor="billing-offset">마감 월로부터 출금 월</FieldLabel><SelectField id="billing-offset" value={billingOffset} options={[{value:"0",label:"마감한 당월"},{value:"1",label:"다음 달"},{value:"2",label:"다다음 달"}]} onChange={(event)=>setBillingOffset(event.target.value)} /><FieldLabel htmlFor="billing-day">카드 결제일</FieldLabel><TextField id="billing-day" type="number" required min={1} max={31} value={billingDay} onChange={(event)=>setBillingDay(event.target.value)} /><FieldHint>예: 마감일 31 · 다음 달 · 결제일 15 → 전월 1일~말일 사용분이 이번 달 15일에 출금됩니다. 이 화면의 잔액은 월말까지 등록된 예정 수입·출금을 포함한 예상치입니다.</FieldHint><PillButton type="submit">기준 저장</PillButton></form></DialogContent></Dialog>
 <Dialog open={registerOpen} onOpenChange={setRegisterOpen}>
   <DialogContent>
     <DialogHeader><DialogTitle>수입 등록</DialogTitle><DialogDescription>날짜와 금액을 입력해주세요.</DialogDescription></DialogHeader>
 <form className="pocket-dialog-scroll flex flex-col gap-3" onSubmit={(event)=>{event.preventDefault(); const parsed=parseAmount(amount); if(!validAmount(parsed)||!isDateKey(date))return; const item={id:crypto.randomUUID(),date,amount:parsed,memo};save({...finance,incomes:[...finance.incomes,item]});setAmount("");setMemo("");setRegisterOpen(false);}}><FieldLabel htmlFor="finance-date">예정·발생 날짜</FieldLabel><DateField id="finance-date" required value={date} onValueChange={setDate} /><FieldLabel htmlFor="finance-amount">금액</FieldLabel><TextField id="finance-amount" required inputMode="numeric" value={amount} onChange={(event)=>setAmount(event.target.value.replace(/\D/g,""))} /><FieldLabel htmlFor="finance-memo">내용·메모</FieldLabel><TextField id="finance-memo" maxLength={80} value={memo} onChange={(event)=>setMemo(event.target.value)} /><PillButton type="submit">등록</PillButton></form>
   </DialogContent>
 </Dialog>
 <SectionCard title="수입" collapsible summary={{ label: "이달 수입", amount: finance.incomes.filter((item) => item.date.startsWith(month)).reduce((sum, item) => sum + item.amount, 0) }} action={<IconButton label="수입 등록" onClick={() => setRegisterOpen(true)}><Plus /></IconButton>}>
   {finance.incomes.filter((item) => item.date.startsWith(month)).map((item) => <div key={item.id} className="flex items-center justify-between gap-2 border-t border-black-010 py-3"><div className="flex min-w-0 flex-col gap-1"><span className="text-xs text-black-030">{item.date}</span><span className="break-words text-sm">{item.memo || "내용 없음"}</span><span className="font-numbers text-base font-semibold">{formatMoney(item.amount)}원</span></div><RecordRemoveButton label={`${item.memo || "기록"} 삭제`} onClick={() => save({ ...finance, incomes: finance.incomes.filter((entry) => entry.id !== item.id) })} /></div>)}
   <FieldHint>등록한 내역이 이곳에 표시됩니다.</FieldHint>
 </SectionCard>
 <InstallmentsSection month={month} />
 <FixedExpenses month={month} kind="utilities" key={`utilities-${month}`} />
 <div id="fixed-costs" className="scroll-mt-4"><FixedExpenses month={month} /></div>
 </div>;
}
export function FinancePage(){const pocket=usePocket();const setting=financeOf(pocket.data);const requestedMonth=useSearchParams().get("month");const month=requestedMonth && isDateKey(requestedMonth + "-01") ? requestedMonth : pocket.today.slice(0,7);return pocket.ready ? <FinanceView initialMonth={month} key={`${month}-${setting.openingDate}-${setting.openingBalance}-${setting.billingDay}-${setting.closingDay}-${setting.billingOffset}`} /> : <PageSkeleton />;}
