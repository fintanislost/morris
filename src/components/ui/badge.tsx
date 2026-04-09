import { cn } from "@/lib/utils";
import type { HTMLAttributes } from "react";

type Variant = "default" | "secondary" | "outline" | "sage" | "blush" | "amber";

const variantStyles: Record<Variant, string> = {
  default: "bg-terracotta/10 text-terracotta",
  secondary: "bg-linen text-walnut",
  outline: "border border-rule text-clay",
  sage: "bg-sage-soft text-sage",
  blush: "bg-blush text-terracotta-deep",
  amber: "bg-amber-soft text-walnut",
};

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: Variant;
}

export function Badge({
  className,
  variant = "default",
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase transition-colors",
        variantStyles[variant],
        className,
      )}
      {...props}
    />
  );
}
