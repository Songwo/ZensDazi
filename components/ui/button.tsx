import * as React from "react";

import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

const variantStyles: Record<Variant, string> = {
  primary: "border border-text/14 bg-transparent text-text hover:border-text/28 hover:bg-text/[0.03] active:scale-[0.995]",
  secondary:
    "border border-border bg-transparent text-textMuted hover:border-text/16 hover:bg-text/[0.02] hover:text-text active:scale-[0.995]",
  ghost: "text-textMuted hover:bg-text/[0.03] hover:text-text active:scale-[0.995]",
  danger: "border border-border bg-transparent text-textMuted hover:border-text/16 hover:bg-text/[0.02] hover:text-text active:scale-[0.995]"
};

const sizeStyles: Record<Size, string> = {
  sm: "h-8 rounded-full px-3.5 text-[13px]",
  md: "h-9 rounded-full px-4 text-[13px]",
  lg: "h-10 rounded-full px-5 text-sm"
};

export function buttonStyles({
  variant = "primary",
  size = "md",
  className
}: {
  variant?: Variant;
  size?: Size;
  className?: string;
}) {
  return cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium transition duration-150 disabled:cursor-not-allowed disabled:opacity-40",
    variantStyles[variant],
    sizeStyles[size],
    className
  );
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={buttonStyles({ variant, size, className })}
      {...props}
    />
  )
);

Button.displayName = "Button";
