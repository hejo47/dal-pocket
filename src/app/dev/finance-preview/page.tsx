import { notFound } from "next/navigation";
import { FinancePreview } from "@/components/dev/finance-preview";

export default function FinancePreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <FinancePreview />;
}
