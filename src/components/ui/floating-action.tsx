import type { ComponentProps, ReactNode } from "react";
import { Plus } from "lucide-react";
import { PillButton } from "@/components/ui/pill-button";
import { IconContainer } from "@/components/ui/icon-container";

export function FloatingAction({ children }: { children: ReactNode }) {
  return <div className="fixed inset-x-0 bottom-20 z-40 mx-auto flex w-full max-w-page justify-end px-6">{children}</div>;
}

export function FloatingAddButton({ label, ...props }: ComponentProps<"button"> & { label: string }) {
  return <PillButton {...props} aria-label={label} title={label} size="icon" className="rounded-full px-3 py-3 shadow-lg"><IconContainer size="slg"><Plus /></IconContainer></PillButton>;
}
