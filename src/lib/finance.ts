import { getPeriod, isDateKey, offsetDate, sumExpenses, todayInSeoul } from "./pocket.ts";
import type { PocketData, Period } from "./pocket.ts";

export type MoneyEntry = { id: string; date: string; amount: number; memo: string };
export type PlanEntry = MoneyEntry & { expenseIds?: string[] };
export type SavingsEntry = MoneyEntry & { direction: "deposit" | "withdraw"; fixedExpenseId?: string };
export type Installment = MoneyEntry & { months: number };
export type FixedExpense = MoneyEntry & { kind?: "utilities" | "savings"; endMonth?: string; includeInBudget?: boolean; method?: "cash" | "card"; cadence?: "monthly" | "sessions"; sessionsPerPayment?: number; sessionDates?: string[]; paymentDates?: string[]; sessionIntervalDays?: number; nextSessionDate?: string };
export type Settlement = { count: number; date: string; person?: number };
export type Repayment = { amount: number; date: string };
export type SettlementMethod = "offset" | "cash";
export type Payment = { statement?: boolean; shares?: number[]; cashReceipts?: Repayment[]; nonCashSettlements?: Repayment[]; paidBy?: "self" | "other"; repayments?: Repayment[]; gross: number; split: number; method: "cash" | "card"; settled: boolean; settledDate: string; note?: string; groceries?: boolean; settlements?: Settlement[] };
export type Finance = {
  months: Record<string, { budget: number; groceries: number }>;
  openingBalance: number; openingDate: string; billingDay: number; closingDay?: number; billingOffset?: number;
  incomes: MoneyEntry[]; plans: PlanEntry[]; installments: Installment[];
  payments: Record<string, Payment>;
  fixedExpenses?: FixedExpense[];
  savings?: SavingsEntry[];
  debtRepayments?: MoneyEntry[];
  nettingFrom?: string;
  settlementCardPrepaymentFrom?: string;
  cardBillDiscounts?: Record<string, number>;
  noSpendDates?: string[];
};
export const emptyFinance = (): Finance => ({ months: {}, openingBalance: 0, openingDate: "2000-01-01", billingDay: 15, incomes: [], plans: [], installments: [], payments: {} });
export function isFinance(value: unknown): value is Finance {
  if (!value || typeof value !== "object") return false;
  const data = value as Finance;
  const amount = (value: unknown) => Number.isSafeInteger(value) && Number(value) >= 0 && Number(value) <= 1_000_000_000;
  const entry = (value: MoneyEntry) => value && typeof value.id === "string" && value.id.length <= 100 && isDateKey(value.date) && amount(value.amount) && typeof value.memo === "string" && value.memo.length <= 80;
  return (data.closingDay === undefined || Number.isInteger(data.closingDay) && data.closingDay >= 1 && data.closingDay <= 31) && (data.billingOffset === undefined || Number.isInteger(data.billingOffset) && data.billingOffset >= 0 && data.billingOffset <= 2) && Number.isSafeInteger(data.openingBalance) && Math.abs(data.openingBalance) <= 1_000_000_000 && isDateKey(data.openingDate) && Number.isInteger(data.billingDay) && data.billingDay >= 1 && data.billingDay <= 31
    && !!data.months && typeof data.months === "object" && Object.entries(data.months).every(([month, setting]) => /^\d{4}-\d{2}$/.test(month) && isDateKey(`${month}-01`) && setting && amount(setting.budget) && amount(setting.groceries))
    && Array.isArray(data.incomes) && data.incomes.length <= 10000 && data.incomes.every(entry)
    && (data.nettingFrom === undefined || isDateKey(data.nettingFrom))
    && (data.settlementCardPrepaymentFrom === undefined || isDateKey(data.settlementCardPrepaymentFrom))
    && (data.cardBillDiscounts === undefined || data.cardBillDiscounts !== null && typeof data.cardBillDiscounts === "object" && !Array.isArray(data.cardBillDiscounts) && Object.keys(data.cardBillDiscounts).length <= 1200 && Object.entries(data.cardBillDiscounts).every(([month, value]) => /^\d{4}-\d{2}$/.test(month) && isDateKey(month + "-01") && amount(value)))
    && (data.debtRepayments === undefined || Array.isArray(data.debtRepayments) && data.debtRepayments.length <= 10000 && data.debtRepayments.every((item) => entry(item) && item.amount > 0) && new Set(data.debtRepayments.map((item) => item.id)).size === data.debtRepayments.length)
    && Array.isArray(data.plans) && data.plans.length <= 10000 && data.plans.every((plan) => entry(plan) && (plan.expenseIds === undefined || Array.isArray(plan.expenseIds) && plan.expenseIds.length <= 10000 && plan.expenseIds.every((id) => typeof id === "string" && id.length > 0 && id.length <= 100) && new Set(plan.expenseIds).size === plan.expenseIds.length))
    && new Set(data.plans.flatMap((plan) => plan.expenseIds ?? [])).size === data.plans.reduce((sum, plan) => sum + (plan.expenseIds?.length ?? 0), 0)
    && (data.savings === undefined || Array.isArray(data.savings) && data.savings.length <= 10000 && data.savings.every((item) => entry(item) && ["deposit", "withdraw"].includes(item.direction) && (item.fixedExpenseId === undefined || typeof item.fixedExpenseId === "string" && item.fixedExpenseId.length > 0 && item.fixedExpenseId.length <= 100)))
    && (data.noSpendDates === undefined || Array.isArray(data.noSpendDates) && data.noSpendDates.length <= 10000 && data.noSpendDates.every(isDateKey))
    && Array.isArray(data.installments) && data.installments.length <= 1000 && data.installments.every((item) => entry(item) && Number.isInteger(item.months) && item.months >= 2 && item.months <= 60)
    && (data.fixedExpenses === undefined || Array.isArray(data.fixedExpenses) && data.fixedExpenses.length <= 1000 && data.fixedExpenses.every((item) => entry(item) && (item.kind === undefined || item.kind === "utilities" && item.cadence === "monthly" && item.endMonth === item.date.slice(0, 7) && item.includeInBudget !== true || item.kind === "savings" && item.cadence !== "sessions" && item.method !== "card" && !item.includeInBudget) && (item.method === undefined || ["cash", "card"].includes(item.method)) && (item.cadence === undefined || ["monthly", "sessions"].includes(item.cadence)) && (item.cadence !== "sessions" || Number.isInteger(item.sessionsPerPayment) && item.sessionsPerPayment! >= 1 && item.sessionsPerPayment! <= 100 && Array.isArray(item.sessionDates) && item.sessionDates.length <= 10000 && item.sessionDates.every((date) => isDateKey(date) && date >= item.date) && Array.isArray(item.paymentDates) && item.paymentDates.length >= 1 && item.paymentDates.length <= 10000 && item.paymentDates.every((date) => isDateKey(date) && date >= item.date)) && (item.sessionIntervalDays === undefined || Number.isInteger(item.sessionIntervalDays) && item.sessionIntervalDays >= 1 && item.sessionIntervalDays <= 366) && (item.nextSessionDate === undefined || isDateKey(item.nextSessionDate) && item.nextSessionDate >= item.date) && (item.includeInBudget === undefined || typeof item.includeInBudget === "boolean") && (!item.endMonth || isDateKey(item.endMonth + "-01") && item.endMonth >= item.date.slice(0, 7))))
    && validSavingsLinks(data)
    && (!data.payments || Object.values(data.payments).every((item) => item && validPaymentShares(item)))
    && (!data.payments || Object.values(data.payments).every((item) => item && (item.statement === undefined || typeof item.statement === "boolean") && (!item.statement || item.paidBy === "other" && item.split === 1)))
    && (!data.payments || Object.values(data.payments).every((item) => item && (item.cashReceipts === undefined || Array.isArray(item.cashReceipts) && item.cashReceipts.length <= 100 && item.cashReceipts.every((receipt) => receipt && Number.isSafeInteger(receipt.amount) && receipt.amount > 0 && isDateKey(receipt.date)) && (item.paidBy !== "other" || item.cashReceipts.length === 0) && settlementSummary(item).receivedAmount <= Math.max(0, item.gross - paymentOwnAmount(item)))))
    && (!data.payments || Object.values(data.payments).every((item) => item && (item.nonCashSettlements === undefined || Array.isArray(item.nonCashSettlements) && item.nonCashSettlements.length <= 100 && item.nonCashSettlements.every((record) => record && Number.isSafeInteger(record.amount) && record.amount > 0 && isDateKey(record.date)) && nonCashSettlementAmount(item) + (item.paidBy === "other" ? payableSummary(item).sentAmount : settlementSummary(item).receivedAmount) <= (item.paidBy === "other" ? paymentOwnAmount(item) : Math.max(0, item.gross - paymentOwnAmount(item))))))
    && !!data.payments && typeof data.payments === "object" && Object.values(data.payments).every((item) => item && amount(item.gross) && (item.paidBy === undefined || ["self", "other"].includes(item.paidBy)) && (item.repayments === undefined || Array.isArray(item.repayments) && item.repayments.length <= 100 && item.repayments.every((sent) => Number.isSafeInteger(sent.amount) && sent.amount > 0 && isDateKey(sent.date)) && (item.paidBy !== "other" || item.repayments.reduce((sum, sent) => sum + sent.amount, 0) <= paymentOwnAmount(item))) && Number.isInteger(item.split) && item.split >= 1 && item.split <= 100 && ["cash", "card"].includes(item.method) && (item.groceries === undefined || typeof item.groceries === "boolean") && (item.settlements === undefined || Array.isArray(item.settlements) && item.settlements.length <= 100 && item.settlements.every((receipt) => receipt && Number.isInteger(receipt.count) && receipt.count > 0 && isDateKey(receipt.date)) && (item.paidBy === "other" || item.settlements.reduce((sum,receipt) => sum + receipt.count, 0) <= item.split - 1)) && typeof item.settled === "boolean" && isDateKey(item.settledDate) && (item.note === undefined || typeof item.note === "string" && item.note.length <= 200));
}
// Resolve actual records, so editing/deleting a linked expense updates the result too.
export function planSummary(data: PocketData, plan: PlanEntry, through?: string) {
  const ids = new Set(plan.expenseIds ?? []);
  const expenses = data.expenses.filter((expense) => ids.has(expense.id) && (!through || expense.date <= through));
  const actual = sumExpenses(expenses);
  return { expenses, actual, completed: expenses.length > 0, overSpent: Math.max(0, actual - plan.amount) };
}

export function linkPlanExpenses(data: PocketData, planId: string, expenseIds: string[]): Finance {
  const finance = financeOf(data);
  const validIds = new Set(data.expenses.map((expense) => expense.id));
  const occupied = new Set(finance.plans.filter((plan) => plan.id !== planId).flatMap((plan) => plan.expenseIds ?? []));
  if (!finance.plans.some((plan) => plan.id === planId) || new Set(expenseIds).size !== expenseIds.length || expenseIds.some((id) => !validIds.has(id) || occupied.has(id))) {
    throw new Error("INVALID_PLAN_EXPENSE_LINKS");
  }
  return { ...finance, plans: finance.plans.map((plan) => plan.id === planId ? { ...plan, expenseIds: [...expenseIds] } : plan) };
}

export function paymentOwnAmount(payment: Pick<Payment, "gross" | "split" | "shares">) {
  return payment.shares?.[0] ?? Math.ceil(payment.gross / payment.split);
}
export function equalPaymentShares(gross: number, split: number) {
  const own = Math.ceil(gross / split);
  const rest = gross - own;
  return [own, ...Array.from({length: split - 1}, (_, index) => Math.floor(rest * (index + 1) / (split - 1)) - Math.floor(rest * index / (split - 1)))];
}
export function validPaymentShares(payment: Payment) {
  if (payment.settlements !== undefined && !Array.isArray(payment.settlements)) return false;
  if (payment.shares === undefined) return !payment.settlements?.some((receipt) => !receipt || receipt.person !== undefined);
  const shares = payment.shares;
  if (!(payment.gross > 0) || !Array.isArray(shares) || shares.length !== payment.split || shares.length < 2 || shares.length > 100 || !shares.every((amount) => Number.isSafeInteger(amount) && amount >= 0 && amount <= 100_000_000) || shares.reduce((sum, amount) => sum + amount, 0) !== payment.gross) return false;
  const receipts = payment.settlements ?? [];
  return Array.isArray(receipts) && receipts.every((receipt) => receipt && Number.isInteger(receipt.person) && receipt.person! > 0 && receipt.person! < shares.length && shares[receipt.person!] > 0 && receipt.count === 1) && new Set(receipts.map((receipt) => receipt.person)).size === receipts.length;
}
export function settlementAmounts(payment: Payment, ownAmount = paymentOwnAmount(payment)) {
  const people = payment.split - 1, total = Math.max(0, payment.gross - ownAmount);
  let count = 0;
  const records = settlementRecords(payment).map((receipt) => {
    const amount = payment.shares ? payment.shares[receipt.person ?? -1] ?? 0 : people > 0 ? Math.floor(total * (count + receipt.count) / people) - Math.floor(total * count / people) : 0;
    count += receipt.count;
    return {...receipt, amount};
  });
  return [...records, ...(payment.paidBy !== "other" ? payment.cashReceipts ?? [] : []).map((receipt) => ({ ...receipt, count: 0 }))];
}

export function resizeCashReceipts(payment: Payment, amount: number, date: string): Repayment[] {
  return resizeRepayments({ ...payment, paidBy: "other", repayments: payment.cashReceipts }, amount, date);
}
export function settlementRecords(payment: Payment): Settlement[] {
  if (payment.paidBy === "other") return [];
  if (payment.shares) return payment.settlements ?? (payment.settled ? payment.shares.flatMap((amount, person) => person > 0 && amount > 0 ? [{count:1, person, date:payment.settledDate}] : []) : []);
  return payment.settlements ?? (payment.settled && payment.split > 1 ? [{ count: payment.split - 1, date: payment.settledDate }] : []);
}
export function resizeSettlements(payment: Payment, count: number, date: string): Settlement[] {
  let remaining = count;
  const result: Settlement[] = [];
  for (const receipt of settlementRecords(payment)) {
    const take = Math.min(remaining, receipt.count);
    if (take > 0) result.push({ ...receipt, count: take });
    remaining -= take;
  }
  if (remaining > 0) result.push({ count: remaining, date });
  return result;
}
export function settlementSummary(payment: Payment, ownAmount = paymentOwnAmount(payment), through?: string, offsetAmount = 0) {
  if (payment.paidBy === "other") return { people: 0, count: 0, total: 0, receivedAmount: 0, outstanding: 0 };
  const people = payment.shares ? payment.shares.slice(1).filter((amount) => amount > 0).length : payment.split - 1;
  const total = Math.max(0, payment.gross - ownAmount);
  let count = 0, receivedAmount = 0;
  for (const receipt of settlementAmounts(payment, ownAmount)) {
    if (!through || receipt.date <= through) { count += receipt.count; receivedAmount += receipt.amount; }
  }
  return { people, count, total, receivedAmount, outstanding: Math.max(0, total - receivedAmount - nonCashSettlementAmount(payment, through) - offsetAmount) };
}
export function nonCashSettlementAmount(payment: Payment, through?: string) {
  return (Array.isArray(payment.nonCashSettlements) ? payment.nonCashSettlements : []).filter((record) => record && (!through || record.date <= through)).reduce((sum, record) => sum + record.amount, 0);
}
export function repaymentRecords(payment: Payment): Repayment[] {
  return payment.paidBy === "other" ? payment.repayments ?? [] : [];
}
export function payableSummary(payment: Payment, ownAmount = paymentOwnAmount(payment), through?: string, offsetAmount = 0) {
  const total = payment.paidBy === "other" ? ownAmount : 0;
  const sentAmount = repaymentRecords(payment).filter((sent) => !through || sent.date <= through).reduce((sum, sent) => sum + sent.amount, 0);
  return { total, sentAmount, outstanding: Math.max(0, total - sentAmount - nonCashSettlementAmount(payment, through) - offsetAmount) };
}
export function resizeRepayments(payment: Payment, amount: number, date: string): Repayment[] {
  let remaining = amount;
  const records: Repayment[] = [];
  for (const sent of repaymentRecords(payment)) {
    const take = Math.min(remaining, sent.amount);
    if (take > 0) records.push({ ...sent, amount: take });
    remaining -= take;
  }
  if (remaining > 0) records.push({ amount: remaining, date });
  return records;
}
export function unsettledExpenses(data: PocketData, category = "전체") {
  const payments = financeOf(data).payments;
  const { offsets } = settlementNetting(data, todayInSeoul().slice(0, 7));
  return data.expenses.filter((expense) => (category === "전체" || expense.category === category) && payments[expense.id] && settlementSummary(payments[expense.id], expense.amount, undefined, offsets[expense.id]).outstanding > 0).sort((a,b) => b.date.localeCompare(a.date));
}
export const financeOf = (data: PocketData): Finance => ({ ...emptyFinance(), ...data.finance });

export function settlementNetting(data: PocketData, month: string, through = getPeriod("monthly", data.weekStartsOn, month + "-01").end) {
  const finance = financeOf(data), start = month + "-01";
  const receivables: { expense: PocketData["expenses"][number]; amount: number }[] = [];
  const payables: typeof receivables = [];
  for (const expense of [...data.expenses].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))) {
    const payment = finance.payments[expense.id];
    if (!payment || expense.date > through) continue;
    if (payment.paidBy === "other" && (expense.date < start || payment.statement)) {
      const amount = payableSummary(payment, expense.amount, through).outstanding;
      if (amount > 0) payables.push({ expense, amount });
    } else if (expense.date < start) {
      const amount = settlementSummary(payment, expense.amount, through).outstanding;
      if (amount > 0) receivables.push({ expense, amount });
    }
  }
  const receivable = receivables.reduce((sum, item) => sum + item.amount, 0), payable = payables.reduce((sum, item) => sum + item.amount, 0);
  const statements = payables.filter(({ expense }) => finance.payments[expense.id].statement);
  const statementTotal = statements.reduce((sum, item) => sum + item.amount, 0);
  const matched = finance.nettingFrom && finance.nettingFrom <= through ? Math.min(receivable, statementTotal) : 0, offsets: Record<string, number> = {};
  for (const list of [receivables, statements]) {
    let remaining = matched;
    for (const item of list) { const amount = Math.min(remaining, item.amount); offsets[item.expense.id] = amount; remaining -= amount; }
  }
  return { receivables, payables, receivable, payable, matched, offsets, netReceivable: Math.max(0, receivable - matched), netPayable: Math.max(0, payable - matched) };
}

export function addSettlementPayable(data: PocketData, entry: MoneyEntry): PocketData {
  const finance = financeOf(data), existing = data.expenses.find((item) => item.id === entry.id), previous = finance.payments[entry.id];
  if (!isDateKey(entry.date) || !Number.isSafeInteger(entry.amount) || entry.amount < 0 || entry.amount > 100_000_000 || !entry.id || existing && !previous?.statement || entry.memo.length > 80 || !entry.amount && !existing || previous && payableSummary(previous, existing?.amount).sentAmount + nonCashSettlementAmount(previous) > entry.amount) throw new Error("INVALID_SETTLEMENT_STATEMENT");
  const category = data.categories.includes("데이트") ? "데이트" : data.categories.includes("기타") ? "기타" : data.categories[0];
  if (!entry.amount) return { ...data, expenses: data.expenses.filter((item) => item.id !== entry.id) };
  const expense = { ...entry, memo: entry.memo || "상대 정산표", category: existing?.category ?? category };
  return { ...data, isDemo: false, expenses: existing ? data.expenses.map((item) => item.id === entry.id ? expense : item) : [expense, ...data.expenses], finance: { ...finance, nettingFrom: finance.nettingFrom && finance.nettingFrom < entry.date ? finance.nettingFrom : entry.date, payments: { ...finance.payments, [entry.id]: { statement: true, gross: entry.amount, split: 1, paidBy: "other", method: "cash", settled: existing?.amount === entry.amount ? previous?.settled ?? false : false, settledDate: previous?.settled ? previous.settledDate : entry.date, repayments: previous?.repayments, nonCashSettlements: previous?.nonCashSettlements } } } };
}

export function recordNetSettlement(data: PocketData, direction: "received" | "sent", amount: number, date: string): PocketData {
  if (!isDateKey(date) || !Number.isSafeInteger(amount) || amount <= 0) throw new Error("INVALID_NET_SETTLEMENT");
  const original = financeOf(data);
  const finance = { ...original, nettingFrom: original.nettingFrom && original.nettingFrom < date ? original.nettingFrom : date };
  const net = settlementNetting({ ...data, finance }, date.slice(0, 7), date);
  if (amount > (direction === "received" ? net.netReceivable : net.netPayable)) throw new Error("SETTLEMENT_EXCEEDS_BALANCE");
  const payments = { ...finance.payments };
  let remaining = amount;
  for (const item of direction === "received" ? net.receivables : net.payables) {
    const portion = Math.min(remaining, item.amount - (net.offsets[item.expense.id] ?? 0));
    if (portion <= 0) continue;
    const payment = payments[item.expense.id];
    payments[item.expense.id] = direction === "received"
      ? { ...payment, settlements: settlementRecords(payment), settled: false, cashReceipts: resizeCashReceipts(payment, (payment.cashReceipts ?? []).reduce((sum, item) => sum + item.amount, 0) + portion, date) }
      : { ...payment, repayments: resizeRepayments(payment, payableSummary(payment, item.expense.amount).sentAmount + portion, date) };
    remaining -= portion;
  }
  return { ...data, finance: { ...finance, payments } };
}

export function setPayableCompleted(data: PocketData, expenseId: string, completed: boolean, date: string, method: SettlementMethod = "cash"): PocketData {
  const finance = financeOf(data), expense = data.expenses.find((item) => item.id === expenseId), payment = finance.payments[expenseId];
  if (!expense || payment?.paidBy !== "other" || !isDateKey(date) || date < expense.date) throw new Error("INVALID_PAYABLE_STATUS");
  const nonCashSettlements = !completed ? [] : method === "offset" ? [...(payment.nonCashSettlements ?? []), ...(payableSummary(payment, expense.amount).outstanding > 0 ? [{ date, amount: payableSummary(payment, expense.amount).outstanding }] : [])] : payment.nonCashSettlements;
  const repayments = completed && method === "offset" ? payment.repayments : resizeRepayments(payment, completed ? Math.max(0, expense.amount - nonCashSettlementAmount(payment)) : 0, date);
  return { ...data, finance: { ...finance, payments: { ...finance.payments, [expenseId]: { ...payment, settled: completed, settledDate: date, repayments, nonCashSettlements } } } };
}

export function removeSettlementPayable(data: PocketData, expenseId: string): PocketData {
  const finance = financeOf(data);
  if (!data.expenses.some((item) => item.id === expenseId) || finance.payments[expenseId]?.paidBy !== "other") throw new Error("INVALID_PAYABLE_DELETE");
  const payments = { ...finance.payments }; delete payments[expenseId];
  return { ...data, expenses: data.expenses.filter((item) => item.id !== expenseId), finance: { ...finance, payments } };
}

export function saveSettlementStatement(data: PocketData, entry: MoneyEntry, completed?: boolean, method: SettlementMethod = "cash"): PocketData {
  const finance = financeOf(data), existing = finance.payments[entry.id];
  const nextData = completed === false && existing ? setPayableCompleted(data, entry.id, false, entry.date) : data;
  const next = addSettlementPayable(nextData, entry);
  return completed === true ? setPayableCompleted(next, entry.id, true, entry.date, method) : next;
}

export function completeNetSettlement(data: PocketData, month: string, date: string, method: SettlementMethod = "offset", direction?: "received" | "sent"): PocketData {
  if (!isDateKey(date) || !["offset", "cash"].includes(method)) throw new Error("INVALID_SETTLEMENT_DATE");
  const finance = financeOf(data), net = settlementNetting(data, month, date);
  if (!direction && net.netReceivable > 0 && net.netPayable > 0) throw new Error("SETTLEMENT_DIRECTION_REQUIRED");
  const selected = direction ?? (net.netReceivable > 0 ? "received" : "sent");
  const outstanding = selected === "received" ? net.netReceivable : net.netPayable;
  let next = method === "cash" && outstanding > 0 ? recordNetSettlement(data, selected, outstanding, date) : { ...data, finance: { ...finance, nettingFrom: finance.nettingFrom && finance.nettingFrom < date ? finance.nettingFrom : date } };
  const nextFinance = financeOf(next), payments = { ...nextFinance.payments };
  if (method === "offset") {
    let remaining = outstanding;
    for (const item of selected === "received" ? net.receivables : net.payables) {
      const amount = Math.min(remaining, item.amount - (net.offsets[item.expense.id] ?? 0));
      if (amount <= 0) continue;
      const payment = payments[item.expense.id];
      payments[item.expense.id] = { ...payment, settlements: settlementRecords(payment), nonCashSettlements: [...(payment.nonCashSettlements ?? []), { amount, date }] };
      remaining -= amount;
    }
  }
  for (const { expense, amount } of net.payables) {
    if (selected !== "sent" && amount > (net.offsets[expense.id] ?? 0)) continue;
    payments[expense.id] = { ...payments[expense.id], settled: true, settledDate: payments[expense.id].settled ? payments[expense.id].settledDate : date };
  }
  next = { ...next, finance: { ...nextFinance, payments } };
  return next;
}

export function settlementCarryover(data: PocketData, month: string) {
  const start = month + "-01", end = getPeriod("monthly", data.weekStartsOn, start).end;
  const entries: { expense: PocketData["expenses"][number]; direction: "receivable" | "payable"; amount: number }[] = [];
  const finance = financeOf(data), payments = finance.payments;
  const netting = settlementNetting(data, month);
  for (const expense of data.expenses) {
    const payment = payments[expense.id];
    if (!payment) continue;
    if (expense.date > end || expense.date >= start && !payment.statement) continue;
    const direction = payment.paidBy === "other" ? "payable" : "receivable";
    const raw = direction === "payable" ? payableSummary(payment, expense.amount, end).outstanding : settlementSummary(payment, expense.amount, end).outstanding;
    const amount = Math.max(0, raw - (netting.offsets[expense.id] ?? 0));
    if (amount > 0) entries.push({ expense, direction, amount });
  }
  entries.sort((a, b) => a.expense.date.localeCompare(b.expense.date));
  return { entries,
    receivable: entries.filter((entry) => entry.direction === "receivable").reduce((sum, entry) => sum + entry.amount, 0),
    payable: entries.filter((entry) => entry.direction === "payable").reduce((sum, entry) => sum + entry.amount, 0),
  };
}
export function monthDays(month: string) { return Number(getPeriod("monthly", 1, `${month}-01`).end.slice(8)); }
export function monthSettings(data: PocketData, month: string) {
  return financeOf(data).months[month] ?? { budget: 0, groceries: 0 };
}
export function changeSessionStart(item: FixedExpense, date: string): FixedExpense {
  if (!isDateKey(date)) throw new Error("INVALID_SESSION_START");
  const paymentDates = [...(item.paymentDates ?? [])];
  if (paymentDates[0] === item.date) paymentDates[0] = date;
  if (paymentDates.some((paid) => paid < date) || (item.sessionDates ?? []).some((attended) => attended < date)) {
    throw new Error("SESSION_START_AFTER_RECORDS");
  }
  return { ...item, date, paymentDates, ...(item.nextSessionDate && item.nextSessionDate < date ? { nextSessionDate: date } : {}) };
}
export function changeSessionRecordDate(item: FixedExpense, kind: "paymentDates" | "sessionDates", index: number, date: string): FixedExpense {
  const dates = item[kind] ?? [];
  if (!isDateKey(date) || !Number.isInteger(index) || index < 0 || index >= dates.length) throw new Error("INVALID_SESSION_RECORD");
  if (kind === "paymentDates" && index === 0 && dates[0] === item.date) return changeSessionStart(item, date);
  if (date < item.date) throw new Error("SESSION_RECORD_BEFORE_START");
  return { ...item, [kind]: dates.map((previous, at) => at === index ? date : previous) };
}
export function fixedDueDate(item: FixedExpense, month: string) {
  if (item.cadence === "sessions") return (item.paymentDates ?? []).find((date) => date.slice(0, 7) === month) ?? null;
  if (month < item.date.slice(0, 7) || item.endMonth && month > item.endMonth) return null;
  return month + "-" + String(Math.min(Number(item.date.slice(8)), monthDays(month))).padStart(2, "0");
}
export function canLinkFixedSaving(item: FixedExpense, date: string) {
  return item.kind === "savings" && item.cadence !== "sessions" && item.method !== "card" && !item.includeInBudget && fixedDueDate(item, date.slice(0, 7)) !== null;
}
export function fixedSavingForMonth(finance: Finance, item: FixedExpense, month: string) {
  if (!canLinkFixedSaving(item, month + "-01")) return undefined;
  return (finance.savings ?? []).find((saving) => saving.direction === "deposit" && saving.fixedExpenseId === item.id && saving.date.slice(0, 7) === month);
}
export function validSavingsLinks(finance: Finance) {
  const used = new Set<string>();
  return (finance.savings ?? []).every((saving) => {
    if (saving.fixedExpenseId === undefined) return true;
    const item = (finance.fixedExpenses ?? []).find((fixed) => fixed.id === saving.fixedExpenseId);
    const key = `${saving.fixedExpenseId}:${saving.date.slice(0, 7)}`;
    if (saving.direction !== "deposit" || !item || !canLinkFixedSaving(item, saving.date) || used.has(key)) return false;
    used.add(key);
    return true;
  });
}
export function linkFixedSaving(finance: Finance, savingsId: string, fixedExpenseId?: string): Finance {
  if (!(finance.savings ?? []).some((entry) => entry.id === savingsId)) throw new Error("SAVINGS_NOT_FOUND");
  const next = { ...finance, savings: (finance.savings ?? []).map((entry) => entry.id === savingsId ? { ...entry, fixedExpenseId: fixedExpenseId || undefined } : entry) };
  if (!validSavingsLinks(next)) throw new Error("INVALID_SAVINGS_LINK");
  return next;
}
export function completeFixedSaving(finance: Finance, fixedId: string, month: string, record: { date: string; amount: number; memo?: string; savingsId?: string }): Finance {
  const item = (finance.fixedExpenses ?? []).find((entry) => entry.id === fixedId);
  if (!item || !isDateKey(record.date) || record.date.slice(0, 7) !== month || !canLinkFixedSaving(item, record.date) || !Number.isSafeInteger(record.amount) || record.amount < 1 || record.amount > 100_000_000) throw new Error("INVALID_SAVINGS_PAYMENT");
  const paid = fixedSavingForMonth(finance, item, month);
  const existing = record.savingsId ? (finance.savings ?? []).find((entry) => entry.id === record.savingsId) : paid;
  if (record.savingsId && !existing || paid && existing?.id !== paid.id) throw new Error("ALREADY_PAID_OR_MISSING_RECORD");
  if (existing && (existing.direction !== "deposit" || existing.date.slice(0, 7) !== month || existing.fixedExpenseId && existing.fixedExpenseId !== item.id)) throw new Error("INVALID_SAVINGS_RECORD");
  const saving: SavingsEntry = { id: existing?.id ?? crypto.randomUUID(), date: existing?.date && record.savingsId ? existing.date : record.date, amount: existing && record.savingsId ? existing.amount : record.amount, memo: record.memo ?? existing?.memo ?? item.memo, direction: "deposit", fixedExpenseId: item.id };
  const next = { ...finance, savings: existing ? (finance.savings ?? []).map((entry) => entry.id === existing.id ? saving : entry) : [...(finance.savings ?? []), saving] };
  if (!validSavingsLinks(next)) throw new Error("INVALID_SAVINGS_LINK");
  return next;
}
export function fixedTotal(data: PocketData, start: string, end: string, budgetOnly = false, method?: "cash" | "card") {
  const finance = financeOf(data);
  const monthIndex = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));
  return (finance.fixedExpenses ?? []).filter((item) => item.kind !== "savings" && (!budgetOnly || item.includeInBudget) && (!method || (item.method ?? "cash") === method)).reduce((sum, item) => {
    if (item.cadence === "sessions") return sum + (item.paymentDates ?? []).filter((date) => date >= start && date <= end).length * item.amount;
    const first = item.date.slice(0, 7) > start.slice(0, 7) ? item.date.slice(0, 7) : start.slice(0, 7);
    const last = item.endMonth && item.endMonth < end.slice(0, 7) ? item.endMonth : end.slice(0, 7);
    if (first > last) return sum;
    let count = monthIndex(last) - monthIndex(first) + 1;
    if (fixedDueDate(item, first)! < start) count--;
    if (fixedDueDate(item, last)! > end) count--;
    return sum + Math.max(0, count) * item.amount;
  }, 0);
}
export function allocatedBudget(data: PocketData, period: Period) {
  const total = monthSettings(data, period.start.slice(0, 7)).budget;
  const days = monthDays(period.start.slice(0, 7));
  if (period.mode === "monthly") return total;
  return Math.floor(total * Number(period.end.slice(8)) / days) - Math.floor(total * (Number(period.start.slice(8)) - 1) / days);
}
export function foodBudgetSummary(data: PocketData, period: Period, asOf?: string) {
  const month = period.start.slice(0, 7);
  const rate = monthSettings(data, month).groceries;
  const finance = financeOf(data);
  const food = data.expenses.filter((expense) => finance.payments[expense.id]?.groceries === true);
  const allocation = (start: string, end: string) => Math.floor(rate * Number(end.slice(8)) / 7) - Math.floor(rate * (Number(start.slice(8)) - 1) / 7);
  const base = allocation(period.start, period.end);
  // Carry only the food envelope's actual remainder. The shared pool's
  // unspent general allowance must never become a food carryover.
  function calculate(scope: Period, foodCarry: number) {
    const total = financeSummary(data, scope, asOf && period.start > asOf ? asOf : undefined);
    const totalBase = allocatedBudget(data, scope);
    const foodBase = allocation(scope.start, scope.end);
    const ownDebt = Math.max(0, -foodCarry);
    const ownCarry = Math.max(0, foodCarry);
    const proportionalBase = totalBase > 0 ? Math.floor(Math.min(total.budget, totalBase) * Math.min(foodBase, totalBase) / totalBase) : 0;
    const proportionalCut = Math.max(0, foodBase - proportionalBase);
    // Food's own debt is already part of the total overspend. Apply the
    // larger restriction, rather than subtracting that same debt twice.
    const signedBudget = Math.min(total.budget, foodBase + ownCarry - Math.max(ownDebt, proportionalCut));
    const budget = Math.max(0, signedBudget);
    const spent = sumExpenses(food.filter((expense) => expense.date >= scope.start && expense.date <= scope.end));
    return { budget, spent, balance: signedBudget - spent, total, ownDebt, ownCarry, proportionalCut };
  }
  let carry = 0;
  if (period.mode === "weekly" && (!asOf || period.start <= asOf)) {
    let cursor = month + "-01";
    while (cursor < period.start) {
      const previous = getPeriod("weekly", data.weekStartsOn, cursor);
      carry = calculate(previous, carry).balance;
      cursor = offsetDate(previous.end, 1);
    }
  }
  const current = calculate(period, carry);
  const { budget, spent, total } = current;
  const carried = Math.max(0, base - budget);
  const carriedIn = Math.max(0, budget - base);
  const borrowed = Math.max(0, spent - budget);
  const remaining = budget - spent;
  const nextDate = offsetDate(period.end, 1);
  const nextPeriod = nextDate.slice(0, 7) === month && period.mode === "weekly" && (!asOf || period.start <= asOf) ? getPeriod("weekly", data.weekStartsOn, nextDate) : null;
  const nextBase = nextPeriod ? allocation(nextPeriod.start, nextPeriod.end) : null;
  const nextBudget = nextPeriod ? calculate(nextPeriod, current.balance).budget : null;
  const nextAdjustment = nextBudget !== null ? nextBudget - nextBase! : 0;
  return { configured: rate > 0, base, carriedIn, nextBase, nextAdjustment, budget, spent, carried, borrowed, remaining, nextBudget, nextPeriod,
    foodDebt: current.ownDebt, foodCarry: current.ownCarry, proportionalCut: current.proportionalCut,
    nextFoodCarry: Math.max(0, current.balance), nextFoodDebt: Math.max(0, -current.balance),
    generalBudget: total.budget - budget, generalRemaining: total.remaining - remaining };
}
export function financeSummary(data: PocketData, period: Period, asOf?: string) {
  const month = period.start.slice(0, 7);
  const total = monthSettings(data, month).budget;
  const priorSpent = sumExpenses(data.expenses.filter((expense) => expense.date >= `${month}-01` && expense.date < period.start));
  const priorFixed = fixedTotal(data, month + "-01", period.start, true) - fixedTotal(data, period.start, period.start, true);
  const priorAllocation = Math.floor(total * (Number(period.start.slice(8)) - 1) / monthDays(month));
  let priorDebt = 0;
  for (const [previousMonth, setting] of Object.entries(financeOf(data).months).filter(([key]) => key < month).sort(([a],[b]) => a.localeCompare(b))) {
    const spentBefore = sumExpenses(data.expenses.filter((expense) => expense.date.slice(0,7) === previousMonth));
    priorDebt = Math.max(0, priorDebt + spentBefore + fixedTotal(data, previousMonth + "-01", getPeriod("monthly", 1, previousMonth + "-01").end, true) - setting.budget);
  }
  const future = Boolean(asOf && period.start > asOf);
  const carried = future ? 0 : period.mode === "weekly" ? Math.max(0, priorDebt + priorSpent + priorFixed - priorAllocation) : priorDebt;
  const carriedIn = !future && period.mode === "weekly" ? Math.max(0, priorAllocation - priorDebt - priorSpent - priorFixed) : 0;
  const baseBudget = allocatedBudget(data, period);
  const budget = Math.max(0, baseBudget + carriedIn - carried);
  const regularSpent = sumExpenses(data.expenses.filter((expense) => expense.date >= period.start && expense.date <= period.end));
  const fixedSpent = fixedTotal(data, period.start, period.end);
  const spent = regularSpent + fixedTotal(data, period.start, period.end, true);
  const remaining = budget - spent;
  const reserved = financeOf(data).plans.filter((plan) => plan.date >= period.start && plan.date <= period.end && !planSummary(data, plan, period.end).completed).reduce((sum, plan) => sum + plan.amount, 0);
  return { baseBudget, carriedIn, regularSpent, fixedSpent, budget, spent, remaining, carried, reserved, usedPercent: budget ? Math.round(spent / budget * 100) : spent ? 100 : 0, dailyAvailable: Math.max(0, Math.floor((remaining - reserved) / period.remainingDays)), dailyAverage: Math.floor(spent / period.elapsedDays) };
}
export function dailySpendingAllowance(data: PocketData, date: string, asOf?: string) {
  const week = getPeriod("weekly", data.weekStartsOn, date);
  const { budget } = financeSummary(data, week, asOf);
  const spent = sumExpenses(data.expenses.filter((expense) => expense.date >= week.start && expense.date <= date));
  const fixed = fixedTotal(data, week.start, date, true);
  const reserved = financeOf(data).plans
    .filter((plan) => plan.date >= date && plan.date <= week.end && !planSummary(data, plan, date).completed)
    .reduce((sum, plan) => sum + plan.amount, 0);
  const remaining = budget - spent - fixed;
  const daily = dailyBudgetStatus(data, date, asOf);
  const available = Math.max(0, daily.allowance - daily.spent);
  return { available, remaining, reserved, days: week.remainingDays };
}

export function dailyBudgetStatus(data: PocketData, date: string, asOf?: string) {
  const week = getPeriod("weekly", data.weekStartsOn, date);
  const { budget } = financeSummary(data, week, asOf);
  const spentBefore = sumExpenses(data.expenses.filter((expense) => expense.date >= week.start && expense.date < date))
    + fixedTotal(data, week.start, offsetDate(date, -1), true);
  // Establish the allowance before this day's expenses complete their plans.
  const beforeToday = { ...data, expenses: data.expenses.filter((expense) => expense.date < date) };
  const pending = financeOf(data).plans.filter((plan) => plan.date >= date && plan.date <= week.end && !planSummary(beforeToday, plan).completed);
  const reserved = pending.reduce((sum, plan) => sum + plan.amount, 0);
  const todayPlans = pending.filter((plan) => plan.date === date).reduce((sum, plan) => sum + plan.amount, 0);
  const allowance = Math.min(Math.max(0, budget - spentBefore), Math.max(0, Math.floor((budget - spentBefore - reserved) / week.remainingDays)) + todayPlans);
  const spent = sumExpenses(data.expenses.filter((expense) => expense.date === date)) + fixedTotal(data, date, date, true);
  return { allowance, spent, overSpent: Math.max(0, spent - allowance) };
}

export function nextMonth(month: string, offset = 1) { return new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)) - 1 + offset, 1)).toISOString().slice(0, 7); }
export function installmentDue(item: Installment, month: string) {
  const index = (Number(month.slice(0, 4)) - Number(item.date.slice(0, 4))) * 12 + Number(month.slice(5)) - Number(item.date.slice(5, 7));
  return index >= 0 && index < item.months ? Math.floor(item.amount * (index + 1) / item.months) - Math.floor(item.amount * index / item.months) : 0;
}
export function installmentSummary(item: Installment, month: string) {
  const firstMonth = item.date.slice(0, 7);
  const index = (Number(month.slice(0, 4)) - Number(firstMonth.slice(0, 4))) * 12 + Number(month.slice(5)) - Number(firstMonth.slice(5));
  const elapsed = Math.max(0, Math.min(item.months, index + 1));
  const allocated = Math.floor(item.amount * elapsed / item.months);
  return {
    firstMonth, lastMonth: nextMonth(firstMonth, item.months - 1),
    status: index < 0 ? "upcoming" as const : index >= item.months ? "completed" as const : "active" as const,
    round: index >= 0 && index < item.months ? index + 1 : null,
    due: installmentDue(item, month), remainingMonths: item.months - elapsed,
    remainingAmount: item.amount - allocated,
  };
}
export function cardPaymentDate(finance: Finance, chargeDate: string) {
  const closingMonth = nextMonth(chargeDate.slice(0, 7), Number(chargeDate.slice(8)) > (finance.closingDay ?? 31) ? 1 : 0);
  const month = nextMonth(closingMonth, finance.billingOffset ?? 1);
  return month + "-" + String(Math.min(finance.billingDay, monthDays(month))).padStart(2, "0");
}
export function cardUsagePeriod(finance: Finance, paymentMonth: string) {
  const month = nextMonth(paymentMonth, -(finance.billingOffset ?? 1));
  const previousMonth = nextMonth(month, -1), day = finance.closingDay ?? 31;
  const end = month + "-" + String(Math.min(day, monthDays(month))).padStart(2, "0");
  const previousEnd = previousMonth + "-" + String(Math.min(day, monthDays(previousMonth))).padStart(2, "0");
  return { start: offsetDate(previousEnd, 1), end };
}
export function cardBillSummary(data: PocketData, month: string, asOf = todayInSeoul()) {
  const flow = cashFlow(data, month, asOf);
  return { month, usage: cardUsagePeriod(financeOf(data), month), spending: flow.dueThisMonth - flow.fixedCardMonth, fixed: flow.fixedCardMonth, installments: flow.installmentMonth, discount: flow.cardDiscountMonth, prepaid: flow.cardPrepaidMonth, total: flow.dueThisMonth + flow.installmentMonth - flow.cardDiscountMonth - flow.cardPrepaidMonth, received: flow.cardSettlements };
}
export function settlementCardPrepayments(data: PocketData, through = todayInSeoul()) {
  const finance = financeOf(data), from = finance.settlementCardPrepaymentFrom;
  if (!from) return [];
  return data.expenses.flatMap((expense) => {
    const payment = finance.payments[expense.id];
    if (payment?.method !== "card" || payment.paidBy === "other") return [];
    const originalDue = cardPaymentDate(finance, expense.date);
    return settlementAmounts(payment, expense.amount).filter((entry) => entry.date >= from && entry.date <= through).map((entry) => {
      const receiptMonth = entry.date.slice(0, 7);
      const dueDay = receiptMonth + "-" + String(Math.min(finance.billingDay, monthDays(receiptMonth))).padStart(2, "0");
      const nextDueMonth = nextMonth(receiptMonth, entry.date <= dueDay ? 0 : 1);
      return { expenseId: expense.id, date: entry.date, amount: entry.amount, month: originalDue >= entry.date ? originalDue.slice(0, 7) : nextDueMonth };
    });
  }).sort((a, b) => a.date.localeCompare(b.date));
}
function cardPrepaymentCredits(data: PocketData, month: string, asOf: string) {
  const end = getPeriod("monthly", 1, month + "-01").end;
  const records = settlementCardPrepayments(data, asOf < end ? asOf : end);
  const credits: { month: string; amount: number }[] = [];
  let current = records.map((entry) => entry.month).sort()[0], balance = 0;
  while (current && current <= month) {
    balance += records.filter((entry) => entry.month === current).reduce((sum, entry) => sum + entry.amount, 0);
    const outlook = monthlyOutlook(data, current, asOf);
    const capacity = Math.max(0, outlook.card + outlook.fixedCard + outlook.installments - (financeOf(data).cardBillDiscounts?.[current] ?? 0));
    const amount = Math.min(balance, capacity);
    if (amount > 0) credits.push({ month: current, amount });
    balance -= amount;
    current = nextMonth(current);
  }
  return { records, credits };
}
export function sessionSchedule(item: FixedExpense, asOf = todayInSeoul()) {
  const attended = [...new Set((item.sessionDates ?? []).filter((date) => date <= asOf))].sort();
  const gaps = attended.slice(-4).slice(1).map((date, index) => Math.round((Date.parse(date) - Date.parse(attended.slice(-4)[index])) / 86400000));
  const inferred = gaps.length > 0 && gaps.every((gap) => gap === gaps[0] && gap > 0 && gap <= 366) ? gaps[0] : null;
  const interval = item.sessionIntervalDays ?? inferred;
  if (!interval) return { interval: null, next: null, remaining: (item.paymentDates?.length ?? 0) * (item.sessionsPerPayment ?? 4) - attended.length };
  const last = attended.at(-1);
  let next = item.nextSessionDate ?? (last ? offsetDate(last, interval) : item.date);
  const minimum = last && last >= asOf ? offsetDate(last, 1) : asOf;
  if (next < minimum) next = offsetDate(next, Math.ceil((Date.parse(minimum) - Date.parse(next)) / 86400000 / interval) * interval);
  return { interval, next, remaining: Math.max(0, (item.paymentDates?.length ?? 0) * (item.sessionsPerPayment ?? 4) - (item.sessionDates ?? []).filter((date) => date <= asOf).length) };
}
export function sessionRecordDate(item: FixedExpense, kind: "paymentDates" | "sessionDates", asOf = todayInSeoul()) {
  const schedule = sessionSchedule(item, asOf);
  if (!schedule.interval || !schedule.next) return asOf;
  if (kind === "paymentDates") return offsetDate(schedule.next, schedule.remaining * schedule.interval);
  const last = [...(item.sessionDates ?? [])].filter((date) => date <= asOf).sort().at(-1);
  return item.nextSessionDate && (!last || item.nextSessionDate > last) ? item.nextSessionDate : last ? offsetDate(last, schedule.interval) : item.date;
}
export function recordSession(item: FixedExpense, kind: "paymentDates" | "sessionDates", date: string, asOf = todayInSeoul()): FixedExpense {
  if (item.cadence !== "sessions" || !isDateKey(date) || date < item.date || item.endMonth && date.slice(0, 7) > item.endMonth || kind === "sessionDates" && date > asOf) throw new Error("INVALID_SESSION_RECORD");
  const dates = item[kind] ?? [];
  if (dates.includes(date)) return item;
  return { ...item, [kind]: [...dates, date].sort() };
}
export function homeFixedReminders(finance: Finance, today: string) {
  const until = offsetDate(today, 7);
  return (finance.fixedExpenses ?? []).flatMap<{ item: FixedExpense; date: string; kind: "savings" | "session" }>((item) => {
    if (item.date > until || item.endMonth && item.endMonth < today.slice(0, 7)) return [];
    if (item.kind === "savings") {
      const date = fixedDueDate(item, today.slice(0, 7));
      return date && date <= until && !fixedSavingForMonth(finance, item, today.slice(0, 7)) ? [{ item, date, kind: "savings" as const }] : [];
    }
    if (item.cadence !== "sessions" || !sessionSchedule(item, today).interval) return [];
    const date = sessionRecordDate(item, "sessionDates", today);
    return date <= until && (!item.endMonth || date.slice(0, 7) <= item.endMonth) ? [{ item, date, kind: "session" as const }] : [];
  }).sort((a, b) => a.date.localeCompare(b.date));
}
export function sessionForecast(item: FixedExpense, start: string, end: string, asOf = todayInSeoul()) {
  if (item.cadence !== "sessions" || end < asOf) return [];
  const schedule = sessionSchedule(item, asOf);
  if (!schedule.interval || !schedule.next) return [];
  const finish = item.endMonth && item.endMonth < end.slice(0, 7) ? getPeriod("monthly", 1, item.endMonth + "-01").end : end;
  const lessons = Math.floor((Date.parse(finish) - Date.parse(schedule.next)) / 86400000 / schedule.interval) + 1;
  const dates: string[] = [];
  for (let index = schedule.remaining; index < lessons; index += item.sessionsPerPayment ?? 4) {
    const date = offsetDate(schedule.next, index * schedule.interval);
    if (date >= start && date >= item.date) dates.push(date);
  }
  return dates;
}
export function expectedSessionTotal(data: PocketData, start: string, end: string, asOf = todayInSeoul(), method?: "cash" | "card") {
  return (financeOf(data).fixedExpenses ?? []).filter((item) => !method || (item.method ?? "cash") === method).reduce((sum, item) => sum + sessionForecast(item, start, end, asOf).length * item.amount, 0);
}
export function fixedCharges(item: FixedExpense, start: string, end: string) {
  if (item.cadence === "sessions") return (item.paymentDates ?? []).filter((date) => date >= start && date <= end);
  const dates: string[] = [];
  let month = item.date.slice(0, 7) > start.slice(0, 7) ? item.date.slice(0, 7) : start.slice(0, 7);
  const last = item.endMonth && item.endMonth < end.slice(0, 7) ? item.endMonth : end.slice(0, 7);
  while (month <= last) {
    const date = fixedDueDate(item, month);
    if (date && date >= start && date <= end) dates.push(date);
    month = nextMonth(month);
  }
  return dates;
}
export function fixedOutflowsForMonth(data: PocketData, month: string, asOf = todayInSeoul(), fromDate?: string) {
  const finance = financeOf(data);
  const end = getPeriod("monthly", 1, month + "-01").end;
  return (finance.fixedExpenses ?? []).filter((item) => item.kind !== "savings").flatMap((item) => {
    const method = item.method ?? "cash";
    const start = method === "card" ? nextMonth(month, -3) + "-01" : month + "-01";
    const inMonth = (date: string) => {
      const due = method === "card" ? cardPaymentDate(finance, date) : date;
      return due.slice(0, 7) === month && (!fromDate || due >= fromDate);
    };
    const actual = fixedCharges(item, start, end).filter((date) => inMonth(date) && !(fromDate && method === "cash" && (item.cadence === "sessions" || item.kind === "utilities") && date <= asOf)).length * item.amount;
    const expected = sessionForecast(item, start, end, asOf).filter(inMonth).length * item.amount;
    return actual + expected > 0 ? [{ id: item.id, memo: item.memo, method, amount: actual + expected, expected }] : [];
  });
}
export function monthlyOutlook(data: PocketData, month: string, asOf = todayInSeoul()) {
  const finance = financeOf(data);
  const recorded = data.expenses.filter((expense) => expense.date.slice(0, 7) === month && expense.date <= asOf);
  const cards = data.expenses.filter((expense) => {
    const payment = finance.payments[expense.id];
    const due = cardPaymentDate(finance, expense.date);
    return payment?.method === "card" && payment.paidBy !== "other" && due.slice(0, 7) === month;
  });
  const card = cards.reduce((sum, expense) => sum + finance.payments[expense.id].gross, 0);
  const end = getPeriod("monthly", data.weekStartsOn, month + "-01").end;
  const through = asOf < end ? asOf : end;
  const cardSettlements = cards.reduce((sum, expense) => sum + settlementSummary(finance.payments[expense.id], expense.amount, through).receivedAmount, 0);
  const fixedEntries = fixedOutflowsForMonth(data, month, asOf);
  const fixedCash = fixedEntries.filter((entry) => entry.method === "cash").reduce((sum, entry) => sum + entry.amount, 0);
  const fixedCard = fixedEntries.filter((entry) => entry.method === "card").reduce((sum, entry) => sum + entry.amount, 0);
  const installmentDate = month + "-" + String(Math.min(finance.billingDay, monthDays(month))).padStart(2, "0");
  const installments = finance.installments.reduce((sum, item) => sum + installmentDue(item, month), 0);
  const pendingCard = cards.filter((expense) => cardPaymentDate(finance, expense.date) >= asOf).reduce((sum, expense) => sum + finance.payments[expense.id].gross, 0);
  const pendingFixed = fixedOutflowsForMonth(data, month, asOf, asOf).reduce((sum, item) => sum + item.amount, 0);
  const pending = pendingCard + pendingFixed + (installmentDate >= asOf ? installments : 0);
  return { consumed: sumExpenses(recorded), count: recorded.length, card, cardSettlements, fixedEntries, fixedCash, fixedCard, installments, pending };
}
export function cashFlow(data: PocketData, month: string, asOf = todayInSeoul()) {
  const finance = financeOf(data);
  const end = getPeriod("monthly", 1, `${month}-01`).end;
  const backwards = end < finance.openingDate;
  // openingBalance is the balance at the START of openingDate.
  // Reverse only movements after the selected month-end and before that day.
  const rangeStart = backwards ? offsetDate(end, 1) : finance.openingDate;
  const rangeEnd = backwards ? offsetDate(finance.openingDate, -1) : end;
  const inRange = (date: string) => date >= rangeStart && date <= rangeEnd;
  let cashOut = 0, cashMonth = 0, cardOut = 0, received = 0, receivable = 0, installments = 0, dueThisMonth = 0, futureCard = 0, installmentOutstanding = 0;
  let cardSettlements = 0, receivedMonth = 0, payable = 0, repaymentOut = 0, repaidMonth = 0;
  for (const expense of data.expenses) {
    const payment = finance.payments[expense.id];
    const gross = payment?.gross ?? expense.amount;
    if (payment?.paidBy === "other") {
      if (expense.date <= end) payable += payableSummary(payment, expense.amount, end).outstanding;
      for (const sent of repaymentRecords(payment)) {
        if (inRange(sent.date)) repaymentOut += sent.amount;
        if (sent.date.slice(0, 7) === month) repaidMonth += sent.amount;
      }
      continue;
    }
    const dueDate = cardPaymentDate(finance, expense.date);
    if (payment?.method === "card") { if (expense.date <= end && dueDate > end) futureCard += gross; if (inRange(dueDate)) cardOut += gross; if (dueDate.slice(0, 7) === month) dueThisMonth += gross; }
    else {
      if (inRange(expense.date)) cashOut += gross;
      if (expense.date.slice(0, 7) === month) cashMonth += gross;
    }
    if (payment) {
      for (const receipt of settlementAmounts(payment, expense.amount)) {
        if (inRange(receipt.date)) received += receipt.amount;
        if (receipt.date.slice(0, 7) === month) receivedMonth += receipt.amount;
      }
      if (expense.date <= end) receivable += settlementSummary(payment, expense.amount, end).outstanding;
      if (expense.date <= end && payment.method === "card" && dueDate.slice(0, 7) === month) {
        cardSettlements += settlementSummary(payment, expense.amount, end).receivedAmount;
      }
    }
  }
  const netting = settlementNetting(data, month);
  receivable = Math.max(0, receivable - netting.matched);
  payable = Math.max(0, payable - netting.matched);
  const cardBill = dueThisMonth - cardSettlements;
  let fixedCardOut = 0;
  for (const item of finance.fixedExpenses ?? []) {
    if (item.method !== "card") continue;
    const chargeStart = nextMonth(backwards ? month : finance.openingDate.slice(0, 7), -3) + "-01";
    const chargeEnd = rangeEnd > end ? rangeEnd : end;
    for (const chargeDate of [...fixedCharges(item, chargeStart, chargeEnd), ...sessionForecast(item, chargeStart, chargeEnd, asOf)]) {
      const dueDate = cardPaymentDate(finance, chargeDate);
      if (inRange(dueDate)) { cardOut += item.amount; fixedCardOut += item.amount; }
      if (dueDate.slice(0, 7) === month) dueThisMonth += item.amount;
      if (chargeDate <= end && dueDate > end) futureCard += item.amount;
    }
  }
  for (const item of finance.installments) {
    for (let index = 0; index < item.months; index++) {
      const dueMonth = nextMonth(item.date.slice(0, 7), index);
      const date = `${dueMonth}-${String(Math.min(finance.billingDay, monthDays(dueMonth))).padStart(2, "0")}`;
      if (inRange(date)) installments += installmentDue(item, dueMonth);
      if (date > end) installmentOutstanding += installmentDue(item, dueMonth);
    }
  }
  const income = finance.incomes.filter((entry) => inRange(entry.date)).reduce((sum, entry) => sum + entry.amount, 0);
  const installmentMonth = finance.installments.reduce((sum, item) => sum + installmentDue(item, month), 0);
  const cardDiscountMonth = Math.min(finance.cardBillDiscounts?.[month] ?? 0, dueThisMonth + installmentMonth);
  const discounts = Object.entries(finance.cardBillDiscounts ?? {}).map(([paymentMonth, amount]) => {
    const outlook = monthlyOutlook(data, paymentMonth, asOf);
    const date = paymentMonth + "-" + String(Math.min(finance.billingDay, monthDays(paymentMonth))).padStart(2, "0");
    return { date, amount: Math.min(amount, outlook.card + outlook.fixedCard + outlook.installments) };
  });
  const cardDiscountApplied = discounts.filter((entry) => inRange(entry.date)).reduce((sum, entry) => sum + entry.amount, 0);
  const futureCardDiscount = discounts.filter((entry) => entry.date > end).reduce((sum, entry) => sum + entry.amount, 0);
  const prepaymentPeriod = backwards ? rangeEnd.slice(0, 7) : month;
  const prepaymentThrough = backwards && rangeEnd < asOf ? rangeEnd : asOf;
  const prepayments = cardPrepaymentCredits(data, prepaymentPeriod, prepaymentThrough);
  const cardPrepaymentMonth = prepayments.records.filter((entry) => entry.date.startsWith(month)).reduce((sum, entry) => sum + entry.amount, 0);
  const cardPrepaymentOut = prepayments.records.filter((entry) => inRange(entry.date)).reduce((sum, entry) => sum + entry.amount, 0);
  const cardPrepaidMonth = prepayments.credits.find((entry) => entry.month === month)?.amount ?? 0;
  const prepaidApplied = prepayments.credits.filter((entry) => inRange(entry.month + "-" + String(Math.min(finance.billingDay, monthDays(entry.month))).padStart(2, "0"))).reduce((sum, entry) => sum + entry.amount, 0);
  const planned = finance.plans.filter((entry) => entry.date.slice(0, 7) === month && !planSummary(data, entry, end).completed).reduce((sum, entry) => sum + entry.amount, 0);
  const monthSpent = sumExpenses(data.expenses.filter((expense) => expense.date.slice(0,7) === month));
  const expectedSessionsMonth = expectedSessionTotal(data, month + "-01", end, asOf);
  const expectedSessionsCashOut = expectedSessionTotal(data, rangeStart, rangeEnd, asOf, "cash");
  const fixedMonth = fixedTotal(data, month + "-01", end) + expectedSessionsMonth;
  const fixedCashMonth = fixedTotal(data, month + "-01", end, false, "cash") + expectedSessionTotal(data, month + "-01", end, asOf, "cash");
  const fixedMonthEntries = fixedOutflowsForMonth(data, month, asOf);
  const fixedCardMonth = fixedMonthEntries.filter((item) => item.method === "card").reduce((sum, item) => sum + item.amount, 0);
  const debtRepaymentMonth = (finance.debtRepayments ?? []).filter((entry) => entry.date.slice(0, 7) === month).reduce((sum, entry) => sum + entry.amount, 0);
  const debtRepaymentOut = (finance.debtRepayments ?? []).filter((entry) => inRange(entry.date)).reduce((sum, entry) => sum + entry.amount, 0);
  const outflowMonth = cashMonth + dueThisMonth + fixedCashMonth + installmentMonth + repaidMonth + debtRepaymentMonth + cardPrepaymentMonth - cardPrepaidMonth - cardDiscountMonth;
  const fixedCashOut = fixedTotal(data, rangeStart, rangeEnd, false, "cash") + expectedSessionsCashOut;
  const fixedOut = fixedCashOut + fixedCardOut;
  const livingRemaining = monthSettings(data, month).budget - monthSpent - planned - fixedTotal(data, month + "-01", end, true);
  const savings = finance.savings ?? [];
  const savedMonth = savings.filter((item) => item.date.slice(0,7) === month && item.direction === "deposit").reduce((sum,item) => sum + item.amount, 0);
  const withdrawnMonth = savings.filter((item) => item.date.slice(0,7) === month && item.direction === "withdraw").reduce((sum,item) => sum + item.amount, 0);
  const savingsBalance = savings.filter((item) => item.date <= end).reduce((sum,item) => sum + (item.direction === "deposit" ? item.amount : -item.amount), 0);
  const recurringSavings = (finance.fixedExpenses ?? []).filter((item) => item.kind === "savings");
  const pendingSavingDates = (item: FixedExpense, start: string, finish: string) => fixedCharges(item, start, finish).filter((date) => !fixedSavingForMonth(finance, item, date.slice(0, 7)));
  const scheduledSavingsOut = recurringSavings.reduce((sum, item) => sum + pendingSavingDates(item, rangeStart, rangeEnd).length * item.amount, 0);
  const plannedSavingsMonth = recurringSavings.reduce((sum, item) => sum + pendingSavingDates(item, month + "-01", end).length * item.amount, 0);
  const savingsTransfer = savings.filter((item) => inRange(item.date)).reduce((sum,item) => sum + (item.direction === "deposit" ? item.amount : -item.amount), 0) + scheduledSavingsOut;
  const netMovement = income + received - cashOut - cardOut - installments - fixedCashOut - savingsTransfer - repaymentOut - debtRepaymentOut - cardPrepaymentOut + prepaidApplied + cardDiscountApplied;
  const balance = finance.openingBalance + (backwards ? -netMovement : netMovement);
  const incomeMonth = finance.incomes.filter((entry) => entry.date.slice(0, 7) === month).reduce((sum, entry) => sum + entry.amount, 0);
  const savingsMonthTransfer = savedMonth - withdrawnMonth + plannedSavingsMonth;
  const monthOpeningBalance = balance - incomeMonth - receivedMonth + outflowMonth + savingsMonthTransfer;
  const balanceAfterReceivables = balance + receivable;
  const shortfallAfterReceivables = Math.max(0, -balanceAfterReceivables);
  const heldAsOfMonth = prepayments.records.filter((entry) => entry.date <= end).reduce((sum, entry) => sum + entry.amount, 0) - prepayments.credits.filter((entry) => entry.month <= month).reduce((sum, entry) => sum + entry.amount, 0);
  const availableBalance = balance - Math.max(0, futureCard + installmentOutstanding - heldAsOfMonth - futureCardDiscount) - planned - payable;
  return { cardDiscountMonth, cardDiscountApplied, cardPrepaymentMonth, cardPrepaymentOut, cardPrepaidMonth, prepaidApplied, debtRepaymentMonth, debtRepaymentOut, monthOpeningBalance, incomeMonth, receivedMonth, savingsMonthTransfer, outflowMonth, cashMonth, fixedCardMonth, fixedMonthEntries, expectedSessionsMonth, expectedSessionsCashOut, savedMonth, withdrawnMonth, savingsBalance, savingsTransfer, scheduledSavingsOut, plannedSavingsMonth, fixedCashMonth, fixedCashOut, fixedCardOut, fixedMonth, fixedOut, monthSpent, availableBalance, installmentOutstanding, futureCard, balance, balanceAfterReceivables, shortfallAfterReceivables, income, cashOut, cardOut, received, receivable, payable, repaymentOut, repaidMonth, installmentMonth, cardBill, cardSettlements, dueThisMonth, planned, recommendedLimit: Math.max(0, Math.min(livingRemaining, availableBalance)) };
}
