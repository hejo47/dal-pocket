import type { ComponentProps } from "react";
import { Slot } from "radix-ui";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-ui)] border text-sm font-semibold leading-150 transition-colors disabled:pointer-events-none disabled:opacity-40 disabled:shadow-none",
  { variants: {
    variant: {
      default: "border-transparent bg-black-100 text-white hover:bg-black-030",
      soft: "border-transparent bg-black-005 text-black-100 hover:bg-black-010 active:bg-black-030",
      outline: "border-black-010 bg-white text-black-100 shadow-xs hover:bg-black-002 active:bg-black-005",
      ghost: "border-transparent bg-transparent text-black-100 hover:bg-black-005 active:bg-black-010",
      link: "border-transparent text-black-100 underline underline-offset-4",
    },
    size: { default: "px-4 py-3", sm: "px-3 py-2", icon: "px-3 py-3" },
  }, defaultVariants: { variant: "default", size: "default" } },
);

type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean };
function Button({ className, variant, size, asChild = false, type = "button", ...props }: ButtonProps) {
  const Component = asChild ? Slot.Root : "button";
  return <Component type={asChild ? undefined : type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
export { Button, buttonVariants };
