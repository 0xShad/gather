"use client";

import * as React from "react";
import Link from "next/link";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import type { Organization } from "@/lib/api-client";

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
  const current = organizations.find((o) => o.id === currentId);

  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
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
        className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-indigo-600"
      >
        <span className="truncate">
          {loading ? "Loading…" : (current?.name ?? "Select organization")}
        </span>
        <ChevronsUpDown className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
      </button>
      {open ? (
        <div className="absolute z-30 mt-1 w-full min-w-56 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
          <ul role="listbox" aria-label="Organizations" className="max-h-64 overflow-auto">
            {organizations.length === 0 ? (
              <li className="px-3 py-2 text-sm text-slate-500">No organizations yet</li>
            ) : (
              organizations.map((o) => (
                <li key={o.id} role="option" aria-selected={o.id === currentId}>
                  <Link
                    href={`/orgs/${o.id}`}
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between rounded-md px-3 py-2 text-sm text-slate-800 hover:bg-slate-100"
                  >
                    <span className="truncate">{o.name}</span>
                    {o.id === currentId ? (
                      <Check className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                    ) : null}
                  </Link>
                </li>
              ))
            )}
          </ul>
          <div className="mt-1 border-t border-slate-100 pt-1">
            <Link
              href="/onboarding"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> Create organization
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
