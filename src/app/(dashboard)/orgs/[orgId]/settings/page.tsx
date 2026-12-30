"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import {
  HalfMoon,
  List,
  Lock,
  NavArrowDown,
  NavArrowRight,
  Settings,
  SoundHigh,
  SunLight,
} from "iconoir-react";
import { ApiError, getOrganization, type Organization, type Page } from "@/lib/api-client";
import { peekCache, subscribeCache } from "@/lib/client-cache";
import {
  listOrganizationAuditLogs,
  updateOrganization,
  type AuditLogItem,
} from "@/lib/settings-client";
import {
  INPUT_LIMITS,
  validateOrgDescription,
  validateOrgName,
  validateOrgSlug,
} from "@/lib/validation";
import { cn } from "@/lib/utils";
import { useSound, SoundToggle, SoundVolumeControl } from "@/components/sound/sound-provider";
import { ThemeToggle, useTheme } from "@/components/theme/theme-provider";
import { Alert } from "@/components/ui/alert";
import { Badge, RoleBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, SearchPillInput, inputBaseClasses } from "@/components/ui/input";
import { FieldError, Label } from "@/components/ui/label";
import { SegmentedTabs, type SegmentedTabItem } from "@/components/ui/segmented-tabs";
import { Skeleton } from "@/components/ui/skeleton";

type SettingsTab = "general" | "audit" | "preferences";

const SETTINGS_TABS: readonly SegmentedTabItem<SettingsTab>[] = [
  {
    value: "general",
    label: "General",
    icon: <Settings className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} aria-hidden="true" />,
  },
  {
    value: "audit",
    label: "Audit Log",
    icon: <List className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} aria-hidden="true" />,
  },
  {
    value: "preferences",
    label: "Preferences",
    icon: <SoundHigh className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} aria-hidden="true" />,
  },
];

function formatAuditTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZoneName: "short",
  }).format(date);
}

function readCachedOrg(orgId: string): Organization | null {
  const direct = peekCache<Organization>(`/api/v1/organizations/${encodeURIComponent(orgId)}`);
  if (direct) return direct.data;
  const list = peekCache<Organization[] | Page<Organization>>("/api/v1/organizations");
  if (!list) return null;
  const items = Array.isArray(list.data) ? list.data : list.data.items;
  return items.find((o) => o.id === orgId) ?? null;
}

export default function OrganizationSettingsPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const { theme, setTheme } = useTheme();
  const { enabled: soundEnabled } = useSound();

  const orgKey = `/api/v1/organizations/${encodeURIComponent(orgId)}`;
  const initialOrg = React.useMemo(() => readCachedOrg(orgId), [orgId]);

  const [tab, setTab] = React.useState<SettingsTab>("general");

  // Organization state (General tab)
  const [org, setOrg] = React.useState<Organization | null>(initialOrg);
  const [orgLoading, setOrgLoading] = React.useState(initialOrg === null);
  const [orgError, setOrgError] = React.useState<string | null>(null);

  const [name, setName] = React.useState(initialOrg?.name ?? "");
  const [slug, setSlug] = React.useState(initialOrg?.slug ?? "");
  const [description, setDescription] = React.useState(initialOrg?.description ?? "");
  const [fieldErrors, setFieldErrors] = React.useState<{
    name?: string;
    slug?: string;
    description?: string;
  }>({});
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  // Audit Log state
  const [actionFilter, setActionFilter] = React.useState("");
  const [debouncedAction, setDebouncedAction] = React.useState("");
  const [logs, setLogs] = React.useState<AuditLogItem[]>([]);
  const [logsCursor, setLogsCursor] = React.useState<string | null>(null);
  const [logsLoading, setLogsLoading] = React.useState(false);
  const [logsLoadingMore, setLogsLoadingMore] = React.useState(false);
  const [logsError, setLogsError] = React.useState<string | null>(null);
  const [logsForbidden, setLogsForbidden] = React.useState(false);
  const [expandedLogIds, setExpandedLogIds] = React.useState<Record<string, boolean>>({});
  const [logsAttempt, setLogsAttempt] = React.useState(0);

  React.useEffect(() => {
    const cached = readCachedOrg(orgId);
    if (cached) {
      setOrg(cached);
      setName(cached.name);
      setSlug(cached.slug);
      setDescription(cached.description ?? "");
      setOrgLoading(false);
    } else {
      setOrgLoading(true);
    }

    const ctrl = new AbortController();
    const unsub = subscribeCache<Organization>(orgKey, (data) => {
      setOrg(data);
      setName(data.name);
      setSlug(data.slug);
      setDescription(data.description ?? "");
      setOrgError(null);
      setOrgLoading(false);
    });

    getOrganization(orgId, ctrl.signal)
      .then((data) => {
        setOrg(data);
        setName(data.name);
        setSlug(data.slug);
        setDescription(data.description ?? "");
        setOrgError(null);
      })
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) {
          setOrgError((err as Error).message || "Failed to load organization.");
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setOrgLoading(false);
      });
    return () => {
      ctrl.abort();
      unsub();
    };
  }, [orgId, orgKey]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedAction(actionFilter.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [actionFilter]);

  React.useEffect(() => {
    if (tab !== "audit") return;
    const ctrl = new AbortController();
    setLogsLoading(true);
    setLogsError(null);
    setLogsForbidden(false);

    listOrganizationAuditLogs(
      orgId,
      { limit: 25, action: debouncedAction || undefined },
      ctrl.signal
    )
      .then((page) => {
        setLogs(page.items);
        setLogsCursor(page.nextCursor);
      })
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return;
        if (err instanceof ApiError && err.status === 403) {
          setLogsForbidden(true);
        } else {
          setLogsError((err as Error).message || "Could not load audit logs.");
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLogsLoading(false);
      });

    return () => ctrl.abort();
  }, [orgId, tab, debouncedAction, logsAttempt]);

  const canEdit = org?.role === "OWNER" || org?.role === "ADMIN";

  async function handleSaveGeneral(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit) return;

    const nameErr = validateOrgName(name);
    const slugErr = validateOrgSlug(slug);
    const descErr = validateOrgDescription(description);
    if (nameErr || slugErr || descErr) {
      setFieldErrors({
        name: nameErr ?? undefined,
        slug: slugErr ?? undefined,
        description: descErr ?? undefined,
      });
      return;
    }

    setFieldErrors({});
    setSaveError(null);
    setSaving(true);

    try {
      const updated = await updateOrganization(orgId, {
        name: name.trim(),
        description: description.trim() === "" ? null : description.trim(),
      });
      setOrg(updated);
      setName(updated.name);
      setSlug(updated.slug);
      setDescription(updated.description ?? "");
      toast.success("Organization settings saved.");
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Could not save organization settings.";
      setSaveError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function handleLoadMoreLogs() {
    if (!logsCursor || logsLoadingMore) return;
    setLogsLoadingMore(true);
    try {
      const page = await listOrganizationAuditLogs(orgId, {
        cursor: logsCursor,
        limit: 25,
        action: debouncedAction || undefined,
      });
      setLogs((prev) => [...prev, ...page.items]);
      setLogsCursor(page.nextCursor);
    } catch (err) {
      setLogsError(err instanceof ApiError ? err.message : "Could not load more audit logs.");
    } finally {
      setLogsLoadingMore(false);
    }
  }

  function toggleMetadata(id: string) {
    setExpandedLogIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[38px]">
            Organization Settings
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Manage organization profile, review security audit logs, and customize workspace
            preferences.
          </p>
        </div>
        {org?.role ? <RoleBadge role={org.role} /> : null}
      </div>

      <SegmentedTabs
        items={SETTINGS_TABS}
        value={tab}
        onChange={setTab}
        layoutId="org-settings-tabs"
      />

      {tab === "general" ? (
        orgLoading ? (
          <Skeleton className="h-80 w-full rounded-[22px]" />
        ) : orgError || !org ? (
          <Alert kind="error" title="Could not load organization">
            {orgError ?? "Organization not found."}
          </Alert>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>General details</CardTitle>
              <CardDescription>
                Update how your organization appears across events and invitations.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {!canEdit ? (
                <Alert kind="info" title="Read-only access">
                  Only organization Owners and Admins can update organization settings.
                </Alert>
              ) : null}

              {saveError ? <Alert kind="error">{saveError}</Alert> : null}

              <form onSubmit={handleSaveGeneral} className="space-y-4" noValidate>
                <div>
                  <Label htmlFor="org-name">Organization name</Label>
                  <Input
                    id="org-name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (fieldErrors.name) {
                        setFieldErrors((prev) => ({ ...prev, name: undefined }));
                      }
                    }}
                    maxLength={INPUT_LIMITS.org.nameMax}
                    disabled={!canEdit || saving}
                    invalid={Boolean(fieldErrors.name)}
                    placeholder="Acme Events"
                    required
                  />
                  <FieldError>{fieldErrors.name}</FieldError>
                </div>

                <div>
                  <Label htmlFor="org-slug">Organization slug</Label>
                  <Input
                    id="org-slug"
                    value={slug}
                    maxLength={INPUT_LIMITS.org.slugMax}
                    disabled
                    invalid={Boolean(fieldErrors.slug)}
                    className="font-mono text-xs"
                  />
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    URL slug is fixed after creation to preserve existing links.
                  </p>
                  <FieldError>{fieldErrors.slug}</FieldError>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <Label htmlFor="org-description" className="mb-0">
                      Description
                    </Label>
                    <span className="font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
                      {description.length}/{INPUT_LIMITS.org.descriptionMax}
                    </span>
                  </div>
                  <textarea
                    id="org-description"
                    rows={4}
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      if (fieldErrors.description) {
                        setFieldErrors((prev) => ({ ...prev, description: undefined }));
                      }
                    }}
                    maxLength={INPUT_LIMITS.org.descriptionMax}
                    disabled={!canEdit || saving}
                    aria-invalid={Boolean(fieldErrors.description) || undefined}
                    placeholder="Tell attendees and teammates what your organization hosts..."
                    className={cn(
                      inputBaseClasses,
                      "resize-y",
                      fieldErrors.description
                        ? "border-[var(--status-danger)] focus:border-[var(--status-danger)] focus:ring-[var(--status-danger)]/15"
                        : ""
                    )}
                  />
                  <FieldError>{fieldErrors.description}</FieldError>
                </div>

                {canEdit ? (
                  <div className="flex justify-end pt-2">
                    <Button type="submit" loading={saving}>
                      Save changes
                    </Button>
                  </div>
                ) : null}
              </form>
            </CardContent>
          </Card>
        )
      ) : null}

      {tab === "audit" ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SearchPillInput
              value={actionFilter}
              onChange={setActionFilter}
              placeholder="Filter by action prefix (e.g. event., member.)..."
              maxLength={80}
              aria-label="Filter audit logs by action prefix"
              className="w-full sm:max-w-sm"
            />
            <span className="font-mono text-xs text-[var(--ink-muted)] tabular-nums">
              {logs.length} {logs.length === 1 ? "entry" : "entries"} shown
            </span>
          </div>

          {logsForbidden ? (
            <EmptyState
              icon={<Lock className="h-6 w-6" strokeWidth={1.8} aria-hidden="true" />}
              title="Audit log access restricted"
              description="Only organization Owners and Admins can inspect security and operational audit logs."
            />
          ) : logsLoading ? (
            <div aria-busy="true" aria-label="Loading audit logs" className="space-y-2.5">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full rounded-[18px]" />
              ))}
            </div>
          ) : logsError ? (
            <div className="space-y-3">
              <Alert kind="error" title="Could not load audit logs">
                {logsError}
              </Alert>
              <Button variant="outline" onClick={() => setLogsAttempt((a) => a + 1)}>
                Retry
              </Button>
            </div>
          ) : logs.length === 0 ? (
            <EmptyState
              icon={<List className="h-6 w-6" strokeWidth={1.8} aria-hidden="true" />}
              title="No audit log entries"
              description={
                debouncedAction
                  ? `No actions match the prefix "${debouncedAction}".`
                  : "Administrative and event activity will appear here."
              }
            />
          ) : (
            <div className="space-y-4">
              <div className="overflow-x-auto rounded-[22px] bg-[var(--surface-subtle)] p-2">
                <div className="overflow-hidden rounded-[18px] bg-[var(--surface-elevated)]">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[var(--border-hairline)] text-[10px] font-semibold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                      <tr>
                        <th scope="col" className="px-4 py-3">
                          Timestamp
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Actor
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Action
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Target
                        </th>
                        <th scope="col" className="px-4 py-3 text-right">
                          Metadata
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {logs.map((item) => {
                        const hasMetadata =
                          item.metadata !== null && Object.keys(item.metadata).length > 0;
                        const isExpanded = Boolean(expandedLogIds[item.id]);

                        return (
                          <React.Fragment key={item.id}>
                            <tr className="transition-colors hover:bg-[var(--surface-subtle)]/50">
                              <td className="px-4 py-3 whitespace-nowrap">
                                <time
                                  dateTime={item.createdAt}
                                  className="font-mono text-xs text-[var(--ink-secondary)] tabular-nums"
                                >
                                  {formatAuditTimestamp(item.createdAt)}
                                </time>
                              </td>
                              <td className="px-4 py-3">
                                {item.actor ? (
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                                      {item.actor.name || item.actor.email}
                                    </p>
                                    <p className="truncate text-[11px] text-[var(--ink-muted)]">
                                      {item.actor.email}
                                    </p>
                                  </div>
                                ) : (
                                  <span className="text-xs text-[var(--ink-muted)]">System</span>
                                )}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <Badge
                                  tone="neutral"
                                  dot={false}
                                  className="font-mono tabular-nums"
                                >
                                  {item.action}
                                </Badge>
                              </td>
                              <td className="px-4 py-3">
                                {item.targetType || item.targetId ? (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {item.targetType ? (
                                      <span className="text-xs font-medium text-[var(--ink-secondary)]">
                                        {item.targetType}
                                      </span>
                                    ) : null}
                                    {item.targetId ? (
                                      <code className="rounded bg-[var(--surface-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
                                        {item.targetId.length > 14
                                          ? `${item.targetId.slice(0, 8)}...`
                                          : item.targetId}
                                      </code>
                                    ) : null}
                                  </div>
                                ) : (
                                  <span className="text-xs text-[var(--ink-muted)]">—</span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right whitespace-nowrap">
                                {hasMetadata ? (
                                  <button
                                    type="button"
                                    onClick={() => toggleMetadata(item.id)}
                                    aria-expanded={isExpanded}
                                    className="inline-flex items-center gap-1 rounded-[8px] px-2 py-1 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                                  >
                                    {isExpanded ? (
                                      <NavArrowDown
                                        className="h-3.5 w-3.5 shrink-0"
                                        strokeWidth={2}
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <NavArrowRight
                                        className="h-3.5 w-3.5 shrink-0"
                                        strokeWidth={2}
                                        aria-hidden="true"
                                      />
                                    )}
                                    <span>{isExpanded ? "Hide" : "Inspect"}</span>
                                  </button>
                                ) : (
                                  <span className="text-xs text-[var(--ink-muted)]">—</span>
                                )}
                              </td>
                            </tr>
                            {isExpanded && hasMetadata ? (
                              <tr className="bg-[var(--surface-subtle)]/40">
                                <td colSpan={5} className="px-4 py-3">
                                  <pre className="max-h-48 overflow-auto rounded-[12px] border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-3 font-mono text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                                    {JSON.stringify(item.metadata, null, 2)}
                                  </pre>
                                </td>
                              </tr>
                            ) : null}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {logsCursor ? (
                <div className="flex justify-center">
                  <Button variant="outline" onClick={handleLoadMoreLogs} loading={logsLoadingMore}>
                    Load more entries
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      ) : null}

      {tab === "preferences" ? (
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <CardTitle>Appearance</CardTitle>
                  <CardDescription>
                    Choose your preferred workspace theme on this device.
                  </CardDescription>
                </div>
                <ThemeToggle />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setTheme("light")}
                  data-cuelume-toggle=""
                  aria-pressed={theme === "light"}
                  className={cn(
                    "flex items-center gap-2.5 rounded-[16px] border px-4 py-3 text-left text-xs font-semibold transition-colors",
                    theme === "light"
                      ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                      : "border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  )}
                >
                  <SunLight className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                  <span>Light</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme("dark")}
                  data-cuelume-toggle=""
                  aria-pressed={theme === "dark"}
                  className={cn(
                    "flex items-center gap-2.5 rounded-[16px] border px-4 py-3 text-left text-xs font-semibold transition-colors",
                    theme === "dark"
                      ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                      : "border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  )}
                >
                  <HalfMoon className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                  <span>Dark</span>
                </button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <CardTitle>UI Audio</CardTitle>
                  <CardDescription>
                    Tactile sound cues for buttons, toggles, and check-ins.
                  </CardDescription>
                </div>
                <SoundToggle />
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ink-secondary)]">Volume</span>
                <span className="text-[var(--ink-muted)]">{soundEnabled ? "Active" : "Muted"}</span>
              </div>
              <SoundVolumeControl />
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
