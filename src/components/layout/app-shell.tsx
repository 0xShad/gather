"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { toast } from "sonner";
import {
  Calendar,
  Compass,
  Group,
  HalfMoon,
  LogOut,
  Menu,
  NavArrowDown,
  Plus,
  QrCode,
  Settings,
  SoundHigh,
  SoundOff,
  SunLight,
  User as UserIcon,
  ViewGrid,
  Xmark,
} from "iconoir-react";
import {
  getOrganization,
  listMembers,
  listOrganizations,
  signOut,
  type Organization,
  type Page,
} from "@/lib/api-client";
import { getOrganizationAnalytics } from "@/lib/attendance-client";
import { peekCache, subscribeCache } from "@/lib/client-cache";
import { listOrgEvents, listPublicEvents } from "@/lib/events-client";
import { getProfile } from "@/lib/profile-client";
import { listMyRegistrations } from "@/lib/tickets-client";
import { useUser } from "@/lib/use-auth";
import { ICON_SPRING, MODAL_SPRING, NAV_SPRING, REDUCED_FADE, REDUCED_INSTANT } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { OrgSwitcher } from "@/components/layout/org-switcher";
import { useTheme } from "@/components/theme/theme-provider";
import { useSound } from "@/components/sound/sound-provider";

function getInitials(name?: string | null, email?: string | null) {
  const source = (name || email || "G").trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function unwrapOrgs(raw: Organization[] | Page<Organization>): Organization[] {
  return Array.isArray(raw) ? raw : raw.items;
}

export function AppShell({ orgId, children }: { orgId: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useUser();
  const prefersReducedMotion = useReducedMotion();
  const { theme, toggleTheme } = useTheme();
  const { enabled: soundEnabled, toggleEnabled: toggleSound } = useSound();
  const isDark = theme === "dark";

  const initialOrgs = React.useMemo(() => {
    const cached = peekCache<Organization[] | Page<Organization>>("/api/v1/organizations");
    return cached ? unwrapOrgs(cached.data) : null;
  }, []);

  const [orgs, setOrgs] = React.useState<Organization[]>(initialOrgs ?? []);
  const [loading, setLoading] = React.useState(initialOrgs === null);
  const [navOpen, setNavOpen] = React.useState(false);
  const [accountOpen, setAccountOpen] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);
  const [avatarError, setAvatarError] = React.useState(false);
  const accountRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    setAvatarError(false);
  }, [user?.image]);

  React.useEffect(() => {
    const ctrl = new AbortController();
    const unsub = subscribeCache<Organization[] | Page<Organization>>(
      "/api/v1/organizations",
      (raw) => {
        setOrgs(unwrapOrgs(raw));
        setLoading(false);
      }
    );
    listOrganizations(ctrl.signal)
      .then(setOrgs)
      .catch(() => undefined)
      .finally(() => !ctrl.signal.aborted && setLoading(false));
    return () => {
      ctrl.abort();
      unsub();
    };
  }, []);

  React.useEffect(() => {
    setNavOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navOpen]);

  React.useEffect(() => {
    if (!accountOpen) return;
    const onDown = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAccountOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [accountOpen]);

  const base = `/orgs/${orgId}`;
  const prefetchNav = React.useCallback(
    (label: string) => {
      if (label === "Overview") {
        void getOrganization(orgId).catch(() => undefined);
        void getOrganizationAnalytics(orgId).catch(() => undefined);
        void listOrgEvents(orgId, { limit: 100 }).catch(() => undefined);
      } else if (label === "Events") {
        void listOrgEvents(orgId, {}).catch(() => undefined);
      } else if (label === "Members") {
        void listMembers(orgId, {}).catch(() => undefined);
      } else if (label === "Settings") {
        void getOrganization(orgId).catch(() => undefined);
      } else if (label === "Browse Events") {
        void listPublicEvents({ upcoming: true, limit: 12 }).catch(() => undefined);
      } else if (label === "Profile") {
        void getProfile().catch(() => undefined);
      } else if (label === "My Tickets") {
        void listMyRegistrations({ limit: 25 }).catch(() => undefined);
      }
    },
    [orgId]
  );

  const nav = [
    { href: base, label: "Overview", icon: ViewGrid, exact: true },
    { href: `${base}/events`, label: "Events", icon: Calendar },
    { href: `${base}/members`, label: "Members", icon: Group },
    { href: `${base}/settings`, label: "Settings", icon: Settings },
  ];
  const secondaryNav = [
    { href: "/events", label: "Browse Events", icon: Compass },
    { href: "/me/profile", label: "Profile", icon: UserIcon },
    { href: "/me/registrations", label: "My Tickets", icon: QrCode },
  ];

  async function onSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      toast.success("Signed out.");
    } catch {
      toast.error("Could not sign out cleanly. Redirecting to login.");
    } finally {
      router.replace("/login");
    }
  }

  const initials = getInitials(user?.name, user?.email);

  const renderSidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col justify-between gap-6">
      <div className="flex flex-col gap-5">
        <Link href="/orgs" className="flex items-center gap-2.5 pl-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/gather_icon.png"
            alt="Gather"
            width={26}
            height={26}
            className="h-[26px] w-[26px] rounded-[6px] object-cover"
          />
          <div className="leading-none">
            <span className="block text-[22px] font-bold tracking-[-0.03em] text-[var(--ink-primary)]">
              Gather
            </span>
            <span className="block text-[10px] font-medium tracking-[0.04em] text-[var(--ink-muted)] uppercase">
              Event Ops
            </span>
          </div>
        </Link>

        <OrgSwitcher organizations={orgs} currentId={orgId} loading={loading} />

        <nav aria-label="Primary" className="flex flex-col gap-1.5">
          {nav.map((item) => {
            const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                aria-current={active ? "page" : undefined}
                onMouseEnter={() => prefetchNav(item.label)}
                onFocus={() => prefetchNav(item.label)}
                className={cn(
                  "relative flex h-[46px] items-center gap-3 rounded-[30px] px-4 text-[15px] transition-colors",
                  active
                    ? "font-semibold text-[var(--ink-primary)]"
                    : "font-normal text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                )}
              >
                {active && !isMobile ? (
                  <motion.span
                    layoutId="app-nav-active"
                    transition={prefersReducedMotion ? REDUCED_INSTANT : NAV_SPRING}
                    className="absolute inset-0 rounded-[30px] bg-[var(--surface-subtle)]"
                  />
                ) : active && isMobile ? (
                  <span className="absolute inset-0 rounded-[30px] bg-[var(--surface-subtle)]" />
                ) : null}
                <Icon
                  className="relative z-10 h-5 w-5 shrink-0"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
                <span className="relative z-10 truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="flex flex-col gap-3">
        <Link
          href={`${base}/events/new`}
          className="flex items-center justify-center gap-2 rounded-[24px] bg-[var(--accent-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--ink-inverse)] transition-colors hover:bg-[var(--accent-primary-hover)]"
        >
          <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>New event</span>
        </Link>

        <nav aria-label="Attendee" className="flex flex-col gap-1">
          {secondaryNav.map((item) => {
            const active = pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                aria-current={active ? "page" : undefined}
                onMouseEnter={() => prefetchNav(item.label)}
                onFocus={() => prefetchNav(item.label)}
                className={cn(
                  "flex items-center gap-2.5 rounded-[20px] py-2 pl-4 pr-3 text-[13px] transition-colors",
                  active
                    ? "bg-[var(--surface-subtle)] font-semibold text-[var(--ink-primary)]"
                    : "font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 rounded-[20px] bg-[var(--surface-subtle)] px-3 py-2">
            <button
              type="button"
              onClick={toggleTheme}
              data-cuelume-toggle=""
              className="flex items-center gap-2 rounded-[12px] px-2 py-1 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--ink-primary)]"
            >
              {isDark ? (
                <HalfMoon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
              ) : (
                <SunLight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
              )}
              <span>{isDark ? "Dark" : "Light"}</span>
            </button>
            <button
              type="button"
              onClick={toggleSound}
              data-cuelume-silent=""
              className="flex items-center gap-2 rounded-[12px] px-2 py-1 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--ink-primary)]"
            >
              {soundEnabled ? (
                <SoundHigh className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
              ) : (
                <SoundOff className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
              )}
              <span>{soundEnabled ? "Sound on" : "Sound off"}</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-2.5 rounded-[24px] bg-[var(--surface-subtle)] px-3.5 py-3">
            <Link
              href="/me/profile"
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[14px] transition-opacity hover:opacity-85"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent-ink)]">
                {user?.image && !avatarError ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.image}
                    alt={user.name ? `${user.name} avatar` : "User avatar"}
                    onError={() => setAvatarError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  initials
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                  {user?.name || "Organizer"}
                </p>
                <p className="truncate text-[11px] text-[var(--ink-muted)]">{user?.email}</p>
              </div>
            </Link>
            <button
              type="button"
              onClick={onSignOut}
              disabled={signingOut}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--ink-primary)] disabled:opacity-50"
            >
              <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      {/* Mobile Topbar (< lg) */}
      <header className="glass-surface sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border-hairline)] px-4 lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
            aria-label={navOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={navOpen}
            onClick={() => setNavOpen((o) => !o)}
          >
            {navOpen ? (
              <Xmark className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
            )}
          </button>
          <Link href="/orgs" className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/gather_icon.png"
              alt="Gather"
              width={24}
              height={24}
              className="h-6 w-6 rounded-[6px] object-cover"
            />
            <span className="text-[15px] font-bold tracking-[-0.03em]">Gather</span>
          </Link>
        </div>
      </header>

      {/* Mobile Slide-Out Drawer */}
      <AnimatePresence>
        {navOpen ? (
          <div className="fixed inset-0 z-40 lg:hidden">
            <motion.button
              type="button"
              aria-label="Close navigation"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setNavOpen(false)}
              className="fixed inset-0 bg-[var(--surface-scrim)] backdrop-blur-xs"
            />
            <motion.aside
              initial={prefersReducedMotion ? { opacity: 0 } : { x: "-100%" }}
              animate={prefersReducedMotion ? { opacity: 1 } : { x: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { x: "-100%" }}
              transition={prefersReducedMotion ? REDUCED_FADE : MODAL_SPRING}
              className="relative z-10 h-full w-[min(86vw,300px)] border-r border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-5 shadow-[var(--shadow-modal)]"
            >
              {renderSidebarContent(true)}
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>

      {/* Centered Desktop Container */}
      <div className="mx-auto flex w-full max-w-[1320px] items-start gap-8 px-4 py-4 sm:px-6 lg:gap-14 lg:px-8 lg:py-5">
        {/* Desktop Sticky Left Sidebar */}
        <aside className="sticky top-5 hidden h-[calc(100vh-2.5rem)] w-[216px] shrink-0 lg:flex lg:flex-col">
          {renderSidebarContent(false)}
        </aside>

        {/* Main Content Column */}
        <div className="min-w-0 flex-1 pb-12">
          {/* Desktop Top-Right Utility Bar */}
          <div className="mb-4 hidden h-[42px] items-center justify-end gap-2.5 lg:flex">
            <div ref={accountRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                onClick={() => setAccountOpen((o) => !o)}
                className="flex h-[42px] items-center gap-2.5 rounded-[30px] bg-[var(--surface-subtle)] py-[5px] pr-3 pl-[5px] text-[13px] font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-muted)]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent-ink)]">
                  {user?.image && !avatarError ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={user.image}
                      alt={user.name ? `${user.name} avatar` : "User avatar"}
                      onError={() => setAvatarError(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initials
                  )}
                </span>
                <span className="max-w-36 truncate">{user?.name || user?.email || "Account"}</span>
                <NavArrowDown
                  className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </button>

              <AnimatePresence>
                {accountOpen ? (
                  <motion.div
                    role="menu"
                    initial={
                      prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.97 }
                    }
                    animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.97 }}
                    transition={prefersReducedMotion ? REDUCED_FADE : ICON_SPRING}
                    className="absolute right-0 z-40 mt-2 w-56 rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-2 shadow-[var(--shadow-modal)]"
                  >
                    <div className="border-b border-[var(--border-hairline)] px-3 py-2">
                      <p className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                        {user?.name || "Account"}
                      </p>
                      <p className="truncate text-[11px] text-[var(--ink-muted)]">{user?.email}</p>
                    </div>
                    <div className="mt-1 space-y-0.5">
                      <Link
                        href="/me/profile"
                        role="menuitem"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2 rounded-[12px] px-3 py-2 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                      >
                        <UserIcon
                          className="h-4 w-4 shrink-0"
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />
                        <span>Profile</span>
                      </Link>
                      <Link
                        href="/me/registrations"
                        role="menuitem"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2 rounded-[12px] px-3 py-2 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                      >
                        <QrCode className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                        <span>My Tickets</span>
                      </Link>
                    </div>

                    <div className="mt-1 border-t border-[var(--border-hairline)] pt-1 space-y-0.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={toggleTheme}
                        data-cuelume-toggle=""
                        className="flex w-full items-center justify-between gap-2 rounded-[12px] px-3 py-2 text-left text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                      >
                        <span className="flex items-center gap-2">
                          {isDark ? (
                            <HalfMoon
                              className="h-4 w-4 shrink-0"
                              strokeWidth={1.8}
                              aria-hidden="true"
                            />
                          ) : (
                            <SunLight
                              className="h-4 w-4 shrink-0"
                              strokeWidth={1.8}
                              aria-hidden="true"
                            />
                          )}
                          <span>Theme</span>
                        </span>
                        <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                          {isDark ? "Dark" : "Light"}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={toggleSound}
                        data-cuelume-silent=""
                        className="flex w-full items-center justify-between gap-2 rounded-[12px] px-3 py-2 text-left text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                      >
                        <span className="flex items-center gap-2">
                          {soundEnabled ? (
                            <SoundHigh
                              className="h-4 w-4 shrink-0"
                              strokeWidth={1.8}
                              aria-hidden="true"
                            />
                          ) : (
                            <SoundOff
                              className="h-4 w-4 shrink-0"
                              strokeWidth={1.8}
                              aria-hidden="true"
                            />
                          )}
                          <span>Sound</span>
                        </span>
                        <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                          {soundEnabled ? "On" : "Off"}
                        </span>
                      </button>
                    </div>

                    <div className="mt-1 border-t border-[var(--border-hairline)] pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={onSignOut}
                        disabled={signingOut}
                        className="flex w-full items-center gap-2 rounded-[12px] px-3 py-2 text-left text-xs font-medium text-[var(--status-danger)] transition-colors hover:bg-[var(--status-danger-soft)] disabled:opacity-50"
                      >
                        <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                        <span>{signingOut ? "Signing out..." : "Sign out"}</span>
                      </button>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          </div>

          <main>{children}</main>
        </div>
      </div>
    </div>
  );
}
