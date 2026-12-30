import * as React from "react";
import { Refresh } from "iconoir-react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary:
    "bg-[var(--accent-primary)] text-[var(--ink-inverse)] hover:bg-[var(--accent-primary-hover)] focus-visible:outline-[var(--accent-primary)]",
  secondary:
    "bg-[var(--surface-subtle)] text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] focus-visible:outline-[var(--accent-primary)]",
  outline:
    "border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] focus-visible:outline-[var(--accent-primary)]",
  ghost:
    "text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)] focus-visible:outline-[var(--accent-primary)]",
  danger:
    "bg-[var(--status-danger)] text-[var(--ink-inverse)] hover:opacity-90 focus-visible:outline-[var(--status-danger)]",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-xs",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-6 text-base",
};

export function buttonClasses(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
    className
  );
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant, size, loading, disabled, className, children, type = "button", ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses(variant, size, className)}
      {...props}
    >
      {loading ? (
        <Refresh className="h-4 w-4 shrink-0 animate-spin" strokeWidth={2.2} aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
});
