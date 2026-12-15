import { InfoPopover } from "@/components/ui/info-popover";
import { MoneyRow } from "@/components/ui/money-row";
import type { cardBillSummary } from "@/lib/finance";
import { getPeriod, shortDate } from "@/lib/pocket";

type CardBill = ReturnType<typeof cardBillSummary>;

export function cardUsageLabel({ usage }: CardBill) {
  const fullMonth = usage.start.endsWith("-01") && usage.start.slice(0, 7) === usage.end.slice(0, 7) && usage.end === getPeriod("monthly", 1, usage.start).end;
  return fullMonth ? `${Number(usage.start.slice(5, 7))}월 이용분` : `${shortDate(usage.start)}–${shortDate(usage.end)} 이용분`;
}

export function CardBillDetails({ bill }: { bill: CardBill }) {
  return <InfoPopover label={`${Number(bill.month.slice(5))}월 카드값 내역`}>
    <p className="font-semibold">{cardUsageLabel(bill)}</p>
    <dl><MoneyRow label="일반 카드 사용" amount={bill.spending} /><MoneyRow label="카드 고정비" amount={bill.fixed} /><MoneyRow label="할부" amount={bill.installments} />{bill.discount > 0 && <MoneyRow label="청구 할인" amount={-bill.discount} />}{bill.prepaid > 0 && <MoneyRow label="선결제" amount={-bill.prepaid} />}</dl>
  </InfoPopover>;
}
