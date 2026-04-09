import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Variant = "default" | "secondary" | "outline" | "ghost" | "destructive";
type Size = "default" | "sm" | "lg" | "icon";

const variantStyles: Record<Variant, string> = {
  default:
    "bg-terracotta text-white hover:bg-terracotta-deep shadow-sm active:scale-[0.98]",
  secondary:
    "bg-linen text-walnut hover:bg-parchment active:scale-[0.98]",
  outline:
    "border border-rule bg-warm-white text-walnut hover:bg-linen hover:text-espresso active:scale-[0.98]",
  ghost:
    "text-walnut hover:bg-linen hover:text-espresso",
  destructive:
    "bg-destructive text-white hover:bg-destructive/90 active:scale-[0.98]",
};

const sizeStyles: Record<Size, string> = {
  default: "h-10 px-5 py-2",
  sm: "h-8 rounded-md px-3.5 text-xs",
  lg: "h-11 rounded-lg px-8 text-base",
  icon: "h-9 w-9",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", ...props }, ref) => (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 focus-visible:ring-offset-cream disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
        variantStyles[variant],
        sizeStyles[size],
        className,
      )}
      ref={ref}
      {...props}
    />
  ),
);
Button.displayName = "Button";
