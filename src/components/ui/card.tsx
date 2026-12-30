import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({
  variant = "elevated",
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { variant?: "subtle" | "elevated" }) {
  return (
    <div
      className={cn(
        "rounded-[22px]",
        variant === "subtle"
          ? "bg-[var(--surface-subtle)]"
          : "border border-[var(--border-hairline)] bg-[var(--surface-elevated)] shadow-[var(--shadow-card)]",
        className
      )}
      {...props}
    />
  );
}

export function CardCallout({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("rounded-[18px] bg-[var(--surface-elevated)] px-4 py-3.5", className)}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col gap-1 px-6 pt-6 pb-3", className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={cn(
        "text-lg font-semibold tracking-[-0.02em] text-[var(--ink-primary)]",
        className
      )}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-sm text-[var(--ink-muted)]", className)} {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-6 pb-6 pt-2", className)} {...props} />;
}
