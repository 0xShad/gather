import * as React from "react";
import { CheckCircle, InfoCircle, WarningTriangle } from "iconoir-react";
import { cn } from "@/lib/utils";

type Kind = "error" | "success" | "info" | "warning";

const styles: Record<Kind, string> = {
  error:
    "border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] text-[var(--status-danger)]",
  success:
    "border-[var(--status-positive-border)] bg-[var(--status-positive-soft)] text-[var(--status-positive)]",
  info: "border-[var(--status-info-border)] bg-[var(--status-info-soft)] text-[var(--status-info)]",
  warning:
    "border-[var(--status-warning-border)] bg-[var(--status-warning-soft)] text-[var(--status-warning)]",
};

const icons = {
  error: WarningTriangle,
  success: CheckCircle,
  info: InfoCircle,
  warning: WarningTriangle,
};

export function Alert({
  kind = "info",
  title,
  children,
  className,
}: {
  kind?: Kind;
  title?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const Icon = icons[kind];
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={cn(
        "flex gap-3 rounded-[18px] border px-4 py-3 text-xs font-medium",
        styles[kind],
        className
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
      <div className="min-w-0 flex-1 leading-relaxed">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className="text-[var(--ink-primary)]/90">{children}</div> : null}
      </div>
    </div>
  );
}
