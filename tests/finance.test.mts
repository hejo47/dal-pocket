import assert from "node:assert/strict";
import test from "node:test";
import { calculateMoneyExpression } from "../src/lib/money-calculator.ts";
import { createDemoData, getCalendarMonth, getPeriod, offsetDate, isPocketData } from "../src/lib/pocket.ts";
import { allocatedBudget, cashFlow, dailySpendingAllowance, settlementSummary, unsettledExpenses, resizeSettlements, fixedDueDate, fixedTotal, foodBudgetSummary, emptyFinance, financeSummary, installmentDue, isFinance, monthSettings, planSummary, linkPlanExpenses, dailyBudgetStatus, payableSummary, resizeRepayments, changeSessionStart, installmentSummary, changeSessionRecordDate, settlementCarryover, linkFixedSaving, fixedSavingForMonth, completeFixedSaving, monthlyOutlook, fixedOutflowsForMonth, paymentOwnAmount, equalPaymentShares, validPaymentShares, settlementNetting, addSettlementPayable, recordNetSettlement, saveSettlementStatement, setPayableCompleted, removeSettlementPayable, completeNetSettlement, sessionSchedule, sessionForecast, expectedSessionTotal, sessionRecordDate, recordSession, homeFixedReminders, cardBillSummary, cardUsagePeriod, cardPaymentDate, settlementCardPrepayments } from "../src/lib/finance.ts";
function markGroceries(value: ReturnType<typeof data>, ids: string[]) {
  for (const id of ids) {
    const expense = value.expenses.find((item) => item.id === id)!;
    value.finance!.payments[id] = { gross: expense.amount, split: 1, method: "cash", settled: false, settledDate: expense.date, groceries: true };
  }
}
function data() { const value = createDemoData("2026-11-02"); value.expenses=[]; value.isDemo=false; value.finance={...emptyFinance(),months:{"2026-11":{budget:300000,groceries:30000}}}; return value; }
test("월별 하나의 예산을 모든 짧은 주에 배분해도 합계가 동일하다",()=>{const value=data();const month=getCalendarMonth("2026-11",1,[]);assert.equal(month.weeks.reduce((sum,week)=>sum+allocatedBudget(value,week.period),0),300000);assert.equal(allocatedBudget(value,getPeriod("weekly",1,"2026-11-01")),10000);assert.equal(monthSettings(value,"2026-10").budget,0);});
test("주 경계 이동이 월초 하루짜리 주를 건너뛰지 않는다",()=>{const october=getPeriod("weekly",1,"2026-10-31");const first=getPeriod("weekly",1,offsetDate(october.end,1));assert.equal(first.start,"2026-11-01");assert.equal(first.end,"2026-11-01");assert.equal(getPeriod("weekly",1,offsetDate(first.end,1)).start,"2026-11-02");});
test("초과 지출만 다음 주에서 차감하며 월 전체 예산은 중복 차감하지 않는다",()=>{const value=data();value.expenses=[{id:"expense",date:"2026-11-01",amount:20000,category:"식비",memo:""}];const summary=financeSummary(value,getPeriod("weekly",1,"2026-11-02"));assert.equal(summary.carried,10000);assert.equal(summary.budget,60000);assert.equal(financeSummary(value,getPeriod("monthly",1,"2026-11-02")).remaining,280000);});
test("할부 원금은 개월별 원 단위 반올림 오차 없이 배분된다",()=>{const item={id:"i",date:"2026-11-01",amount:100001,memo:"",months:3};assert.equal(["2026-11","2026-12","2027-01"].reduce((sum,month)=>sum+installmentDue(item,month),0),100001);assert.equal(installmentDue(item,"2027-02"),0);});
test("카드 원래 결제액은 다음 달 출금, 받은 정산은 수입, 할부는 현금만 차감한다",()=>{const value=data();const finance=value.finance!;finance.openingBalance=100000;finance.openingDate="2026-10-01";finance.incomes=[{id:"income",date:"2026-11-01",amount:50000,memo:""}];finance.installments=[{id:"i",date:"2026-11-01",amount:30000,months:3,memo:""}];value.expenses=[{id:"e",date:"2026-10-10",amount:20000,category:"식비",memo:""}];finance.payments.e={gross:60000,split:3,method:"card",settled:true,settledDate:"2026-11-05"};const flow=cashFlow(value,"2026-11");assert.equal(flow.cardOut,60000);assert.equal(flow.received,40000);assert.equal(flow.balance,120000);assert.equal(flow.installmentMonth,10000);assert.equal(financeSummary(value,getPeriod("monthly",1,"2026-11-02")).spent,0);assert.ok(isFinance(finance));});
test("약속 예상액은 실제 소비와 구분해 하루 사용 가능액에서 확보한다",()=>{const value=data();value.finance!.plans=[{id:"p",date:"2026-11-04",amount:20000,memo:"약속"}];const summary=financeSummary(value,getPeriod("weekly",1,"2026-11-02"));assert.equal(summary.spent,0);assert.equal(summary.reserved,20000);assert.equal(summary.dailyAvailable,Math.floor(60000/7));});

test("사용자 카드 마감일 다음날 사용액은 다음 이용 기간으로 넘어간다",()=>{const value=data();value.finance!.openingBalance=100000;value.finance!.openingDate="2026-11-01";value.finance!.closingDay=14;value.finance!.billingDay=28;value.finance!.billingOffset=0;value.expenses=[{id:"before",date:"2026-11-14",amount:10000,category:"식비",memo:""},{id:"after",date:"2026-11-15",amount:20000,category:"식비",memo:""}];for(const expense of value.expenses)value.finance!.payments[expense.id]={gross:expense.amount,split:1,method:"card",settled:false,settledDate:expense.date};const flow=cashFlow(value,"2026-11");assert.equal(flow.cardOut,10000);assert.equal(flow.futureCard,20000);assert.equal(flow.balance,90000);});

test("고정 지출은 매월 반복하고 짧은 달은 말일에 적용한다",()=>{const item={id:"fixed",date:"2026-01-31",amount:50000,memo:"통신비",endMonth:"2026-03"};assert.equal(fixedDueDate(item,"2026-02"),"2026-02-28");assert.equal(fixedDueDate(item,"2026-04"),null);const value=data();value.finance!.fixedExpenses=[item];assert.equal(fixedTotal(value,"2026-01-01","2026-03-31"),150000);assert.equal(fixedTotal(value,"2026-02-01","2026-02-27"),0);});
test("고정 지출은 별도 합계와 현금에만 반영하고 생활 예산에서 제외한다",()=>{const value=data();value.finance!.openingDate="2026-11-01";value.finance!.openingBalance=100000;value.finance!.fixedExpenses=[{id:"fixed",date:"2026-11-05",amount:30000,memo:"월세",includeInBudget:false}];const summary=financeSummary(value,getPeriod("monthly",1,"2026-11-02"));assert.equal(summary.regularSpent,0);assert.equal(summary.fixedSpent,30000);assert.equal(summary.spent,0);assert.equal(summary.remaining,300000);assert.equal(cashFlow(value,"2026-11").balance,70000);assert.ok(isFinance(value.finance));});

test("전체 초과분을 식비 비율로 배분하고 월 마지막 주는 다음 주를 숨긴다",()=>{const value=data();value.finance!.months["2026-11"].groceries=70000;value.expenses=[{id:"f0",date:"2026-11-01",amount:10000,category:"식비",memo:""},{id:"f1",date:"2026-11-03",amount:90000,category:"식비",memo:""}];markGroceries(value,["f0","f1"]);const current=foodBudgetSummary(value,getPeriod("weekly",1,"2026-11-03"));assert.equal(current.borrowed,20000);assert.equal(current.nextBudget,50000);assert.equal(foodBudgetSummary(value,getPeriod("weekly",1,"2026-11-09")).budget,50000);assert.equal(foodBudgetSummary(value,getPeriod("weekly",1,"2026-11-30")).nextPeriod,null);});

test("주별 미사용액은 전체 예산과 식비에 가산하되 월 총액은 늘리지 않는다",()=>{const value=data();value.finance!.months["2026-11"].groceries=70000;const period=getPeriod("weekly",1,"2026-11-02");const summary=financeSummary(value,period);assert.equal(summary.carriedIn,10000);assert.equal(summary.budget,80000);const food=foodBudgetSummary(value,period);assert.equal(food.carriedIn,10000);assert.equal(food.nextBase,70000);assert.equal(food.nextBudget,150000);assert.equal(financeSummary(value,getPeriod("monthly",1,"2026-11-02")).budget,300000);assert.equal(foodBudgetSummary(value,getPeriod("weekly",1,"2026-11-30")).nextPeriod,null);});

test("카드 고정비는 이용 월의 고정 합계와 다음 결제일 출금으로 구분한다",()=>{const value=data();value.finance!.openingDate="2026-11-01";value.finance!.openingBalance=100000;value.finance!.fixedExpenses=[{id:"card-fixed",date:"2026-11-05",endMonth:"2026-11",amount:30000,memo:"구독",method:"card"}];const november=cashFlow(value,"2026-11");assert.equal(november.fixedMonth,30000);assert.equal(november.balance,100000);assert.equal(november.futureCard,30000);const december=cashFlow(value,"2026-12");assert.equal(december.fixedMonth,0);assert.equal(december.cardOut,30000);assert.equal(december.fixedCardOut,30000);assert.equal(december.balance,70000);});
test("4회 선불 학원비는 수강 주기로 예상 재결제를 계산하고 실제 결제 시 중복하지 않는다",()=>{const value=data();value.finance!.openingDate="2026-11-01";value.finance!.openingBalance=200000;value.finance!.fixedExpenses=[{id:"class",date:"2026-11-01",amount:40000,memo:"학원",method:"cash",cadence:"sessions",sessionsPerPayment:4,paymentDates:["2026-11-01"],sessionDates:["2026-11-02","2026-11-09","2026-11-16","2026-11-23"]}];assert.ok(isFinance(value.finance));assert.equal(fixedTotal(value,"2026-11-01","2026-11-30"),40000);assert.equal(cashFlow(value,"2026-12","2026-11-30").balance,80000);assert.equal(cashFlow(value,"2026-12","2026-11-30").fixedMonth,40000);value.finance!.fixedExpenses![0].paymentDates!.push("2026-12-01");assert.equal(cashFlow(value,"2026-12","2026-11-30").fixedMonth,80000);assert.equal(cashFlow(value,"2026-12","2026-11-30").balance,80000);});

test("저축과 인출은 소비 합계에서 제외하고 사용 가능 현금과 저축 잔액에 반영한다",()=>{const value=data();value.finance!.openingDate="2026-11-01";value.finance!.openingBalance=100000;value.finance!.savings=[{id:"old",date:"2026-10-01",amount:20000,memo:"이전 저축",direction:"deposit"},{id:"save",date:"2026-11-05",amount:30000,memo:"적금",direction:"deposit"},{id:"take",date:"2026-11-10",amount:5000,memo:"인출",direction:"withdraw"}];assert.ok(isFinance(value.finance));const flow=cashFlow(value,"2026-11");assert.equal(flow.balance,75000);assert.equal(flow.savedMonth,30000);assert.equal(flow.withdrawnMonth,5000);assert.equal(flow.savingsBalance,45000);assert.equal(financeSummary(value,getPeriod("monthly",1,"2026-11-02")).spent,0);});

test("부분 정산은 받은 인원별 금액과 날짜를 반영하고 카테고리별 미정산만 찾는다",()=>{const value=data();value.finance!.openingDate="2026-11-01";value.finance!.openingBalance=100000;value.expenses=[{id:"date",date:"2026-11-01",amount:30000,category:"데이트",memo:""},{id:"food",date:"2026-11-01",amount:10000,category:"식비",memo:""}];value.finance!.payments.date={gross:90000,split:3,method:"cash",settled:false,settledDate:"2026-11-03",settlements:[{count:1,date:"2026-11-03"},{count:1,date:"2026-12-01"}]};value.finance!.payments.food={gross:20000,split:2,method:"cash",settled:false,settledDate:"2026-11-01"};const november=cashFlow(value,"2026-11");assert.equal(november.received,30000);assert.equal(november.receivable,40000);assert.equal(november.balance,20000);assert.equal(cashFlow(value,"2026-12").received,60000);assert.equal(unsettledExpenses(value,"데이트").length,0);value.finance!.payments.date.settlements!.pop();assert.equal(unsettledExpenses(value,"데이트").length,1);assert.equal(settlementSummary(value.finance!.payments.date).outstanding,30000);assert.ok(isFinance(value.finance));});
test("정산 반올림 잔여액을 보존하고 받은 인원이 상대 인원을 넘으면 저장 거부한다",()=>{const value=data();const payment={gross:101,split:3,method:"cash" as const,settled:false,settledDate:"2026-11-01",settlements:[{count:1,date:"2026-11-01"}]};assert.equal(settlementSummary(payment).receivedAmount,33);assert.equal(settlementSummary(payment).outstanding,34);payment.settlements.push({count:1,date:"2026-11-02"});assert.equal(settlementSummary(payment).receivedAmount,67);value.finance!.payments.p=payment;assert.ok(isFinance(value.finance));payment.settlements.push({count:1,date:"2026-11-03"});assert.equal(isFinance(value.finance),false);});

test("정산 인원 선택을 바꾸면 추가 버튼 없이 새 기록이 생성되고 기존 수령일은 유지된다",()=>{const payment={gross:90000,split:3,method:"card" as const,settled:false,settledDate:"2026-11-01",settlements:[{count:1,date:"2026-11-01"}]};assert.deepEqual(resizeSettlements(payment,2,"2026-11-02"),[{count:1,date:"2026-11-01"},{count:1,date:"2026-11-02"}]);assert.deepEqual(resizeSettlements(payment,0,"2026-11-02"),[]);assert.equal(settlementSummary({...payment,settlements:resizeSettlements(payment,2,"2026-11-02")}).outstanding,0);});

test("하루 사용 가능액은 선택일까지의 지출과 이번 주 남은 약속만 반영한다", () => {
  const value = data();
  value.expenses = [
    { id: "today", date: "2026-11-03", amount: 20000, category: "식비", memo: "" },
    { id: "later", date: "2026-11-04", amount: 40000, category: "식비", memo: "" },
  ];
  value.finance!.plans = [
    { id: "past", date: "2026-11-02", amount: 10000, memo: "" },
    { id: "this-week", date: "2026-11-07", amount: 24000, memo: "" },
    { id: "next-week", date: "2026-11-09", amount: 8000, memo: "" },
  ];
  assert.deepEqual(dailySpendingAllowance(value, "2026-11-03"), {
    available: 0, remaining: 60000, reserved: 24000, days: 6,
  });
});


test("약속은 여러 지출과 연결해도 유지되고 실제 합계만 소비에 한 번 반영한다", () => {
  const value = data();
  value.finance!.plans = [{ id: "plan", date: "2026-11-03", amount: 50000, memo: "데이트" }];
  value.expenses = [
    { id: "dinner", date: "2026-11-03", amount: 24000, category: "식비", memo: "저녁" },
    { id: "cafe", date: "2026-11-03", amount: 9000, category: "카페", memo: "커피" },
  ];
  const week = getPeriod("weekly", 1, "2026-11-03");
  assert.equal(financeSummary(value, week).reserved, 50000);
  value.finance = linkPlanExpenses(value, "plan", ["dinner", "cafe"]);
  const result = planSummary(value, value.finance.plans[0]);
  assert.equal(value.finance.plans.length, 1);
  assert.equal(value.expenses.length, 2);
  assert.equal(result.completed, true);
  assert.equal(result.actual, 33000);
  assert.equal(financeSummary(value, week).spent, 33000);
  assert.equal(financeSummary(value, week).reserved, 0);
  assert.equal(dailySpendingAllowance(value, "2026-11-03").reserved, 0);
  assert.equal(cashFlow(value, "2026-11").planned, 0);
  const restored = JSON.parse(JSON.stringify(value));
  assert.ok(isFinance(restored.finance));
  assert.equal(planSummary(restored, restored.finance.plans[0]).actual, 33000);
});

test("연결된 지출 수정·삭제·복원은 약속 실제 합계와 완료 상태에 반영된다", () => {
  const value = data();
  value.finance!.plans = [{ id: "plan", date: "2026-11-03", amount: 50000, memo: "" }];
  const expense = { id: "expense", date: "2026-11-03", amount: 20000, category: "식비", memo: "" };
  value.expenses = [expense];
  value.finance = linkPlanExpenses(value, "plan", [expense.id]);
  value.expenses = [{ ...expense, amount: 25000 }];
  assert.equal(planSummary(value, value.finance.plans[0]).actual, 25000);
  value.expenses = [];
  assert.equal(planSummary(value, value.finance.plans[0]).completed, false);
  assert.equal(financeSummary(value, getPeriod("weekly", 1, "2026-11-03")).reserved, 50000);
  assert.ok(isFinance(value.finance));
  value.expenses = [expense];
  assert.equal(planSummary(value, value.finance.plans[0]).completed, true);
  value.finance = linkPlanExpenses(value, "plan", []);
  assert.equal(planSummary(value, value.finance.plans[0]).completed, false);
  assert.equal(value.expenses.length, 1);
});

test("없는 지출·중복 지출·다른 약속의 지출은 연결할 수 없다", () => {
  const value = data();
  value.finance!.plans = [
    { id: "one", date: "2026-11-03", amount: 50000, memo: "" },
    { id: "two", date: "2026-11-03", amount: 50000, memo: "" },
  ];
  value.expenses = [{ id: "expense", date: "2026-11-03", amount: 20000, category: "식비", memo: "" }];
  assert.throws(() => linkPlanExpenses(value, "one", ["missing"]));
  assert.throws(() => linkPlanExpenses(value, "missing", ["expense"]));
  assert.throws(() => linkPlanExpenses(value, "one", ["expense", "expense"]));
  value.finance = linkPlanExpenses(value, "one", ["expense"]);
  assert.throws(() => linkPlanExpenses(value, "two", ["expense"]));
  value.finance.plans[1].expenseIds = ["expense"];
  assert.equal(isFinance(value.finance), false);
  value.finance.plans[1].expenseIds = [];
  value.finance.plans[0].expenseIds = ["expense", "expense"];
  assert.equal(isFinance(value.finance), false);
});

test("기존 약속과 나중 날짜의 지출은 과거 일 예산에서 잘못 완료 처리하지 않는다", () => {
  const value = data();
  value.finance!.plans = [{ id: "plan", date: "2026-11-05", amount: 50000, memo: "" }];
  assert.ok(isFinance(value.finance));
  value.expenses = [{ id: "expense", date: "2026-11-05", amount: 20000, category: "식비", memo: "" }];
  value.finance = linkPlanExpenses(value, "plan", ["expense"]);
  assert.equal(dailySpendingAllowance(value, "2026-11-03").reserved, 50000);
  assert.equal(dailySpendingAllowance(value, "2026-11-05").reserved, 0);
});


test("정산 후 부족액은 미수금을 한 번만 더하고 이미 받은 정산은 중복 가산하지 않는다", () => {
  const value = data();
  value.finance!.openingDate = "2026-11-01";
  value.finance!.openingBalance = 0;
  value.expenses = [{ id: "dinner", date: "2026-11-03", amount: 20000, category: "식비", memo: "" }];
  value.finance!.payments.dinner = { gross: 80000, split: 4, method: "cash", settled: false, settledDate: "2026-11-03" };
  let flow = cashFlow(value, "2026-11");
  assert.equal(flow.balance, -80000);
  assert.equal(flow.receivable, 60000);
  assert.equal(flow.balanceAfterReceivables, -20000);
  assert.equal(flow.shortfallAfterReceivables, 20000);
  value.finance!.payments.dinner.settlements = [{ count: 1, date: "2026-11-06" }, { count: 1, date: "2026-12-01" }];
  flow = cashFlow(value, "2026-11");
  assert.equal(flow.balance, -60000);
  assert.equal(flow.receivable, 40000);
  assert.equal(flow.shortfallAfterReceivables, 20000);
  value.finance!.incomes = [{ id: "income", date: "2026-11-01", amount: 30000, memo: "" }];
  flow = cashFlow(value, "2026-11");
  assert.equal(flow.balanceAfterReceivables, 10000);
  assert.equal(flow.shortfallAfterReceivables, 0);
});


test("11월 1일 시작 잔액으로 10월 말 잔액을 표시하며 11월 수입을 섞지 않는다", () => {
  const value = data();
  value.finance!.openingDate = "2026-11-01";
  value.finance!.openingBalance = 100000;
  value.finance!.incomes = [{ id: "income", date: "2026-11-01", amount: 50000, memo: "" }];
  assert.equal(cashFlow(value, "2026-10").balance, 100000);
  assert.equal(cashFlow(value, "2026-11").balance, 150000);
});

test("기준일 이전 월말 잔액은 수입·정산·카드·할부·고정비·저축을 역산한다", () => {
  const value = data();
  const finance = value.finance!;
  finance.openingDate = "2026-11-15";
  finance.openingBalance = 100000;
  finance.billingDay = 15;
  finance.closingDay = 31;
  finance.billingOffset = 1;
  finance.incomes = [
    { id: "oct-income", date: "2026-10-01", amount: 50000, memo: "" },
    { id: "nov-income", date: "2026-11-01", amount: 10000, memo: "" },
    { id: "future-income", date: "2026-11-20", amount: 99999, memo: "" },
  ];
  value.expenses = [
    { id: "cash", date: "2026-10-05", amount: 20000, category: "식비", memo: "" },
    { id: "card", date: "2026-09-10", amount: 30000, category: "식비", memo: "" },
  ];
  finance.payments.cash = { gross: 40000, split: 2, method: "cash", settled: true, settledDate: "2026-10-10" };
  finance.payments.card = { gross: 30000, split: 1, method: "card", settled: false, settledDate: "2026-09-10" };
  finance.fixedExpenses = [
    { id: "fixed-cash", date: "2026-10-03", endMonth: "2026-10", amount: 5000, memo: "", method: "cash" },
    { id: "fixed-card", date: "2026-09-05", endMonth: "2026-09", amount: 4000, memo: "", method: "card" },
  ];
  finance.installments = [{ id: "installment", date: "2026-10-15", amount: 20000, months: 2, memo: "" }];
  finance.savings = [
    { id: "deposit", date: "2026-10-07", amount: 7000, memo: "", direction: "deposit" },
    { id: "withdraw", date: "2026-10-08", amount: 2000, memo: "", direction: "withdraw" },
  ];
  assert.equal(cashFlow(value, "2026-09").balance, 114000);
  assert.equal(cashFlow(value, "2026-10").balance, 90000);
  // Moving the opening anchor to that reconstructed balance preserves the result.
  const earlier = structuredClone(value);
  earlier.finance!.openingDate = "2026-10-01";
  earlier.finance!.openingBalance = 114000;
  assert.equal(cashFlow(earlier, "2026-10").balance, 90000);
});


test("식비 자체 초과분을 먼저 해당 식비에서 차감하며 총예산 합계는 보존한다", () => {
  const value = data();
  value.finance!.months["2026-11"].groceries = 15000;
  value.expenses = [
    { id: "first", date: "2026-11-01", amount: 10000, category: "교통", memo: "" },
    { id: "food", date: "2026-11-03", amount: 50000, category: "식비", memo: "" },
    { id: "other", date: "2026-11-04", amount: 50000, category: "교통", memo: "" },
  ];
  markGroceries(value, ["food"]);
  const current = foodBudgetSummary(value, getPeriod("weekly", 1, "2026-11-03"));
  const nextPeriod = getPeriod("weekly", 1, "2026-11-09");
  const total = financeSummary(value, nextPeriod);
  const food = foodBudgetSummary(value, nextPeriod);
  assert.equal(total.budget, 40000);
  assert.equal(food.base, 15000);
  assert.equal(food.budget, 0);
  assert.equal(food.generalBudget, 40000);
  assert.equal(food.budget + food.generalBudget, total.budget);
  assert.equal(food.remaining, 0);
  assert.equal(current.nextBudget, food.budget);
});

test("일반 생활비만 초과해도 식비에 같은 총예산 조정 비율을 적용한다", () => {
  const value = data();
  value.finance!.months["2026-11"].groceries = 15000;
  value.expenses = [
    { id: "first", date: "2026-11-01", amount: 10000, category: "교통", memo: "" },
    { id: "other", date: "2026-11-03", amount: 90000, category: "교통", memo: "" },
  ];
  const period = getPeriod("weekly", 1, "2026-11-09");
  const food = foodBudgetSummary(value, period);
  assert.equal(financeSummary(value, period).budget, 50000);
  assert.equal(food.budget, 27856);
  assert.equal(food.generalBudget, 22144);
});

test("식비와 일반 생활비의 배정·잔액 합계는 짧은 주에도 전체 예산과 일치한다", () => {
  const value = data();
  value.finance!.months["2026-11"].groceries = 15000;
  value.expenses = [{ id: "other", date: "2026-11-01", amount: 9000, category: "교통", memo: "" }];
  const first = getPeriod("weekly", 1, "2026-11-01");
  assert.equal(foodBudgetSummary(value, first).remaining, 2142);
  for (const week of getCalendarMonth("2026-11", 1, value.expenses).weeks) {
    const food = foodBudgetSummary(value, week.period);
    const total = financeSummary(value, week.period);
    assert.equal(food.budget + food.generalBudget, total.budget);
    assert.equal(food.remaining + food.generalRemaining, total.remaining);
  }
  value.finance!.months["2026-11"].budget = 0;
  const food = foodBudgetSummary(value, first);
  assert.equal(food.budget, 0);
  assert.equal(food.remaining, 0);
});


test("일간 초과 안내는 지출 후 줄어든 사용 가능액 대신 지출 전 하루 기준액과 비교한다", () => {
  const value = data();
  value.expenses = [
    { id: "first", date: "2026-11-01", amount: 10000, category: "식비", memo: "" },
    { id: "today", date: "2026-11-02", amount: 15000, category: "식비", memo: "" },
  ];
  assert.deepEqual(dailyBudgetStatus(value, "2026-11-02"), { allowance: 10000, spent: 15000, overSpent: 5000 });
  value.expenses[1].amount = 10000;
  assert.equal(dailyBudgetStatus(value, "2026-11-02").overSpent, 0);
});

test("당일 약속 확보액은 하루 기준에 포함하며 내역 연결 여부로 초과액이 달라지지 않는다", () => {
  const value = data();
  value.expenses = [
    { id: "first", date: "2026-11-01", amount: 10000, category: "식비", memo: "" },
    { id: "today", date: "2026-11-02", amount: 43000, category: "식비", memo: "" },
  ];
  value.finance!.plans = [{ id: "plan", date: "2026-11-02", amount: 40000, memo: "" }];
  const before = dailyBudgetStatus(value, "2026-11-02");
  assert.deepEqual(before, { allowance: 44285, spent: 43000, overSpent: 0 });
  value.finance = linkPlanExpenses(value, "plan", ["today"]);
  assert.deepEqual(dailyBudgetStatus(value, "2026-11-02"), before);
});


test("당일 약속이 있어도 소진된 주 예산보다 큰 하루 기준액을 만들지 않는다", () => {
  const value = data();
  value.expenses = [
    { id: "first", date: "2026-11-01", amount: 10000, category: "식비", memo: "" },
    { id: "before", date: "2026-11-02", amount: 70000, category: "식비", memo: "" },
    { id: "today", date: "2026-11-03", amount: 5000, category: "식비", memo: "" },
  ];
  value.finance!.plans = [{ id: "plan", date: "2026-11-03", amount: 40000, memo: "" }];
  assert.deepEqual(dailyBudgetStatus(value, "2026-11-03"), { allowance: 0, spent: 5000, overSpent: 5000 });
});


test("식비를 다 쓰면 남은 일반 생활비를 식비 이월로 만들지 않는다", () => {
  const value = data();
  value.finance!.months["2026-11"].groceries = 15000;
  value.expenses = [
    { id: "first-food", date: "2026-11-01", amount: 2142, category: "식비", memo: "" },
    { id: "first-other", date: "2026-11-01", amount: 7858, category: "교통", memo: "" },
    { id: "food", date: "2026-11-03", amount: 15000, category: "식비", memo: "" },
    { id: "other", date: "2026-11-03", amount: 20000, category: "교통", memo: "" },
  ];
  markGroceries(value, ["first-food", "food"]);
  const current = foodBudgetSummary(value, getPeriod("weekly", 1, "2026-11-03"));
  const next = foodBudgetSummary(value, getPeriod("weekly", 1, "2026-11-09"));
  assert.equal(current.remaining, 0);
  assert.equal(current.nextFoodCarry, 0);
  assert.equal(current.nextBudget, 15000);
  assert.equal(current.nextAdjustment, 0);
  assert.equal(next.budget, current.nextBudget);
  assert.equal(next.carriedIn, 0);
});

test("일반 생활비가 남아도 식비 자체 초과분은 다음 주 식비에서 차감한다", () => {
  const value = data();
  value.finance!.months["2026-11"].groceries = 15000;
  value.expenses = [
    { id: "first-food", date: "2026-11-01", amount: 2142, category: "식비", memo: "" },
    { id: "first-other", date: "2026-11-01", amount: 7858, category: "교통", memo: "" },
    { id: "food", date: "2026-11-03", amount: 20000, category: "식비", memo: "" },
  ];
  markGroceries(value, ["first-food", "food"]);
  const current = foodBudgetSummary(value, getPeriod("weekly", 1, "2026-11-03"));
  assert.equal(current.nextFoodDebt, 5000);
  assert.equal(current.nextBudget, 10000);
  const next = foodBudgetSummary(value, getPeriod("weekly", 1, "2026-11-09"));
  assert.equal(next.foodDebt, 5000);
  assert.equal(next.budget, 10000);
  assert.equal(next.budget + next.generalBudget, financeSummary(value, getPeriod("weekly", 1, "2026-11-09")).budget);
});

test("전체 예산 초과는 비례 조정하고 식비 자체 초과와 겹치는 금액을 중복 차감하지 않는다", () => {
  const value = data();
  value.finance!.months["2026-11"].groceries = 15000;
  value.expenses = [
    { id: "first-food", date: "2026-11-01", amount: 2142, category: "식비", memo: "" },
    { id: "first-other", date: "2026-11-01", amount: 7858, category: "교통", memo: "" },
    { id: "food", date: "2026-11-03", amount: 15000, category: "식비", memo: "" },
    { id: "other", date: "2026-11-03", amount: 65000, category: "교통", memo: "" },
  ];
  markGroceries(value, ["first-food", "food"]);
  const nextPeriod = getPeriod("weekly", 1, "2026-11-09");
  let next = foodBudgetSummary(value, nextPeriod);
  assert.equal(next.budget, 12857); // 15,000 - food's proportional share of the 10,000 total debt.
  value.expenses[2].amount = 20000;
  value.expenses[3].amount = 60000;
  next = foodBudgetSummary(value, nextPeriod);
  assert.equal(next.foodDebt, 5000);
  assert.equal(next.proportionalCut, 2143);
  assert.equal(next.budget, 10000); // 15,000 - 5,000, never minus 5,000 AND 2,143.
  assert.equal(next.budget + next.generalBudget, 60000);
});


test("일반 생활비가 전체 예산을 넘겨도 미사용 식비를 당장 0원으로 만들지 않는다", () => {
  const value = data();
  value.finance!.months["2026-11"].groceries = 15000;
  value.expenses = [
    { id: "first-food", date: "2026-11-01", amount: 2142, category: "식비", memo: "" },
    { id: "first-other", date: "2026-11-01", amount: 7858, category: "교통", memo: "" },
    { id: "other", date: "2026-11-03", amount: 80000, category: "교통", memo: "" },
  ];
  markGroceries(value, ["first-food"]);
  const period = getPeriod("weekly", 1, "2026-11-03");
  const food = foodBudgetSummary(value, period);
  assert.equal(financeSummary(value, period).remaining, -10000);
  assert.equal(food.remaining, 15000);
  assert.equal(food.generalRemaining, -25000);
  assert.equal(food.nextFoodCarry, 15000);
  assert.equal(food.nextBudget, 27857);
});


test("다른 사람이 결제한 지출은 내 부담만 예산에 포함하고 카드값·받을 정산에서 제외한다", () => {
  const value = data();
  value.finance!.openingDate = "2026-11-01";
  value.finance!.openingBalance = 100000;
  value.expenses = [{ id: "other-paid", date: "2026-11-03", amount: 30000, category: "식비", memo: "" }];
  value.finance!.payments["other-paid"] = { gross: 90000, split: 3, method: "card", paidBy: "other", settled: false, settledDate: "2026-11-03" };
  const flow = cashFlow(value, "2026-11");
  assert.equal(flow.balance, 100000);
  assert.equal(flow.payable, 30000);
  assert.equal(flow.cardBill, 0);
  assert.equal(flow.cardOut, 0);
  assert.equal(flow.dueThisMonth, 0);
  assert.equal(flow.receivable, 0);
  assert.equal(flow.availableBalance, 70000);
  assert.equal(financeSummary(value, getPeriod("monthly", 1, "2026-11-03")).spent, 30000);
  assert.equal(settlementSummary(value.finance!.payments["other-paid"]).outstanding, 0);
  assert.equal(payableSummary(value.finance!.payments["other-paid"]).outstanding, 30000);
  assert.ok(isFinance(value.finance));
});

test("보낸 정산은 송금일의 현금에 한 번만 반영하고 월말 미지급액을 구분한다", () => {
  const value = data();
  value.finance!.openingDate = "2026-11-01";
  value.finance!.openingBalance = 100000;
  value.expenses = [{ id: "other-paid", date: "2026-11-03", amount: 30000, category: "식비", memo: "" }];
  value.finance!.payments["other-paid"] = { gross: 90000, split: 3, method: "card", paidBy: "other", settled: false, settledDate: "2026-11-03", repayments: [{ amount: 10000, date: "2026-11-06" }, { amount: 20000, date: "2026-12-01" }] };
  const november = cashFlow(value, "2026-11");
  const december = cashFlow(value, "2026-12");
  assert.equal(november.balance, 90000);
  assert.equal(november.payable, 20000);
  assert.equal(november.repaidMonth, 10000);
  assert.equal(december.balance, 70000);
  assert.equal(december.payable, 0);
  assert.equal(december.repaidMonth, 20000);
  assert.equal(december.repaymentOut, 30000);
  assert.equal(financeSummary(value, getPeriod("monthly", 1, "2026-11-03")).spent, 30000);
});

test("송금 상태 변경은 기존 송금일을 보존하며 내 부담액보다 큰 송금을 저장하지 않는다", () => {
  const value = data();
  const payment = { gross: 60000, split: 2, method: "cash" as const, paidBy: "other" as const, settled: false, settledDate: "2026-11-01", repayments: [{ amount: 10000, date: "2026-11-01" }] };
  assert.deepEqual(resizeRepayments(payment, 30000, "2026-11-10"), [{ amount: 10000, date: "2026-11-01" }, { amount: 20000, date: "2026-11-10" }]);
  assert.deepEqual(resizeRepayments(payment, 5000, "2026-11-10"), [{ amount: 5000, date: "2026-11-01" }]);
  value.finance!.payments.p = payment;
  assert.ok(isFinance(value.finance));
  payment.repayments.push({ amount: 25000, date: "2026-11-10" });
  assert.equal(isFinance(value.finance), false);
});

test("이전 월 잔액 역산에도 상대가 낸 원금 대신 실제 보낸 정산금만 반영한다", () => {
  const value = data();
  value.finance!.openingDate = "2026-11-01";
  value.finance!.openingBalance = 100000;
  value.expenses = [{ id: "other-paid", date: "2026-10-03", amount: 30000, category: "식비", memo: "" }];
  value.finance!.payments["other-paid"] = { gross: 90000, split: 3, method: "card", paidBy: "other", settled: false, settledDate: "2026-10-03", repayments: [{ amount: 30000, date: "2026-10-06" }] };
  assert.equal(cashFlow(value, "2026-09").balance, 130000);
  assert.equal(cashFlow(value, "2026-10").balance, 100000);
});

test("약속 예산 초과액은 연결된 여러 지출의 본인 부담 합계로 계산한다", () => {
  const value = data();
  value.finance!.plans = [{ id: "plan", date: "2026-11-03", amount: 50000, memo: "" }];
  value.expenses = [
    { id: "dinner", date: "2026-11-03", amount: 40000, category: "식비", memo: "" },
    { id: "cafe", date: "2026-11-03", amount: 30000, category: "카페", memo: "" },
  ];
  value.finance = linkPlanExpenses(value, "plan", ["dinner", "cafe"]);
  assert.equal(planSummary(value, value.finance.plans[0]).overSpent, 20000);
  value.expenses[0].amount = 10000;
  assert.equal(planSummary(value, value.finance.plans[0]).overSpent, 0);
});


test("학원 첫 결제일 정정은 최초 결제만 옮기고 이후 결제·수강 기록을 보존한다", () => {
  const item = { id: "class", date: "2026-11-18", amount: 40000, memo: "학원", cadence: "sessions" as const, sessionsPerPayment: 4, paymentDates: ["2026-11-18", "2026-12-01"], sessionDates: ["2026-11-19"] };
  const updated = changeSessionStart(item, "2026-11-01");
  assert.deepEqual(updated.paymentDates, ["2026-11-01", "2026-12-01"]);
  assert.deepEqual(updated.sessionDates, ["2026-11-19"]);
  assert.deepEqual(item.paymentDates, ["2026-11-18", "2026-12-01"]);
  assert.throws(() => changeSessionStart(item, "2026-11-20"));
  const value = data();
  value.finance!.fixedExpenses = [updated];
  assert.ok(isFinance(value.finance));
  assert.equal(fixedTotal(value, "2026-11-01", "2026-11-30"), 40000);
  assert.equal(fixedTotal(value, "2026-12-01", "2026-12-31"), 40000);
});


test("월별 공과금은 생활 예산에서 제외하고 현금·카드 출금에 한 번만 반영한다", () => {
  const value = data();
  const finance = value.finance!;
  finance.openingDate = "2026-11-01";
  finance.openingBalance = 200000;
  finance.billingDay = 15;
  finance.closingDay = 31;
  finance.billingOffset = 1;
  finance.fixedExpenses = [
    { id: "electric", date: "2026-11-10", amount: 30000, memo: "전기", kind: "utilities", cadence: "monthly", endMonth: "2026-11", includeInBudget: false, method: "cash" },
    { id: "gas", date: "2026-11-12", amount: 20000, memo: "가스", kind: "utilities", cadence: "monthly", endMonth: "2026-11", includeInBudget: false, method: "card" },
    { id: "rent", date: "2026-11-01", amount: 40000, memo: "월세", method: "cash" },
  ];
  assert.ok(isFinance(finance));
  assert.equal(fixedTotal(value, "2026-11-01", "2026-11-30"), 90000);
  assert.equal(fixedTotal(value, "2026-12-01", "2026-12-31"), 40000);
  assert.equal(financeSummary(value, getPeriod("monthly", 1, "2026-11-01")).spent, 0);
  assert.equal(cashFlow(value, "2026-11").balance, 130000);
  assert.equal(cashFlow(value, "2026-12").dueThisMonth, 20000);
  assert.equal(cashFlow(value, "2026-12").balance, 70000);
  assert.equal(cashFlow(value, "2027-01").dueThisMonth, 0);
  finance.fixedExpenses[0].endMonth = "2026-12";
  assert.equal(isFinance(finance), false);
  finance.fixedExpenses[0].endMonth = "2026-11";
  finance.fixedExpenses[0].includeInBudget = true;
  assert.equal(isFinance(finance), false);
});


test("할부 회차·잔액은 첫 납부 월과 선택 월을 따르며 수정한 일정으로 다시 계산한다", () => {
  const item = { id: "i", date: "2026-11-10", amount: 100001, months: 3, memo: "할부" };
  assert.deepEqual(installmentSummary(item, "2026-10"), { firstMonth: "2026-11", lastMonth: "2027-01", status: "upcoming", round: null, due: 0, remainingMonths: 3, remainingAmount: 100001 });
  assert.deepEqual(installmentSummary(item, "2026-12"), { firstMonth: "2026-11", lastMonth: "2027-01", status: "active", round: 2, due: 33334, remainingMonths: 1, remainingAmount: 33334 });
  assert.equal(installmentSummary(item, "2027-01").round, 3);
  assert.equal(installmentSummary(item, "2027-01").remainingAmount, 0);
  assert.equal(installmentSummary(item, "2027-02").status, "completed");
  const updated = { ...item, date: "2026-10-01", months: 5, amount: 200000 };
  assert.equal(installmentSummary(updated, "2026-12").round, 3);
  assert.equal(installmentSummary(updated, "2026-12").due, 40000);
  assert.equal(installmentSummary(updated, "2026-12").remainingAmount, 80000);
  const value = data();
  value.finance!.openingDate = "2026-11-01";
  value.finance!.installments = [item];
  assert.equal(cashFlow(value, "2026-11").installmentMonth, 33333);
  value.finance!.installments = [updated];
  assert.ok(isFinance(value.finance));
  assert.equal(cashFlow(value, "2026-11").installmentMonth, 40000);
});


test("학원 결제·수강 날짜 수정은 기록을 추가하지 않고 최초 결제일과 금액을 보존한다", () => {
  const item = { id: "class", date: "2026-11-18", amount: 160000, memo: "학원", cadence: "sessions" as const, sessionsPerPayment: 4, paymentDates: ["2026-11-18"], sessionDates: [] as string[] };
  const corrected = changeSessionRecordDate(item, "paymentDates", 0, "2026-10-18");
  assert.equal(corrected.date, "2026-10-18");
  assert.deepEqual(corrected.paymentDates, ["2026-10-18"]);
  assert.deepEqual(item.paymentDates, ["2026-11-18"]);
  const value = data();
  value.finance!.fixedExpenses = [corrected];
  assert.ok(isFinance(value.finance));
  assert.equal(fixedTotal(value, "2026-11-01", "2026-11-30"), 0);
  assert.equal(fixedTotal(value, "2026-10-01", "2026-10-31"), 160000);
  const recorded = { ...corrected, paymentDates: ["2026-10-18", "2026-11-10"], sessionDates: ["2026-10-20", "2026-11-02"] };
  const changed = changeSessionRecordDate(recorded, "paymentDates", 1, "2026-11-11");
  assert.equal(changed.date, "2026-10-18");
  assert.deepEqual(changed.paymentDates, ["2026-10-18", "2026-11-11"]);
  const attended = changeSessionRecordDate(changed, "sessionDates", 1, "2026-11-03");
  assert.deepEqual(attended.sessionDates, ["2026-10-20", "2026-11-03"]);
  assert.deepEqual(recorded.sessionDates, ["2026-10-20", "2026-11-02"]);
  assert.equal(attended.paymentDates!.length * attended.sessionsPerPayment! - attended.sessionDates!.length, 6);
  assert.ok(isFinance({ ...value.finance, fixedExpenses: [attended] }));
  assert.throws(() => changeSessionRecordDate(recorded, "paymentDates", 0, "2026-10-21"));
  assert.throws(() => changeSessionRecordDate(recorded, "sessionDates", 0, "2026-10-17"));
  assert.throws(() => changeSessionRecordDate(recorded, "paymentDates", 2, "2026-11-12"));
  assert.throws(() => changeSessionRecordDate(recorded, "paymentDates", 0, "2026-02-30"));
});


test("오늘 지출 4천 원은 하루 기준액에서 전액 차감하고 남은 날짜에 분산하지 않는다", () => {
  const value = data();
  value.finance!.months["2026-11"].budget = 144120;
  value.expenses = [{ id: "first", date: "2026-11-01", amount: 4804, category: "교통", memo: "" }];
  const before = dailySpendingAllowance(value, "2026-11-02");
  assert.equal(before.available, 4804);
  value.expenses.push({ id: "today", date: "2026-11-02", amount: 4000, category: "식비", memo: "" });
  assert.deepEqual(dailySpendingAllowance(value, "2026-11-02"), { available: 804, remaining: 29628, reserved: 0, days: 7 });
  assert.equal(before.available - dailySpendingAllowance(value, "2026-11-02").available, 4000);
  const tuesday = dailySpendingAllowance(value, "2026-11-03");
  assert.equal(tuesday.days, 6);
  assert.equal(tuesday.available, 4938);
  value.expenses.push({ id: "more", date: "2026-11-02", amount: 1000, category: "교통", memo: "" });
  assert.equal(dailySpendingAllowance(value, "2026-11-02").available, 0);
  assert.equal(dailyBudgetStatus(value, "2026-11-02").overSpent, 196);
});

test("월초 하루짜리 주는 1일로 계산하고 당일 약속 지출도 하루 잔액에서 전액 차감한다", () => {
  const value = data();
  value.expenses = [{ id: "today", date: "2026-11-01", amount: 4000, category: "식비", memo: "" }];
  assert.equal(dailySpendingAllowance(value, "2026-11-01").days, 1);
  assert.equal(dailySpendingAllowance(value, "2026-11-01").available, 6000);
  value.expenses = [{ id: "first", date: "2026-11-01", amount: 10000, category: "교통", memo: "" }, { id: "plan-cost", date: "2026-11-02", amount: 43000, category: "데이트", memo: "" }];
  value.finance!.plans = [{ id: "plan", date: "2026-11-02", amount: 40000, memo: "약속" }];
  assert.equal(dailySpendingAllowance(value, "2026-11-02").available, 1285);
  value.finance = linkPlanExpenses(value, "plan", ["plan-cost"]);
  assert.equal(dailySpendingAllowance(value, "2026-11-02").available, 1285);
});

test("주·월 식비는 카테고리와 무관하게 자취 식료품 체크 건만 포함하고 체크 해제도 반영한다", () => {
  const value = data();
  value.expenses = [
    { id: "restaurant", date: "2026-11-03", amount: 1000, category: "식비", memo: "외식" },
    { id: "groceries", date: "2026-11-03", amount: 2000, category: "식비", memo: "식료품" },
    { id: "other-category", date: "2026-11-03", amount: 3000, category: "쇼핑", memo: "식료품" },
  ];
  markGroceries(value, ["groceries", "other-category"]);
  const week = getPeriod("weekly", 1, "2026-11-03");
  const month = getPeriod("monthly", 1, "2026-11-03");
  assert.equal(foodBudgetSummary(value, week).spent, 5000);
  assert.equal(foodBudgetSummary(value, month).spent, 5000);
  assert.equal(financeSummary(value, week).spent, 6000);
  value.finance!.payments.groceries.groceries = false;
  assert.equal(foodBudgetSummary(value, week).spent, 3000);
  assert.equal(financeSummary(value, week).spent, 6000);
  assert.equal(foodBudgetSummary(value, week).remaining + foodBudgetSummary(value, week).generalRemaining, financeSummary(value, week).remaining);
});


test("11월 미정산은 12월 분석부터 이월 표시하며 12월 정산이 11월 잔액·카드 표시를 바꾸지 않는다", () => {
  const value = data();
  const finance = value.finance!;
  finance.openingDate = "2026-11-01";
  finance.openingBalance = 100000;
  finance.billingDay = 10;
  finance.billingOffset = 0;
  finance.closingDay = 31;
  value.expenses = [
    { id: "receive", date: "2026-11-03", amount: 10000, category: "데이트", memo: "받을 정산" },
    { id: "send", date: "2026-11-04", amount: 7000, category: "여가", memo: "보낼 정산" },
    { id: "later", date: "2026-12-01", amount: 5000, category: "여가", memo: "12월 건" },
  ];
  finance.payments.receive = { gross: 30000, split: 3, method: "card", settled: false, settledDate: "2026-11-03", settlements: [] };
  finance.payments.send = { gross: 7000, split: 1, method: "cash", paidBy: "other", repayments: [], settled: false, settledDate: "2026-11-04" };
  finance.payments.later = { gross: 10000, split: 2, method: "cash", settled: false, settledDate: "2026-12-01" };
  const november = cashFlow(value, "2026-11");
  assert.deepEqual(settlementCarryover(value, "2026-11"), { entries: [], receivable: 0, payable: 0 });
  assert.equal(settlementCarryover(value, "2026-12").receivable, 20000);
  assert.equal(settlementCarryover(value, "2026-12").payable, 7000);
  assert.equal(settlementCarryover(value, "2026-12").entries.length, 2);
  finance.payments.receive.settlements = [{ count: 1, date: "2026-12-10" }];
  finance.payments.send.repayments = [{ amount: 7000, date: "2026-12-11" }];
  assert.equal(cashFlow(value, "2026-11").balance, november.balance);
  assert.equal(cashFlow(value, "2026-11").cardBill, november.cardBill);
  assert.equal(settlementCarryover(value, "2026-12").receivable, 10000);
  assert.equal(settlementCarryover(value, "2026-12").payable, 0);
  assert.equal(cashFlow(value, "2026-12").received, 10000);
  assert.equal(cashFlow(value, "2026-12").repaymentOut, 7000);
  finance.payments.receive.settlements.push({ count: 1, date: "2027-01-10" });
  assert.equal(settlementCarryover(value, "2026-12").receivable, 10000);
  assert.equal(settlementCarryover(value, "2027-01").receivable, 5000);
  assert.equal(cashFlow(value, "2026-11").balance, november.balance);
});


test("고정 청약과 실제 저축을 연결하면 예정일 대신 실제 날짜·금액으로 한 번만 차감한다", () => {
  const value = data(), finance = value.finance!;
  finance.openingDate = "2026-11-01"; finance.openingBalance = 300000;
  finance.fixedExpenses = [{ kind: "savings", id: "fixed-save", date: "2026-10-14", amount: 100000, memo: "청약", method: "cash", cadence: "monthly", includeInBudget: false }];
  finance.savings = [{ id: "actual", date: "2026-11-16", amount: 100000, memo: "74회", direction: "deposit" }];
  assert.equal(cashFlow(value, "2026-11").balance, 100000);
  value.finance = linkFixedSaving(finance, "actual", "fixed-save");
  assert.equal(finance.savings[0].fixedExpenseId, undefined);
  assert.ok(isFinance(value.finance));
  assert.ok(isFinance(JSON.parse(JSON.stringify(value.finance))));
  assert.equal(fixedTotal(value, "2026-11-01", "2026-11-15"), 0);
  assert.equal(fixedTotal(value, "2026-11-01", "2026-11-30"), 0);
  assert.equal(fixedTotal(value, "2026-12-01", "2026-12-31"), 0);
  assert.equal(cashFlow(value, "2026-12").plannedSavingsMonth, 100000);
  assert.equal(cashFlow(value, "2026-11").balance, 200000);
  assert.equal(cashFlow(value, "2026-11").savedMonth, 100000);
  assert.equal(cashFlow(value, "2026-11").fixedMonth, 0);
  assert.equal(financeSummary(value, getPeriod("monthly", 1, "2026-11-16")).spent, 0);
  assert.equal(fixedSavingForMonth(value.finance, finance.fixedExpenses[0], "2026-11")?.id, "actual");
  value.finance.savings![0].amount = 90000;
  assert.equal(cashFlow(value, "2026-11").balance, 210000);
  value.finance = linkFixedSaving(value.finance, "actual");
  assert.equal(cashFlow(value, "2026-11").balance, 110000);
});

test("고정 저축 연결은 같은 달 중복·인출·신용카드·없는 기록·적용 범위 밖을 거부한다", () => {
  const finance = data().finance!;
  finance.fixedExpenses = [{ kind: "savings", id: "fixed", date: "2026-11-14", amount: 100000, memo: "저축", method: "cash", endMonth: "2026-11" }];
  finance.savings = [{ id: "a", date: "2026-11-16", amount: 100000, memo: "", direction: "deposit" }, { id: "b", date: "2026-11-20", amount: 100000, memo: "", direction: "deposit" }, { id: "take", date: "2026-11-20", amount: 1000, memo: "", direction: "withdraw" }, { id: "dec", date: "2026-12-16", amount: 100000, memo: "", direction: "deposit" }];
  const linked = linkFixedSaving(finance, "a", "fixed");
  assert.throws(() => linkFixedSaving(linked, "b", "fixed"));
  assert.throws(() => linkFixedSaving(finance, "take", "fixed"));
  assert.throws(() => linkFixedSaving(finance, "a", "missing"));
  assert.throws(() => linkFixedSaving(finance, "missing", "fixed"));
  assert.throws(() => linkFixedSaving(finance, "dec", "fixed"));
  finance.fixedExpenses[0].method = "card";
  assert.throws(() => linkFixedSaving(finance, "a", "fixed"));
  assert.equal(isFinance({ ...linked, savings: [...linked.savings!, { ...finance.savings[1], fixedExpenseId: "fixed" }] }), false);
});

test("연결한 저축은 시작 잔액 전후로 날짜가 달라도 과거 잔액 역산에 중복 출금하지 않는다", () => {
  const value = data(), finance = value.finance!;
  finance.openingDate = "2026-11-15"; finance.openingBalance = 300000;
  finance.fixedExpenses = [{ kind: "savings", id: "fixed", date: "2026-10-14", amount: 100000, memo: "청약", method: "cash" }];
  finance.savings = [{ id: "a", date: "2026-11-16", amount: 100000, memo: "실제 납입", direction: "deposit" }];
  value.finance = linkFixedSaving(finance, "a", "fixed");
  assert.equal(cashFlow(value, "2026-11").balance, 200000);
  assert.equal(cashFlow(value, "2026-10").balance, 300000);
  value.finance.savings = [];
  assert.equal(fixedTotal(value, "2026-11-01", "2026-11-30"), 0);
  assert.equal(cashFlow(value, "2026-10").balance, 400000);
});


test("고정 저축은 납입 완료 시 자동 기록하며 다시 저장해도 월 납입은 한 건뿐이다", () => {
  const value = data(), finance = value.finance!;
  finance.openingDate = "2026-11-01"; finance.openingBalance = 300000;
  finance.fixedExpenses = [{ id: "fixed", kind: "savings", date: "2026-11-14", amount: 100000, memo: "청약", method: "cash", cadence: "monthly" }];
  assert.equal(cashFlow(value, "2026-11").plannedSavingsMonth, 100000);
  assert.equal(cashFlow(value, "2026-11").savedMonth, 0);
  assert.equal(cashFlow(value, "2026-11").balance, 200000);
  assert.equal(cashFlow(value, "2026-11").fixedMonth, 0);
  value.finance = completeFixedSaving(finance, "fixed", "2026-11", { date: "2026-11-16", amount: 90000 });
  assert.ok(isFinance(value.finance));
  assert.equal(value.finance.savings!.length, 1);
  assert.equal(cashFlow(value, "2026-11").plannedSavingsMonth, 0);
  assert.equal(cashFlow(value, "2026-11").savedMonth, 90000);
  assert.equal(cashFlow(value, "2026-11").balance, 210000);
  const id = value.finance.savings![0].id;
  value.finance = completeFixedSaving(value.finance, "fixed", "2026-11", { date: "2026-11-17", amount: 100000 });
  assert.equal(value.finance.savings!.length, 1);
  assert.equal(value.finance.savings![0].id, id);
  assert.equal(cashFlow(value, "2026-11").balance, 200000);
  assert.equal(cashFlow(value, "2026-12").plannedSavingsMonth, 100000);
  value.finance.savings = [];
  assert.equal(cashFlow(value, "2026-11").plannedSavingsMonth, 100000);
  assert.equal(cashFlow(value, "2026-11").balance, 200000);
});

test("이미 기록한 저축으로 납입 완료하면 날짜·금액·메모를 보존하고 새 기록을 만들지 않는다", () => {
  const finance = data().finance!;
  finance.fixedExpenses = [{ id: "fixed", kind: "savings", date: "2026-11-14", amount: 100000, memo: "청약" }];
  finance.savings = [{ id: "existing", date: "2026-11-16", amount: 100000, memo: "74회", direction: "deposit" }];
  const completed = completeFixedSaving(finance, "fixed", "2026-11", { date: "2026-11-19", amount: 1, savingsId: "existing" });
  assert.equal(completed.savings!.length, 1);
  assert.deepEqual(completed.savings![0], { ...finance.savings[0], fixedExpenseId: "fixed" });
  assert.ok(isFinance(completed));
  assert.throws(() => completeFixedSaving(finance, "fixed", "2026-11", { date: "2026-12-01", amount: 100000 }));
  assert.throws(() => completeFixedSaving(finance, "fixed", "2026-11", { date: "2026-11-19", amount: 100000, savingsId: "missing" }));
});


test("다음 달 예산을 미리 볼 때 아직 오지 않은 주의 미사용액을 이월하지 않는다", () => {
  const value = data();
  value.finance!.months["2026-12"] = { budget: 310000, groceries: 15000 };
  const period = getPeriod("weekly", 1, "2026-12-21");
  const preview = financeSummary(value, period, "2026-11-30");
  assert.equal(preview.budget, allocatedBudget(value, period));
  assert.equal(preview.carriedIn, 0);
  assert.equal(preview.carried, 0);
  assert.equal(foodBudgetSummary(value, period, "2026-11-30").budget, 15000);
  assert.equal(foodBudgetSummary(value, period, "2026-11-30").nextPeriod, null);
  assert.equal(dailySpendingAllowance(value, "2026-12-21", "2026-11-30").available, 10000);
  assert.deepEqual(financeSummary(value, getPeriod("weekly", 1, "2026-11-02"), "2026-11-30"), financeSummary(value, getPeriod("weekly", 1, "2026-11-02")));
  assert.deepEqual(foodBudgetSummary(value, getPeriod("weekly", 1, "2026-11-02"), "2026-11-30"), foodBudgetSummary(value, getPeriod("weekly", 1, "2026-11-02")));
});


test("월초 잔여 2회인 주 1회 학원은 12월 16일 16만원 재결제를 예상한다", () => {
  const item = { id: "class", date: "2026-11-18", amount: 160000, memo: "학원", method: "cash" as const, cadence: "sessions" as const, sessionsPerPayment: 4, paymentDates: ["2026-11-18"], sessionDates: ["2026-11-18", "2026-11-25"] };
  assert.deepEqual(sessionSchedule(item, "2026-11-30"), { interval: 7, next: "2026-12-02", remaining: 2 });
  assert.deepEqual(sessionForecast(item, "2026-12-01", "2026-12-31", "2026-11-30"), ["2026-12-16"]);
  const value = data();
  value.finance!.openingDate = "2026-11-01"; value.finance!.openingBalance = 500000;
  value.finance!.fixedExpenses = [item];
  const before = cashFlow(value, "2026-12", "2026-11-30");
  assert.equal(before.expectedSessionsMonth, 160000);
  assert.equal(before.fixedMonth, 160000);
  assert.equal(before.balance, 180000);
  assert.equal(financeSummary(value, getPeriod("monthly", 1, "2026-12-01")).spent, 0);
  item.paymentDates.push("2026-12-16");
  const after = cashFlow(value, "2026-12", "2026-11-30");
  assert.equal(after.expectedSessionsMonth, 0);
  assert.equal(after.fixedMonth, 160000);
  assert.equal(after.balance, before.balance);
  assert.equal(item.sessionDates.length, 2);
});

test("예상 학원비도 카드 이용 월과 실제 출금 월을 구분하고 과거 달에는 예상액을 소급하지 않는다", () => {
  const value = data();
  value.finance!.openingDate = "2026-11-01"; value.finance!.openingBalance = 500000;
  value.finance!.billingDay = 10; value.finance!.closingDay = 31; value.finance!.billingOffset = 1;
  value.finance!.fixedExpenses = [{ id: "class", date: "2026-11-18", amount: 160000, memo: "학원", method: "card", cadence: "sessions", sessionsPerPayment: 4, paymentDates: ["2026-11-18"], sessionDates: ["2026-11-18", "2026-11-25"] }];
  const december = cashFlow(value, "2026-12", "2026-11-30");
  assert.equal(december.expectedSessionsMonth, 160000);
  assert.equal(december.expectedSessionsCashOut, 0);
  assert.equal(december.dueThisMonth, 160000);
  assert.equal(december.balance, 340000);
  const january = cashFlow(value, "2027-01", "2026-11-30");
  assert.equal(january.dueThisMonth, 160000);
  assert.equal(january.balance, 180000);
  assert.equal(cashFlow(value, "2026-11", "2026-12-01").expectedSessionsMonth, 0);
});

test("수강 일정 변경·장기 간격·여러 회차·불규칙 기록을 예상 계산에 반영한다", () => {
  const item = { id: "class", date: "2026-11-18", amount: 160000, memo: "학원", cadence: "sessions" as const, sessionsPerPayment: 4, paymentDates: ["2026-11-18"], sessionDates: ["2026-11-18", "2026-11-25"] };
  assert.deepEqual(sessionForecast({ ...item, sessionIntervalDays: 14 }, "2026-12-01", "2026-12-31", "2026-11-30"), []);
  assert.deepEqual(sessionForecast({ ...item, sessionIntervalDays: 7, nextSessionDate: "2026-12-09" }, "2026-12-01", "2026-12-31", "2026-11-30"), ["2026-12-23"]);
  assert.deepEqual(sessionForecast({ ...item, sessionsPerPayment: 2 }, "2026-12-01", "2026-12-31", "2026-11-30"), ["2026-12-02", "2026-12-16", "2026-12-30"]);
  const irregular = { ...item, sessionDates: ["2026-11-18", "2026-11-20", "2026-11-25"] };
  assert.deepEqual(sessionForecast(irregular, "2026-12-01", "2026-12-31", "2026-11-30"), []);
  const value = data(); value.finance!.fixedExpenses = [{ ...item, sessionIntervalDays: 0 }];
  assert.equal(isFinance(value.finance), false);
  value.finance!.fixedExpenses = [{ ...item, nextSessionDate: "2026-11-01" }];
  assert.equal(isFinance(value.finance), false);
  value.finance!.fixedExpenses = [item];
  assert.equal(expectedSessionTotal(value, "2026-12-01", "2026-12-31", "2026-11-30"), 160000);
});

test("4회 수강을 마친 학원 결제 입력은 오늘 대신 12월 16일로 시작하고 중복 결제하지 않는다", () => {
  const item={id:"class",date:"2026-11-18",amount:160000,memo:"학원",cadence:"sessions" as const,sessionsPerPayment:4,paymentDates:["2026-11-18"],sessionDates:["2026-11-18","2026-11-25","2026-12-02","2026-12-09"]};
  assert.equal(sessionRecordDate(item,"paymentDates","2026-12-14"),"2026-12-16");
  assert.equal(sessionRecordDate(item,"sessionDates","2026-12-14"),"2026-12-16");
  const next=recordSession(item,"paymentDates","2026-12-16","2026-12-14");
  assert.equal(next.paymentDates!.length,2);assert.equal(next.sessionDates!.length,4);
  assert.deepEqual(recordSession(next,"paymentDates","2026-12-16","2026-12-14"),next);
  const value=data();value.finance!.fixedExpenses=[item];const before=cashFlow(value,"2026-12","2026-12-14");
  value.finance!.fixedExpenses=[next];const after=cashFlow(value,"2026-12","2026-12-14");
  assert.equal(after.fixedCashMonth,before.fixedCashMonth);assert.equal(after.balance,before.balance);
  assert.equal(after.expectedSessionsMonth,0);assert.ok(isFinance(value.finance));
});

test("수강 기록은 미래·시작일 이전·종료 이후를 거부하고 지나친 미기록 일정은 홈에 남는다", () => {
  const item={id:"class",date:"2026-11-18",amount:160000,memo:"학원",cadence:"sessions" as const,sessionIntervalDays:7,endMonth:"2026-12",paymentDates:["2026-11-18"],sessionDates:["2026-11-18","2026-11-25"]};
  assert.throws(()=>recordSession(item,"sessionDates","2026-12-16","2026-12-14"));
  assert.throws(()=>recordSession(item,"sessionDates","2026-11-17","2026-12-14"));
  assert.throws(()=>recordSession(item,"paymentDates","2027-01-01","2026-12-14"));
  assert.equal(sessionRecordDate(item,"sessionDates","2026-12-14"),"2026-12-02");
  const next=recordSession(item,"sessionDates","2026-12-02","2026-12-14");
  assert.equal(sessionRecordDate(next,"sessionDates","2026-12-14"),"2026-12-09");
  assert.deepEqual(recordSession(next,"sessionDates","2026-12-02","2026-12-14"),next);
});

test("홈의 수강·납입 일정은 완료한 청약을 숨기고 미완료 납입과 가까운 수강일만 보여준다", () => {
  const finance=emptyFinance();
  const saving={id:"saving",kind:"savings" as const,date:"2026-10-14",amount:100000,memo:"청약",method:"cash" as const,cadence:"monthly" as const};
  const lesson={id:"class",date:"2026-11-18",amount:160000,memo:"학원",cadence:"sessions" as const,paymentDates:["2026-11-18"],sessionDates:["2026-11-18","2026-11-25","2026-12-02","2026-12-09"]};
  finance.fixedExpenses=[saving,lesson,{...saving,id:"ended",endMonth:"2026-11"},{...saving,id:"later",date:"2026-12-30"}];
  const reminders=homeFixedReminders(finance,"2026-12-14");
  assert.deepEqual(reminders.map(({item,date,kind})=>[item.id,date,kind]),[["saving","2026-12-14","savings"],["class","2026-12-16","session"]]);
  const paid=completeFixedSaving(finance,saving.id,"2026-12",{date:"2026-12-14",amount:100000});
  assert.deepEqual(homeFixedReminders(paid,"2026-12-14").map(({item})=>item.id),["class"]);
  const before=cashFlow({...data(),finance},"2026-12","2026-12-14"),after=cashFlow({...data(),finance:paid},"2026-12","2026-12-14");
  assert.equal(before.balance,after.balance);assert.equal(after.savedMonth,100000);
});


test("월 현금 고정비는 잔액 계산 시작일과 무관하게 선택한 달만 합산한다", () => {
  const value = data();
  value.finance!.openingDate = "2026-11-01";
  value.finance!.openingBalance = 3000000;
  value.finance!.fixedExpenses = [
    { id: "rent", date: "2026-11-13", amount: 450000, memo: "월세", method: "cash" },
    { id: "card", date: "2026-11-10", amount: 10000, memo: "카드 구독", method: "card" },
    { id: "class", date: "2026-11-18", amount: 160000, memo: "학원", method: "cash", cadence: "sessions", sessionsPerPayment: 4, paymentDates: ["2026-11-18"], sessionDates: ["2026-11-18", "2026-11-25"] },
  ];
  const november = cashFlow(value, "2026-11", "2026-11-30");
  const december = cashFlow(value, "2026-12", "2026-11-30");
  assert.equal(november.fixedCashMonth, 610000);
  assert.equal(december.fixedCashMonth, 610000);
  assert.equal(december.fixedCashOut, 1220000);
  assert.equal(december.expectedSessionsMonth, 160000);
  assert.equal(december.balance, 1770000);
  value.finance!.openingDate = "2026-12-20";
  assert.equal(cashFlow(value, "2026-12", "2026-11-30").fixedCashMonth, 610000);
});


test("이달 소비는 카드·현금·고정비·할부를 한 번만 합산하고 카드 고정비는 출금 월로 표시한다", () => {
  const value = data();
  const finance = value.finance!;
  finance.openingDate = "2026-11-01";
  finance.fixedExpenses = [
    {id:"fixed-card",date:"2026-11-10",amount:30000,memo:"구독",method:"card",endMonth:"2026-11"},
    {id:"fixed-cash",date:"2026-11-12",amount:50000,memo:"현금 고정비",method:"cash"},
  ];
  finance.installments = [{id:"inst",date:"2026-12-01",amount:60000,months:3,memo:"할부"}];
  value.expenses = [
    {id:"card",date:"2026-11-05",amount:50000,category:"기타",memo:"카드"},
    {id:"cash",date:"2026-12-05",amount:10000,category:"기타",memo:"현금"},
  ];
  finance.payments.card = {gross:100000,split:2,method:"card",settled:true,settledDate:"2026-11-06"};
  const december = cashFlow(value, "2026-12", "2026-11-30");
  assert.equal(december.fixedCashMonth, 50000);
  assert.equal(december.fixedCardMonth, 30000);
  assert.equal(december.dueThisMonth, 130000);
  assert.equal(december.cardSettlements, 50000);
  assert.equal(december.cashMonth, 10000);
  assert.equal(december.outflowMonth, 210000);
  assert.equal(december.fixedMonthEntries.find((item) => item.id === "fixed-card")!.amount, 30000);
  assert.equal(cashFlow(value, "2026-11", "2026-11-30").fixedCardMonth, 0);
});


test("월말 잔액은 전월 잔액과 당월 입출금으로 일치하며 전월에 받은 정산을 다시 차감하지 않는다", () => {
  const value = data(); const finance = value.finance!;
  finance.openingDate = "2026-11-01";
  finance.openingBalance = 100000;
  finance.incomes = [{id:"income",date:"2026-11-01",amount:30000,memo:"수입"}];
  finance.savings = [{id:"saving",date:"2026-11-10",amount:20000,memo:"저축",direction:"deposit"}];
  value.expenses = [{id:"card",date:"2026-11-05",amount:50000,category:"기타",memo:"정산 카드"}];
  finance.payments.card = {gross:100000,split:2,method:"card",settled:true,settledDate:"2026-11-06"};
  const november = cashFlow(value,"2026-11","2026-11-30");
  const december = cashFlow(value,"2026-12","2026-11-30");
  assert.equal(november.balance,160000);
  assert.equal(december.monthOpeningBalance,november.balance);
  assert.equal(december.receivedMonth,0);
  assert.equal(december.cardSettlements,50000);
  assert.equal(december.outflowMonth,100000);
  assert.equal(december.balance,60000);
  for(const flow of [november,december]) assert.equal(flow.monthOpeningBalance+flow.incomeMonth+flow.receivedMonth-flow.outflowMonth-flow.savingsMonthTransfer,flow.balance);
});


test("월별 고정비 내역 합계와 분석의 현금·카드 고정비 합계는 같은 출금 기준이다", () => {
  const value = data(); const finance = value.finance!;
  finance.openingDate = "2026-11-01";
  finance.fixedExpenses = [
    {id:"rent",date:"2026-11-01",amount:50000,memo:"월세",method:"cash"},
    {id:"card",date:"2026-11-02",amount:30000,memo:"구독",method:"card"},
    {id:"utility",date:"2026-11-10",endMonth:"2026-11",amount:10000,memo:"가스",method:"card",kind:"utilities",cadence:"monthly"},
  ];
  for(const month of ["2026-11","2026-12","2027-01"]) {
    const entries = fixedOutflowsForMonth(value,month,"2026-11-30");
    const flow = cashFlow(value,month,"2026-11-30");
    assert.equal(entries.reduce((sum,item)=>sum+item.amount,0), flow.fixedCashMonth+flow.fixedCardMonth);
    assert.equal(flow.fixedMonthEntries.reduce((sum,item)=>sum+item.amount,0), entries.reduce((sum,item)=>sum+item.amount,0));
  }
  assert.equal(fixedOutflowsForMonth(value,"2026-11","2026-11-30").reduce((sum,item)=>sum+item.amount,0),50000);
  assert.equal(fixedOutflowsForMonth(value,"2026-12","2026-11-30").reduce((sum,item)=>sum+item.amount,0),90000);
});


test("12월 1일 소비는 등록 지출만, 출금 예정은 전월 카드·당월 고정비·할부로 분리한다", () => {
  const value = data(); const finance = value.finance!;
  finance.openingDate = "2026-11-01";
  finance.billingDay = 15; finance.closingDay = 31; finance.billingOffset = 1;
  value.expenses = [{id:"nov-card",date:"2026-11-10",amount:100000,category:"기타",memo:"전월 카드"}];
  finance.payments["nov-card"] = {gross:100000,split:1,method:"card",settled:false,settledDate:"2026-11-10"};
  finance.fixedExpenses = [{id:"rent",date:"2026-11-12",amount:50000,memo:"월세",method:"cash"}];
  finance.installments = [{id:"installment",date:"2026-12-01",amount:60000,months:3,memo:"할부"}];
  const first = monthlyOutlook(value,"2026-12","2026-12-01");
  assert.equal(first.consumed,0); assert.equal(first.count,0);
  assert.equal(first.card,100000); assert.equal(first.fixedCash,50000); assert.equal(first.installments,20000);
  assert.equal(first.pending,170000);
  value.expenses.push({id:"dec-card",date:"2026-12-02",amount:20000,category:"기타",memo:"12월 소비"});
  finance.payments["dec-card"] = {gross:40000,split:2,method:"card",settled:false,settledDate:"2026-12-02"};
  const second = monthlyOutlook(value,"2026-12","2026-12-02");
  assert.equal(second.consumed,20000); assert.equal(second.count,1); assert.equal(second.pending,170000);
  const afterPayment = monthlyOutlook(value,"2026-12","2026-12-16");
  assert.equal(afterPayment.pending,0);assert.equal(afterPayment.card,100000);assert.equal(afterPayment.fixedCash,50000);assert.equal(afterPayment.installments,20000);
  const previousMonth = monthlyOutlook(value,"2026-11","2026-12-01");
  assert.equal(previousMonth.pending,0);assert.equal(previousMonth.fixedCash,50000);
  assert.equal(monthlyOutlook(value,"2027-01","2026-12-02").consumed,0);
});

test("월 고정비는 실제 학원 결제와 예상 재결제를 보존하고 남은 예정액은 실제 결제를 다시 넣지 않는다", () => {
  const value = data();
  value.finance!.fixedExpenses = [{id:"class",date:"2026-12-01",amount:160000,memo:"학원",method:"cash",cadence:"sessions",sessionsPerPayment:4,paymentDates:["2026-12-01"],sessionDates:[],sessionIntervalDays:7,nextSessionDate:"2026-12-02"}];
  const result = monthlyOutlook(value,"2026-12","2026-12-01");
  assert.equal(result.fixedCash,320000);
  assert.equal(result.fixedEntries[0].expected,160000);
  assert.equal(result.pending,160000);
  assert.equal(cashFlow(value,"2026-12","2026-12-01").fixedCashMonth,320000);
});

test("결제일과 월세 날짜가 지나도 월 출금 내역은 유지하고 남은 예정액만 줄인다", () => {
  const value=data(),finance=value.finance!;
  finance.openingDate="2026-11-01";finance.billingDay=10;
  value.expenses=[{id:"card",date:"2026-11-08",amount:60000,category:"기타",memo:"카드"},{id:"cash",date:"2026-12-04",amount:3000,category:"기타",memo:"현금"}];
  finance.payments.card={gross:100000,split:2,shares:[60000,40000],method:"card",settled:false,settledDate:"2026-11-08"};
  finance.fixedExpenses=[{id:"rent",date:"2026-11-13",amount:450000,memo:"월세",method:"cash"},{id:"subscription",date:"2026-11-02",amount:20000,memo:"구독",method:"card"},{id:"insurance",date:"2026-11-15",amount:60000,memo:"보험",method:"cash"}];
  finance.installments=[{id:"installment",date:"2026-12-01",amount:90000,months:3,memo:"할부"}];
  finance.debtRepayments=[{id:"debt",date:"2026-12-10",amount:10000,memo:"상환"}];
  const initial=monthlyOutlook(value,"2026-12","2026-12-01");
  assert.equal(initial.pending,660000);
  for(const asOf of ["2026-12-10","2026-12-11","2026-12-14","2026-12-31","2027-01-20"]) {
    const outlook=monthlyOutlook(value,"2026-12",asOf),flow=cashFlow(value,"2026-12",asOf);
    assert.equal(outlook.card,100000);assert.equal(outlook.fixedCash,510000);assert.equal(outlook.fixedCard,20000);assert.equal(outlook.installments,30000);
    assert.equal(outlook.card+outlook.fixedCash+outlook.fixedCard+outlook.installments+flow.cashMonth+flow.repaidMonth+flow.debtRepaymentMonth,flow.outflowMonth);
    assert.equal(flow.outflowMonth,673000);
  }
  assert.equal(monthlyOutlook(value,"2026-12","2026-12-11").pending,510000);
  assert.equal(monthlyOutlook(value,"2026-12","2026-12-14").pending,60000);
  assert.equal(monthlyOutlook(value,"2026-12","2026-12-31").pending,0);
});

test("지난달 조회의 카드·고정비·할부와 받은 정산은 선택한 달 기준으로 남는다", () => {
  const value=data(),finance=value.finance!;finance.billingDay=10;
  value.expenses=[{id:"card",date:"2026-10-05",amount:50000,category:"기타",memo:"10월 카드"}];
  finance.payments.card={gross:100000,split:2,method:"card",settled:false,settledDate:"2026-10-05",settlements:[{count:1,date:"2026-12-01"}]};
  finance.fixedExpenses=[{id:"rent",date:"2026-10-13",amount:450000,memo:"월세",method:"cash"}];
  finance.installments=[{id:"installment",date:"2026-10-01",amount:90000,months:3,memo:"할부"}];
  const past=monthlyOutlook(value,"2026-11","2026-12-14");
  assert.equal(past.card,100000);assert.equal(past.fixedCash,450000);assert.equal(past.installments,30000);assert.equal(past.cardSettlements,0);assert.equal(past.pending,0);
});


test("이전 달 초과로 적용 예산이 0원이 되어도 원래 주간 배정액을 보존한다", () => {
  const value = data();
  value.finance!.months = {"2026-11":{budget:471429,groceries:15000},"2026-12":{budget:531429,groceries:15000}};
  value.expenses = [
    {id:"nov",date:"2026-11-30",amount:601501,category:"기타",memo:"11월"},
    {id:"dec",date:"2026-12-02",amount:153767,category:"기타",memo:"12월"},
  ];
  const period = getPeriod("weekly",1,"2026-12-02");
  assert.equal(period.start,"2026-12-01"); assert.equal(period.end,"2026-12-06");
  const summary = financeSummary(value,period,"2026-12-02");
  assert.equal(summary.baseBudget,102857);
  assert.equal(summary.carried,130072);
  assert.equal(summary.budget,0);
  assert.equal(summary.spent,153767);
  assert.equal(summary.remaining,-153767);
  const tomorrow = dailySpendingAllowance(value,"2026-12-03","2026-12-02");
  assert.equal(tomorrow.available,0);
  assert.equal(tomorrow.days,4);
});


test("각자 다른 부담액은 본인 소비와 사람별 정산·카드 출금에 같은 금액으로 반영한다",()=>{
 const value=data(); const finance=value.finance!;
 finance.openingDate="2026-11-01"; finance.openingBalance=200000;
 value.expenses=[{id:"custom",date:"2026-11-10",amount:20000,category:"데이트",memo:"각자 다르게"}];
 const payment=finance.payments.custom={gross:100000,split:3,shares:[20000,30000,50000],method:"card" as const,settled:false,settledDate:"2026-11-10",settlements:[{person:2,count:1,date:"2026-11-11"}]};
 assert.ok(isFinance(finance)); assert.equal(paymentOwnAmount(payment),20000);
 assert.deepEqual(settlementSummary(payment),{people:2,count:1,total:80000,receivedAmount:50000,outstanding:30000});
 assert.equal(settlementSummary(payment,20000,"2026-11-10").receivedAmount,0);
 const november=cashFlow(value,"2026-11","2026-11-30");
 assert.equal(november.monthSpent,20000);assert.equal(november.received,50000);assert.equal(november.balance,250000);
 const december=cashFlow(value,"2026-12","2026-11-30");
 assert.equal(december.cardOut,100000);assert.equal(december.cardSettlements,50000);assert.equal(december.balance,150000);
 assert.equal(settlementCarryover(value,"2026-12").receivable,30000);
});

test("다른 사람이 결제한 불균등 정산은 내 부담액만 송금하고 원 단위로 배분한다",()=>{
 const value=data(); const finance=value.finance!;
 finance.openingDate="2026-11-01";finance.openingBalance=100000;
 value.expenses=[{id:"other",date:"2026-11-10",amount:10000,category:"데이트",memo:""}];
 const payment=finance.payments.other={gross:50000,split:2,shares:[10000,40000],paidBy:"other" as const,method:"card" as const,settled:false,settledDate:"2026-11-10",repayments:[{amount:10000,date:"2026-11-11"}]};
 assert.ok(isFinance(finance));assert.equal(payableSummary(payment).total,10000);assert.equal(payableSummary(payment).outstanding,0);
 assert.equal(cashFlow(value,"2026-11").balance,90000);
 payment.repayments[0].amount=11000;assert.equal(isFinance(finance),false);
 for(let gross=1;gross<=100;gross++) for(let split=2;split<=7;split++) {
  const shares=equalPaymentShares(gross,split);assert.equal(shares.reduce((sum,n)=>sum+n,0),gross);assert.equal(shares[0],Math.ceil(gross/split));
 }
});

test("불균등 배분은 합계 오류와 중복·범위 밖 정산 기록을 거부한다",()=>{
 const payment={gross:50000,split:3,shares:[10000,20000,20000],method:"card" as const,settled:false,settledDate:"2026-11-10",settlements:[{person:1,count:1,date:"2026-11-11"}]};
 assert.ok(validPaymentShares(payment));
 assert.equal(validPaymentShares({...payment,shares:[10000,20000,19000]}),false);
 assert.equal(validPaymentShares({...payment,shares:[10000,40000]}),false);
 assert.equal(validPaymentShares({...payment,shares:[10000,-1,40001]}),false);
 assert.equal(validPaymentShares({...payment,settlements:[...payment.settlements,...payment.settlements]}),false);
 assert.equal(validPaymentShares({...payment,settlements:[{person:3,count:1,date:"2026-11-11"}]}),false);
 assert.equal(validPaymentShares({...payment,settlements:[{count:1,date:"2026-11-11"}]}),false);
 assert.equal(validPaymentShares({...payment,shares:undefined}),false);
 assert.ok(validPaymentShares({...payment,shares:[0,25000,25000],settlements:[]}));
});

test("금액 계산기는 사칙연산·괄호·나눗셈을 계산하고 실행 코드와 0 나눗셈을 거부한다",()=>{
 assert.equal(calculateMoneyExpression("12,000 + 8000"),20000);
 assert.equal(calculateMoneyExpression("(12000+8000)÷2"),10000);
 assert.equal(calculateMoneyExpression("10000+2000×3−1000"),15000);
 assert.equal(calculateMoneyExpression("10000/3"),3333);
 assert.equal(calculateMoneyExpression("0"),0);
 for(const bad of ["", "1/0", "-1", "100000001", "2++", "(1+2", "alert(1)", "1;2", "1e4", "NaN"]) assert.equal(calculateMoneyExpression(bad),null);
});


test("저장 기록의 소비 금액은 직접 배분한 내 부담액과 일치해야 하며 전액 정산의 0원 부담을 허용한다",()=>{
 const value=data();value.isDemo=false;
 value.expenses=[{id:"share",date:"2026-11-10",amount:0,category:"기타",memo:"전액 정산"}];
 value.finance!.payments.share={gross:10000,split:2,shares:[0,10000],method:"card",settled:false,settledDate:"2026-11-10"};
 assert.ok(isPocketData(value));
 value.expenses[0].amount=1;assert.equal(isPocketData(value),false);
 value.expenses[0].amount=0;value.finance!.payments.share.shares=undefined;assert.equal(isPocketData(value),false);
});

test("빌린 돈 상환은 현금에서만 차감하고 소비와 생활 예산에는 넣지 않는다", () => {
 const value=data();value.finance!.openingDate="2026-11-01";value.finance!.openingBalance=560000;
 value.finance!.debtRepayments=[{id:"debt",date:"2026-12-10",amount:310000,memo:"상환"}];
 assert.equal(cashFlow(value,"2026-11").balance,560000);assert.equal(cashFlow(value,"2026-12").balance,250000);
 assert.equal(cashFlow(value,"2026-12").debtRepaymentMonth,310000);assert.equal(cashFlow(value,"2027-01").outflowMonth,0);
 assert.equal(monthlyOutlook(value,"2026-12","2026-12-10").consumed,0);assert.equal(financeSummary(value,getPeriod("monthly",1,"2026-12-10")).spent,0);
 assert.ok(isPocketData(value));
});

function statementData() {
 const value=data();value.finance!.openingDate="2026-11-01";value.finance!.openingBalance=200000;
 value.expenses=[{id:"a",date:"2026-11-02",amount:30000,category:"기타",memo:"첫 결제"},{id:"b",date:"2026-11-03",amount:20000,category:"여가",memo:"두 번째 결제"}];
 value.finance!.payments.a={gross:60000,split:2,method:"card",settled:false,settledDate:"2026-11-02"};
 value.finance!.payments.b={gross:40000,split:2,method:"card",settled:false,settledDate:"2026-11-03"};return value;
}

test("상대 정산표 합계를 한 번 넣으면 카테고리와 관계없이 받을 총액에서 상쇄한다", () => {
 const value=statementData();const before=cashFlow(value,"2026-12");
 const next=addSettlementPayable(value,{id:"statement",date:"2026-12-10",amount:30000,memo:"상대 정산표"});
 const net=settlementNetting(next,"2026-12");assert.equal(net.receivable,50000);assert.equal(net.payable,30000);assert.equal(net.netReceivable,20000);assert.equal(net.matched,30000);
 assert.equal(settlementCarryover(next,"2026-12").receivable,20000);assert.equal(settlementCarryover(next,"2026-12").payable,0);
 assert.equal(cashFlow(next,"2026-12").balance,before.balance);assert.equal(cashFlow(next,"2026-12").receivedMonth,0);assert.equal(cashFlow(next,"2026-12").repaidMonth,0);
 assert.equal(cashFlow(next,"2026-11").balance,cashFlow(value,"2026-11").balance);assert.equal(cashFlow(next,"2026-11").receivable,50000);
 assert.equal(financeSummary(next,getPeriod("monthly",1,"2026-12-10")).spent,30000);assert.ok(isPocketData(next));
});

test("정산표와 상쇄한 차액만 한 번에 수령하고 이후 월에도 현금을 중복 가산하지 않는다", () => {
 const value=addSettlementPayable(statementData(),{id:"statement",date:"2026-12-10",amount:30000,memo:"상대 정산표"});
 const next=recordNetSettlement(value,"received",20000,"2026-12-10");
 assert.equal(settlementNetting(next,"2026-12").netReceivable,0);assert.equal(settlementCarryover(next,"2026-12").receivable,0);
 assert.equal(cashFlow(next,"2026-12").receivedMonth,20000);assert.equal(cashFlow(next,"2026-12").balance,120000);
 assert.equal(cashFlow(next,"2027-01").receivedMonth,0);assert.equal(cashFlow(next,"2027-01").balance,120000);
 assert.ok(isPocketData(next));assert.throws(()=>recordNetSettlement(next,"received",1,"2026-12-10"));
});

test("상대 정산표가 더 크면 보낼 차액만 송금하고 초과 송금은 거부한다", () => {
 const value=addSettlementPayable(statementData(),{id:"statement",date:"2026-12-10",amount:70000,memo:"정산표"});
 assert.equal(settlementNetting(value,"2026-12").netPayable,20000);assert.equal(settlementCarryover(value,"2026-12").payable,20000);
 const next=recordNetSettlement(value,"sent",20000,"2026-12-10");
 assert.equal(settlementNetting(next,"2026-12").netPayable,0);assert.equal(cashFlow(next,"2026-12").repaidMonth,20000);assert.equal(cashFlow(next,"2026-12").balance,80000);
 assert.ok(isPocketData(next));assert.throws(()=>recordNetSettlement(next,"sent",1,"2026-12-10"));
});

test("부분 수령·정산표 수정 및 삭제 시 차액을 다시 계산하고 당월 미수금은 다음 달부터 상쇄한다", () => {
 const value=addSettlementPayable(statementData(),{id:"statement",date:"2026-12-10",amount:30000,memo:"정산표"});
 const partial=recordNetSettlement(value,"received",10000,"2026-12-10");assert.equal(settlementNetting(partial,"2026-12").netReceivable,10000);
 const edited=structuredClone(partial);edited.expenses.find((item)=>item.id==="statement")!.amount=20000;edited.finance!.payments.statement.gross=20000;
 assert.equal(settlementNetting(edited,"2026-12").netReceivable,20000);
 edited.expenses=edited.expenses.filter((item)=>item.id!=="statement");assert.equal(settlementNetting(edited,"2026-12").netReceivable,40000);
 value.expenses.push({id:"current",date:"2026-12-10",amount:5000,category:"기타",memo:"당월 결제"});value.finance!.payments.current={gross:10000,split:2,method:"card",settled:false,settledDate:"2026-12-10"};
 assert.equal(settlementNetting(value,"2026-12").receivable,50000);assert.equal(settlementNetting(value,"2027-01").receivable,55000);
});

test("정산표 합계를 고치면 기존 한 건을 수정하며 0원으로 비우면 상쇄를 해제한다", () => {
 const original=statementData();const entry={id:"statement",date:"2026-12-10",amount:30000,memo:"정산표"};
 const first=addSettlementPayable(original,entry);const edited=addSettlementPayable(first,{...entry,amount:40000});
 assert.equal(edited.expenses.length,original.expenses.length+1);assert.equal(settlementNetting(edited,"2026-12").netReceivable,10000);
 const cleared=addSettlementPayable(edited,{...entry,amount:0});assert.equal(cleared.expenses.length,original.expenses.length);assert.equal(settlementNetting(cleared,"2026-12").netReceivable,50000);
 assert.ok(isPocketData(cleared));assert.throws(()=>addSettlementPayable(original,{...entry,id:"a"}));
});

test("보낼 정산의 완료·취소는 실제 송금만 현금에 반영하고 삭제하면 기록을 제거한다", () => {
 const entry={id:"statement",date:"2026-12-10",amount:30000,memo:"정산표"};
 const pending=saveSettlementStatement(statementData(),entry,false);
 const done=setPayableCompleted(pending,"statement",true,"2026-12-11");
 assert.equal(done.finance!.payments.statement.settled,true);assert.equal(cashFlow(done,"2026-12").repaidMonth,30000);
 assert.equal(cashFlow(done,"2026-12").balance,70000);
 const again=setPayableCompleted(done,"statement",true,"2026-12-11");assert.equal(cashFlow(again,"2026-12").repaidMonth,30000);
 const canceled=setPayableCompleted(done,"statement",false,"2026-12-11");assert.equal(cashFlow(canceled,"2026-12").repaidMonth,0);
 const deleted=removeSettlementPayable(done,"statement");assert.equal(deleted.expenses.some((item)=>item.id==="statement"),false);assert.equal(deleted.finance!.payments.statement,undefined);assert.equal(cashFlow(deleted,"2026-12").repaidMonth,0);assert.ok(isPocketData(deleted));
 assert.throws(()=>removeSettlementPayable(done,"a"));
});

test("상쇄 후 정산 완료 버튼은 차액만 반영하고 반복 완료·수정 시 중복 송금하지 않는다", () => {
 const entry={id:"statement",date:"2026-12-10",amount:30000,memo:"정산표"};
 const pending=saveSettlementStatement(statementData(),entry,false),done=completeNetSettlement(pending,"2026-12","2026-12-11","cash");
 assert.equal(done.finance!.payments.statement.settled,true);assert.equal(cashFlow(done,"2026-12").receivedMonth,20000);assert.equal(cashFlow(done,"2026-12").repaidMonth,0);
 const again=completeNetSettlement(done,"2026-12","2026-12-11","cash");assert.equal(cashFlow(again,"2026-12").receivedMonth,20000);
 const edited=saveSettlementStatement(done,entry);assert.equal(edited.finance!.payments.statement.settled,true);assert.equal(cashFlow(edited,"2026-12").repaidMonth,0);
 const sent=saveSettlementStatement(statementData(),entry,true);assert.equal(cashFlow(sent,"2026-12").repaidMonth,30000);assert.equal(sent.finance!.payments.statement.settled,true);
 assert.ok(isPocketData(done));
});

test("상쇄 완료는 미정산을 닫고 실제 입금·송금과 현금 잔액을 바꾸지 않는다", () => {
 const pending=saveSettlementStatement(statementData(),{id:"statement",date:"2026-12-10",amount:30000,memo:"정산표"},false);
 const before=cashFlow(pending,"2026-12"),done=completeNetSettlement(pending,"2026-12","2026-12-11");
 assert.equal(cashFlow(done,"2026-12").receivedMonth,0);assert.equal(cashFlow(done,"2026-12").repaidMonth,0);
 assert.equal(cashFlow(done,"2026-12").balance,before.balance);assert.equal(cashFlow(done,"2026-12").receivable,0);
 assert.equal(settlementCarryover(done,"2026-12").receivable,0);assert.equal(settlementCarryover(done,"2026-12").payable,0);
 assert.equal(settlementNetting(done,"2026-12").netReceivable,0);
 assert.equal(cashFlow(done,"2026-11").receivable,50000);assert.equal(cashFlow(done,"2026-11").balance,cashFlow(pending,"2026-11").balance);
 assert.equal(cashFlow(done,"2027-01").receivable,0);assert.equal(cashFlow(done,"2027-01").balance,before.balance);
 const again=completeNetSettlement(done,"2026-12","2026-12-12");assert.deepEqual(again.finance!.payments,done.finance!.payments);
 assert.ok(isPocketData(done));
});

test("보낼 차액도 상쇄와 실제 송금을 구분하며 상쇄 완료를 반복해도 금액이 늘지 않는다", () => {
 const pending=saveSettlementStatement(statementData(),{id:"statement",date:"2026-12-10",amount:70000,memo:"정산표"},false);
 const offset=completeNetSettlement(pending,"2026-12","2026-12-11","offset"),sent=completeNetSettlement(pending,"2026-12","2026-12-11","cash");
 assert.equal(cashFlow(offset,"2026-12").balance,100000);assert.equal(cashFlow(offset,"2026-12").repaidMonth,0);
 assert.equal(cashFlow(offset,"2026-12").payable,0);assert.equal(settlementNetting(offset,"2026-12").netPayable,0);
 assert.equal(cashFlow(sent,"2026-12").balance,80000);assert.equal(cashFlow(sent,"2026-12").repaidMonth,20000);
 assert.ok(isPocketData(offset));assert.ok(isPocketData(sent));
});

test("잘못 입금 처리한 기록을 상쇄로 바꾸면 현금만 정정하고 이전 달과 완료 상태를 보존한다", () => {
 const pending=saveSettlementStatement(statementData(),{id:"statement",date:"2026-12-10",amount:30000,memo:"정산표"},false);
 const wrong=completeNetSettlement(pending,"2026-12","2026-12-10","cash");
 const corrected=structuredClone(wrong);
 for(const p of Object.values(corrected.finance!.payments)) {
   p.nonCashSettlements=[...(p.nonCashSettlements??[]),...(p.cashReceipts??[])];p.cashReceipts=[];
 }
 assert.equal(cashFlow(wrong,"2026-12").balance-cashFlow(corrected,"2026-12").balance,20000);
 assert.equal(settlementCarryover(corrected,"2026-12").receivable,0);assert.equal(settlementCarryover(corrected,"2027-01").receivable,0);
 assert.equal(corrected.finance!.payments.statement.settled,true);
 assert.equal(cashFlow(corrected,"2026-11").balance,cashFlow(wrong,"2026-11").balance);
 assert.ok(isPocketData(corrected));
 corrected.finance!.payments.b.nonCashSettlements!.push({amount:1,date:"2026-12-10"});assert.equal(isFinance(corrected.finance),false);
});

test("보낼 정산의 상쇄 완료와 취소는 송금을 만들지 않는다", () => {
 const entry={id:"statement",date:"2026-12-10",amount:30000,memo:"정산표"};
 const done=saveSettlementStatement(statementData(),entry,true,"offset");
 assert.equal(cashFlow(done,"2026-12").repaidMonth,0);assert.equal(payableSummary(done.finance!.payments.statement).outstanding,0);
 const edited=saveSettlementStatement(done,entry);assert.deepEqual(edited.finance!.payments.statement.nonCashSettlements,done.finance!.payments.statement.nonCashSettlements);
 const canceled=setPayableCompleted(done,"statement",false,"2026-12-11");assert.equal(payableSummary(canceled.finance!.payments.statement).outstanding,30000);
 assert.ok(isPocketData(done));assert.ok(isPocketData(canceled));
});

test("개별 친구 송금은 데이트 받을 돈과 자동 상쇄하지 않고 선택한 방향만 완료한다", () => {
 const value=statementData();value.finance!.nettingFrom="2026-12-10";
 value.expenses.push({id:"friend",date:"2026-11-07",amount:50000,category:"여가",memo:"친구에게 송금"});
 value.finance!.payments.friend={gross:50000,split:1,method:"card",paidBy:"other",settled:false,settledDate:"2026-11-07"};
 const net=settlementNetting(value,"2026-12");assert.equal(net.matched,0);assert.equal(net.netReceivable,50000);assert.equal(net.netPayable,50000);
 assert.throws(()=>completeNetSettlement(value,"2026-12","2026-12-14","cash"));
 const received=completeNetSettlement(value,"2026-12","2026-12-14","cash","received");
 assert.equal(cashFlow(received,"2026-12").receivedMonth,50000);assert.equal(cashFlow(received,"2026-12").repaidMonth,0);
 assert.equal(received.finance!.payments.friend.settled,false);assert.equal(settlementCarryover(received,"2026-12").payable,50000);
 const sent=completeNetSettlement(value,"2026-12","2026-12-14","cash","sent");
 assert.equal(cashFlow(sent,"2026-12").receivedMonth,0);assert.equal(cashFlow(sent,"2026-12").repaidMonth,50000);assert.equal(settlementCarryover(sent,"2026-12").receivable,50000);
});

test("상대 정산표만 상쇄 대상이며 별개 친구 송금 금액은 그대로 남는다", () => {
 const value=addSettlementPayable(statementData(),{id:"statement",date:"2026-12-10",amount:30000,memo:"상대 표"});
 value.expenses.push({id:"friend",date:"2026-11-07",amount:27750,category:"여가",memo:"친구에게 송금"});
 value.finance!.payments.friend={gross:27750,split:1,method:"cash",paidBy:"other",settled:false,settledDate:"2026-11-07"};
 const net=settlementNetting(value,"2026-12");assert.equal(net.matched,30000);assert.equal(net.offsets.friend,undefined);assert.equal(net.netReceivable,20000);assert.equal(net.netPayable,27750);
 const done=completeNetSettlement(value,"2026-12","2026-12-14","offset","received");
 assert.equal(cashFlow(done,"2026-12").receivedMonth,0);assert.equal(done.finance!.payments.friend.settled,false);assert.equal(settlementCarryover(done,"2026-12").payable,27750);
 assert.ok(isPocketData(done));
});

test("월 카드값은 일반 사용·카드 고정비·할부를 한 번씩 합산하고 미래 고정비와 정산도 중복하지 않는다", () => {
 const value=data(),finance=value.finance!;finance.openingDate="2026-12-01";
 value.expenses=[{id:"card",date:"2026-12-02",amount:20000,category:"기타",memo:"결제"}];
 finance.payments.card={gross:40000,split:2,method:"card",settled:true,settledDate:"2026-12-03"};
 finance.fixedExpenses=[{id:"card-fixed",date:"2026-12-25",amount:10000,memo:"카드 구독",method:"card"},{id:"cash-fixed",date:"2026-12-10",amount:50000,memo:"현금",method:"cash"}];
 finance.installments=[{id:"installment",date:"2027-01-01",amount:30000,months:3,memo:"할부"}];
 const first=cardBillSummary(value,"2027-01","2026-12-01"),after=cardBillSummary(value,"2027-01","2026-12-26");
 assert.equal(first.spending,40000);assert.equal(first.fixed,10000);assert.equal(first.installments,10000);assert.equal(first.total,60000);
 assert.equal(after.total,first.total);assert.equal(after.received,20000);
 assert.equal(after.spending+after.fixed+after.installments,after.total);
 const january=cashFlow(value,"2027-01","2026-12-14");assert.equal(after.total+january.fixedCashMonth+january.cashMonth+january.repaidMonth+january.debtRepaymentMonth,january.outflowMonth);
});

test("출금월의 카드 이용 기간은 마감일·출금 간격·짧은 달에 맞는다", () => {
 const finance=emptyFinance();finance.closingDay=31;finance.billingOffset=1;
 assert.deepEqual(cardUsagePeriod(finance,"2027-01"),{start:"2026-12-01",end:"2026-12-31"});
 finance.closingDay=14;
 const period=cardUsagePeriod(finance,"2027-01");assert.deepEqual(period,{start:"2026-11-15",end:"2026-12-14"});
 assert.ok(cardPaymentDate(finance,period.start).startsWith("2027-01"));assert.ok(cardPaymentDate(finance,period.end).startsWith("2027-01"));
 finance.closingDay=31;finance.billingOffset=0;assert.deepEqual(cardUsagePeriod(finance,"2027-02"),{start:"2027-02-01",end:"2027-02-28"});
});

function prepaidData() {
 const value=data(),finance=value.finance!;finance.openingDate="2026-12-01";finance.openingBalance=100000;
 value.expenses=[{id:"card",date:"2026-12-01",amount:20000,category:"여가",memo:"결제"}];
 finance.payments.card={gross:40000,split:2,method:"card",settled:true,settledDate:"2026-12-02"};
 return value;
}

test("받은 정산금 즉시 카드 납부는 받은 달 현금을 늘리지 않고 다음 청구액에서 한 번만 뺀다", () => {
 const value=prepaidData(),without=cashFlow(value,"2027-01","2026-12-14");
 value.finance!.settlementCardPrepaymentFrom="2026-12-01";
 const december=cashFlow(value,"2026-12","2026-12-14"),january=cashFlow(value,"2027-01","2026-12-14");
 assert.equal(december.receivedMonth,20000);assert.equal(december.cardPrepaymentMonth,20000);assert.equal(december.balance,100000);
 assert.equal(december.outflowMonth,20000);assert.equal(january.cardPrepaidMonth,20000);assert.equal(january.cardPrepaymentMonth,0);
 assert.equal(january.outflowMonth,20000);assert.equal(cardBillSummary(value,"2027-01","2026-12-14").total,20000);
 assert.equal(january.balance,80000);assert.equal(january.balance,without.balance);
 assert.equal(january.monthOpeningBalance,december.balance);
 assert.equal(settlementCardPrepayments(value,"2026-12-14").length,1);assert.ok(isPocketData(value));
});

test("같은 달 받은 정산·선결제·남은 카드 출금을 합해도 실제 현금은 중복 차감하지 않는다", () => {
 const value=prepaidData(),finance=value.finance!;finance.settlementCardPrepaymentFrom="2026-12-01";
 value.expenses[0].date="2026-11-10";
 finance.payments.card.settledDate="2026-12-02";
 const flow=cashFlow(value,"2026-12","2026-12-14"),bill=cardBillSummary(value,"2026-12","2026-12-14");
 assert.equal(flow.cardPrepaymentMonth,20000);assert.equal(bill.total,20000);assert.equal(flow.outflowMonth,40000);assert.equal(flow.balance,80000);
 assert.equal(flow.monthOpeningBalance+flow.incomeMonth+flow.receivedMonth-flow.outflowMonth-flow.savingsMonthTransfer,flow.balance);
});

test("상쇄·현금 지출의 정산·적용일 이전 수령은 카드 선결제로 만들지 않는다", () => {
 const value=prepaidData(),finance=value.finance!;finance.settlementCardPrepaymentFrom="2026-12-03";
 assert.equal(settlementCardPrepayments(value,"2026-12-14").length,0);
 finance.settlementCardPrepaymentFrom="2026-12-01";finance.payments.card.method="cash";
 assert.equal(settlementCardPrepayments(value,"2026-12-14").length,0);
 finance.payments.card.method="card";finance.payments.card.settled=false;finance.payments.card.settlements=[];finance.payments.card.nonCashSettlements=[{amount:20000,date:"2026-12-02"}];
 assert.equal(settlementCardPrepayments(value,"2026-12-14").length,0);assert.equal(cashFlow(value,"2026-12","2026-12-14").cardPrepaymentMonth,0);
});

test("정산금 선결제는 과거 현금을 소급하지 않고 남은 미수금이나 이후 정산을 먼저 빼지 않는다", () => {
 const value=prepaidData(),finance=value.finance!;finance.settlementCardPrepaymentFrom="2026-12-01";
 finance.payments.card={gross:60000,split:3,method:"card",settled:false,settledDate:"2026-12-02",settlements:[{count:1,date:"2026-12-02"},{count:1,date:"2026-12-20"}]};
 assert.equal(cardBillSummary(value,"2027-01","2026-12-14").prepaid,20000);assert.equal(cardBillSummary(value,"2027-01","2026-12-21").prepaid,40000);
 assert.equal(cashFlow(value,"2026-11","2026-12-21").cardPrepaymentMonth,0);
 assert.equal(cashFlow(value,"2026-12","2026-12-14").cardPrepaymentMonth,20000);
});

test("이미 출금된 카드 사용분의 늦은 정산은 다음 청구에 적용하고 과거 카드값을 바꾸지 않는다", () => {
 const value=prepaidData(),finance=value.finance!;finance.openingDate="2026-11-01";finance.settlementCardPrepaymentFrom="2026-12-01";
 value.expenses[0].date="2026-10-01";finance.payments.card.settledDate="2026-12-20";
 value.expenses.push({id:"next",date:"2026-12-01",amount:30000,category:"기타",memo:"다음 청구"});finance.payments.next={gross:30000,split:1,method:"card",settled:false,settledDate:"2026-12-01"};
 const records=settlementCardPrepayments(value,"2026-12-21");assert.equal(records[0].month,"2027-01");
 assert.equal(cardBillSummary(value,"2026-11","2026-12-21").total,40000);assert.equal(cardBillSummary(value,"2027-01","2026-12-21").total,10000);
});

test("선결제한 잔액은 청구액을 음수로 만들지 않고 이후 청구까지 이월한다", () => {
 const value=prepaidData(),finance=value.finance!;finance.openingDate="2026-11-01";finance.settlementCardPrepaymentFrom="2026-12-01";
 value.expenses[0].date="2026-10-01";finance.payments.card.settledDate="2026-12-20";
 value.expenses.push({id:"next",date:"2027-01-01",amount:30000,category:"기타",memo:"2월 청구"});finance.payments.next={gross:30000,split:1,method:"card",settled:false,settledDate:"2026-12-01"};
 assert.equal(cardBillSummary(value,"2027-01","2027-01-02").total,0);assert.equal(cardBillSummary(value,"2027-02","2027-01-02").total,10000);
 const a=cashFlow(value,"2027-02","2027-01-02"),b=cashFlow({...value,finance:{...finance,settlementCardPrepaymentFrom:undefined}},"2027-02","2027-01-02");assert.equal(a.balance,b.balance);
});

test("현금으로 받은 카드 환급은 수입으로 유지하고 정산금 선결제에 섞지 않는다", () => {
 const value=prepaidData();value.finance!.settlementCardPrepaymentFrom="2026-12-01";
 value.finance!.incomes=[{id:"refund",date:"2026-12-10",amount:28600,memo:"현금 환급"}];
 const flow=cashFlow(value,"2026-12","2026-12-14");assert.equal(flow.incomeMonth,28600);assert.equal(flow.cardPrepaymentMonth,20000);assert.equal(flow.balance,128600);
 assert.equal(cardBillSummary(value,"2027-01","2026-12-14").total,20000);
});

test("미래 시작 잔액에서 과거를 역산할 때 정산 수입과 선결제 출금을 함께 되돌린다", () => {
 const value=prepaidData();value.finance!.openingDate="2027-01-01";value.finance!.openingBalance=100000;value.finance!.settlementCardPrepaymentFrom="2026-12-01";
 const november=cashFlow(value,"2026-11","2026-12-14"),december=cashFlow(value,"2026-12","2026-12-14");
 assert.equal(november.balance,100000);assert.equal(december.balance,100000);assert.equal(december.cardPrepaymentMonth,20000);
});

test("청구 할인은 일반 카드·카드 고정비·할부 합계에서 한 번만 빼고 현금 잔액에 반영한다", () => {
 const value=data(),finance=value.finance!;finance.openingDate="2026-12-01";finance.openingBalance=200000;
 value.expenses=[{id:"card",date:"2026-11-05",amount:100000,category:"기타",memo:""}];
 finance.payments.card={gross:100000,split:1,method:"card",settled:false,settledDate:"2026-11-05"};
 finance.fixedExpenses=[{id:"fixed",date:"2026-11-10",amount:10000,method:"card",memo:"구독",endMonth:"2026-11"}];
 finance.installments=[{id:"installment",date:"2026-12-01",amount:30000,months:3,memo:""}];
 const before=cashFlow(value,"2026-12","2026-12-15");
 finance.cardBillDiscounts={"2026-12":19736};
 const flow=cashFlow(value,"2026-12","2026-12-15"),bill=cardBillSummary(value,"2026-12","2026-12-15");
 assert.equal(bill.spending,100000);assert.equal(bill.fixed,10000);assert.equal(bill.installments,10000);assert.equal(bill.discount,19736);assert.equal(bill.total,100264);
 assert.equal(flow.outflowMonth,before.outflowMonth-19736);assert.equal(flow.balance,before.balance+19736);
 assert.equal(flow.incomeMonth,before.incomeMonth);assert.equal(flow.receivedMonth,before.receivedMonth);
 assert.equal(flow.monthOpeningBalance+flow.incomeMonth+flow.receivedMonth-flow.outflowMonth-flow.savingsMonthTransfer,flow.balance);
 assert.equal(cashFlow(value,"2027-01","2026-12-15").cardDiscountMonth,0);assert.ok(isPocketData(value));
});

test("다음 청구월 할인은 이번 달 현금을 늘리지 않고 이후 카드 출금에서 차감한다", () => {
 const value=prepaidData();value.finance!.payments.card.settled=false;
 const before=cashFlow(value,"2026-12","2026-12-15");value.finance!.cardBillDiscounts={"2027-01":10000};
 const december=cashFlow(value,"2026-12","2026-12-15"),january=cashFlow(value,"2027-01","2026-12-15");
 assert.equal(december.balance,before.balance);assert.equal(december.cardDiscountMonth,0);assert.equal(december.availableBalance,before.availableBalance+10000);
 assert.equal(january.cardDiscountApplied,10000);assert.equal(january.outflowMonth,30000);assert.equal(january.balance,70000);
 assert.equal(cardBillSummary(value,"2027-01","2026-12-15").total,30000);
});

test("청구 할인과 정산금 선결제를 같이 적용해도 카드값·현금을 두 번 빼지 않는다", () => {
 const value=prepaidData(),finance=value.finance!;finance.settlementCardPrepaymentFrom="2026-12-01";finance.cardBillDiscounts={"2027-01":10000};
 const december=cashFlow(value,"2026-12","2026-12-15"),january=cashFlow(value,"2027-01","2026-12-15"),bill=cardBillSummary(value,"2027-01","2026-12-15");
 assert.equal(december.receivedMonth,20000);assert.equal(december.cardPrepaymentMonth,20000);assert.equal(december.balance,100000);
 assert.equal(bill.discount,10000);assert.equal(bill.prepaid,20000);assert.equal(bill.total,10000);
 assert.equal(january.outflowMonth,10000);assert.equal(january.balance,90000);assert.equal(january.monthOpeningBalance,december.balance);
});

test("청구액보다 큰 할인은 카드값을 음수로 만들지 않고 남는 선결제는 다음 달로 넘긴다", () => {
 const value=prepaidData(),finance=value.finance!;finance.settlementCardPrepaymentFrom="2026-12-01";finance.cardBillDiscounts={"2027-01":50000};
 value.expenses.push({id:"next",date:"2027-01-01",amount:30000,category:"기타",memo:""});finance.payments.next={gross:30000,split:1,method:"card",settled:false,settledDate:"2027-01-01"};
 const january=cardBillSummary(value,"2027-01","2027-01-02"),february=cardBillSummary(value,"2027-02","2027-01-02");
 assert.equal(january.discount,40000);assert.equal(january.prepaid,0);assert.equal(january.total,0);
 assert.equal(february.discount,0);assert.equal(february.prepaid,20000);assert.equal(february.total,10000);
 assert.equal(cashFlow(value,"2027-01","2027-01-02").balance,100000);assert.equal(cashFlow(value,"2027-02","2027-01-02").balance,90000);
});

test("미래 시작 잔액에서 과거로 역산할 때도 청구 할인 후 실제 출금액을 되돌린다", () => {
 const value=prepaidData(),finance=value.finance!;finance.openingDate="2027-01-01";finance.openingBalance=100000;finance.payments.card.settled=false;value.expenses[0].date="2026-11-10";finance.cardBillDiscounts={"2026-12":10000};
 assert.equal(cashFlow(value,"2026-11","2026-12-15").balance,130000);assert.equal(cashFlow(value,"2026-12","2026-12-15").balance,100000);
});

test("월별 청구 할인은 유효한 출금월과 음수가 아닌 정수 금액만 허용한다", () => {
 const finance=emptyFinance();finance.cardBillDiscounts={"2026-12":19736};assert.ok(isFinance(finance));
 for(const invalid of [{"2026-13":1000},{"2026-12-01":1000},{"2026-12":-1},{"2026-12":1.5},{"2026-12":1000000001},[],null]) assert.equal(isFinance({...finance,cardBillDiscounts:invalid}),false);
 assert.ok(isFinance({...finance,cardBillDiscounts:{"2026-12":0}}));assert.ok(isFinance({...finance,cardBillDiscounts:{}}));
});
