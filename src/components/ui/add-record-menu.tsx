"use client";

import { useRef, type ReactElement, type ReactNode } from "react";
import { DropdownMenu } from "radix-ui";
import { IconContainer } from "@/components/ui/icon-container";

export function AddRecordMenu({ trigger, items, side = "bottom" }: {
  trigger: ReactElement; items: { label: string; icon: ReactNode; onSelect: () => void; disabled?: boolean }[]; side?: "top" | "bottom";
}) {
  const openingEditor = useRef(false);
  return <DropdownMenu.Root>
    <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
    <DropdownMenu.Portal><DropdownMenu.Content side={side} sideOffset={8} align="end" collisionPadding={15} aria-label="등록 종류"
      style={{ maxHeight: "var(--radix-dropdown-menu-content-available-height)" }}
      className="z-50 flex min-w-40 flex-col gap-1 overflow-y-auto rounded-[var(--radius-ui)] border border-black-010 bg-white p-1 shadow-md"
      onCloseAutoFocus={(event) => { if (openingEditor.current) { event.preventDefault(); openingEditor.current = false; } }}>
      {items.map((item) => <DropdownMenu.Item key={item.label} disabled={item.disabled} className="flex cursor-pointer items-center gap-2 rounded-[var(--radius-ui)] px-3 py-3 text-sm outline-none data-[highlighted]:bg-black-005 data-[disabled]:opacity-40" onSelect={() => { openingEditor.current = true; item.onSelect(); }}><IconContainer>{item.icon}</IconContainer>{item.label}</DropdownMenu.Item>)}
    </DropdownMenu.Content></DropdownMenu.Portal>
  </DropdownMenu.Root>;
}
