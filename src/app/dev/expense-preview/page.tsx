import { notFound } from "next/navigation";
import { ExpensePreview } from "@/components/dev/expense-preview";

export default function ExpensePreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <ExpensePreview />;
}
