"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, NavArrowDown, Plus } from "iconoir-react";
import { getOrganization, type Organization } from "@/lib/api-client";
import { getOrganizationAnalytics } from "@/lib/attendance-client";
import { listOrgEvents } from "@/lib/events-client";
import { ICON_SPRING, REDUCED_FADE } from "@/lib/motion";
import { cn } from "@/lib/utils";

export function OrgSwitcher({
  organizations,
  currentId,
  loading,
}: {
  organizations: Organization[];
  currentId: string;
  loading?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const current = organizations.find((o) => o.id === currentId);

  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 rounded-[16px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
      >
        <span className="truncate">
          {loading ? "Loading..." : (current?.name ?? "Select organization")}
        </span>
        <NavArrowDown
          className={cn(
            "h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform duration-200",
            open && "rotate-180"
          )}
          strokeWidth={1.8}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.97 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.97 }}
            transition={prefersReducedMotion ? REDUCED_FADE : ICON_SPRING}
            className="absolute z-40 mt-1.5 w-full min-w-56 rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-2 shadow-[var(--shadow-modal)]"
          >
            <ul
              role="listbox"
              aria-label="Organizations"
              className="max-h-64 space-y-0.5 overflow-auto"
            >
              {organizations.length === 0 ? (
                <li className="px-3 py-2 text-xs text-[var(--ink-muted)]">No organizations yet</li>
              ) : (
                organizations.map((o) => {
                  const selected = o.id === currentId;
                  return (
                    <li key={o.id} role="option" aria-selected={selected}>
                      <Link
                        href={`/orgs/${o.id}`}
                        onClick={() => setOpen(false)}
                        onMouseEnter={() => {
                          void getOrganization(o.id).catch(() => undefined);
                          void getOrganizationAnalytics(o.id).catch(() => undefined);
                          void listOrgEvents(o.id, { limit: 100 }).catch(() => undefined);
                        }}
                        onFocus={() => {
                          void getOrganization(o.id).catch(() => undefined);
                          void getOrganizationAnalytics(o.id).catch(() => undefined);
                          void listOrgEvents(o.id, { limit: 100 }).catch(() => undefined);
                        }}
                        className={cn(
                          "flex items-center justify-between rounded-[12px] px-3 py-2 text-xs font-medium transition-colors",
                          selected
                            ? "bg-[var(--surface-subtle)] font-semibold text-[var(--ink-primary)]"
                            : "text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                        )}
                      >
                        <span className="truncate">{o.name}</span>
                        {selected ? (
                          <Check
                            className="h-3.5 w-3.5 shrink-0 text-[var(--accent-ink)]"
                            strokeWidth={2.5}
                            aria-hidden="true"
                          />
                        ) : null}
                      </Link>
                    </li>
                  );
                })
              )}
            </ul>
            <div className="mt-1.5 border-t border-[var(--border-hairline)] pt-1.5">
              <Link
                href="/onboarding"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 rounded-[12px] px-3 py-2 text-xs font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-soft)]"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>Create organization</span>
              </Link>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
