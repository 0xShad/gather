"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Camera,
  HalfMoon,
  Mail,
  SoundHigh,
  SoundOff,
  SunLight,
  User as UserIcon,
} from "iconoir-react";
import { ActionButton, useActionFeedback } from "@/components/ui/action-button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { FloatingToast, type ToastMessage } from "@/components/ui/toast";
import { SoundToggle, SoundVolumeControl, useSound } from "@/components/sound/sound-provider";
import { ThemeToggle, useTheme } from "@/components/theme/theme-provider";
import { peekCache, subscribeCache } from "@/lib/client-cache";
import {
  ALLOWED_AVATAR_TYPES,
  MAX_AVATAR_BYTES,
  getProfile,
  updateProfile,
  uploadAvatar,
  type UserProfile,
} from "@/lib/profile-client";
import { AuthGate, useUser } from "@/lib/use-auth";
import { cn } from "@/lib/utils";

const PROFILE_NAME_PATTERN = /^[A-Za-z\u00C0-\u024F\s'-]+$/;

function validateProfileName(raw: string): string | null {
  if (raw.includes("\0")) {
    return "Name contains invalid characters.";
  }
  const trimmed = raw.trim();
  if (trimmed.length < 2) {
    return "Name must be at least 2 characters.";
  }
  if (trimmed.length > 80) {
    return "Name must be at most 80 characters.";
  }
  if (!PROFILE_NAME_PATTERN.test(trimmed)) {
    return "Name may only contain letters, spaces, hyphens, and apostrophes.";
  }
  return null;
}

function getInitials(name?: string | null, email?: string | null) {
  const source = (name || email || "G").trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function unwrapProfile(raw: UserProfile | { user: UserProfile }): UserProfile {
  return raw && typeof raw === "object" && "user" in raw ? raw.user : raw;
}

function ProfileContent() {
  const sessionUser = useUser();
  const { theme, setTheme } = useTheme();
  const { enabled: soundEnabled, toggleEnabled: toggleSound } = useSound();

  const initialProfile = React.useMemo(() => {
    const cached = peekCache<UserProfile | { user: UserProfile }>("/api/v1/me");
    return cached ? unwrapProfile(cached.data) : null;
  }, []);

  const [profile, setProfile] = React.useState<UserProfile | null>(initialProfile);
  const [loading, setLoading] = React.useState(initialProfile === null);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [name, setName] = React.useState(initialProfile?.name ?? sessionUser?.name ?? "");
  const [nameError, setNameError] = React.useState<string | null>(null);
  const [saveState, setSaveState] = useActionFeedback();

  const [avatarPreview, setAvatarPreview] = React.useState<string | null>(
    initialProfile?.image ?? sessionUser?.image ?? null
  );
  const [avatarImgError, setAvatarImgError] = React.useState(false);
  const [avatarError, setAvatarError] = React.useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const [toast, setToast] = React.useState<ToastMessage | null>(null);

  React.useEffect(() => {
    const ctrl = new AbortController();
    if (!initialProfile) {
      setLoading(true);
    }
    setLoadError(null);

    const unsub = subscribeCache<UserProfile | { user: UserProfile }>("/api/v1/me", (raw) => {
      const data = unwrapProfile(raw);
      setProfile(data);
      setName(data.name ?? "");
      setAvatarPreview(data.image ?? null);
      setAvatarImgError(false);
      setLoading(false);
    });

    getProfile(ctrl.signal)
      .then((data) => {
        setProfile(data);
        setName(data.name ?? "");
        setAvatarPreview(data.image ?? null);
        setAvatarImgError(false);
      })
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) {
          setLoadError(err instanceof Error ? err.message : "Failed to load profile.");
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });

    return () => {
      ctrl.abort();
      unsub();
    };
  }, [initialProfile]);

  async function handleSaveDetails(e: React.FormEvent) {
    e.preventDefault();
    const validationError = validateProfileName(name);
    setNameError(validationError);
    if (validationError) {
      setSaveState("error");
      return;
    }

    setSaveState("loading");
    try {
      const updated = await updateProfile({ name: name.trim() });
      setProfile(updated);
      setName(updated.name);
      setSaveState("success");
      setToast({
        id: String(Date.now()),
        message: "Profile updated",
        kind: "success",
      });
    } catch (err: unknown) {
      setSaveState("error");
      const message = err instanceof Error ? err.message : "Failed to update profile.";
      setNameError(message);
      setToast({
        id: String(Date.now()),
        message,
        kind: "error",
      });
    }
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setAvatarError(null);

    if (!(ALLOWED_AVATAR_TYPES as readonly string[]).includes(file.type)) {
      const msg = "Please choose a PNG, JPEG, or WebP image.";
      setAvatarError(msg);
      setToast({ id: String(Date.now()), message: msg, kind: "error" });
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      const msg = "Image must be 5 MB or smaller.";
      setAvatarError(msg);
      setToast({ id: String(Date.now()), message: msg, kind: "error" });
      return;
    }

    const previousPreview = avatarPreview;
    const objectUrl = URL.createObjectURL(file);
    setAvatarPreview(objectUrl);
    setAvatarImgError(false);
    setUploadingAvatar(true);

    try {
      const result = await uploadAvatar(file);
      setProfile(result.user);
      setAvatarPreview(result.url);
      setAvatarImgError(false);
      setToast({
        id: String(Date.now()),
        message: "Avatar updated",
        kind: "success",
      });
    } catch (err: unknown) {
      setAvatarPreview(previousPreview);
      const msg = err instanceof Error ? err.message : "Failed to upload avatar.";
      setAvatarError(msg);
      setToast({ id: String(Date.now()), message: msg, kind: "error" });
    } finally {
      URL.revokeObjectURL(objectUrl);
      setUploadingAvatar(false);
    }
  }

  const displayEmail = profile?.email ?? sessionUser?.email ?? "";
  const displayName = profile?.name ?? sessionUser?.name ?? "";
  const initials = getInitials(displayName, displayEmail);
  const isVerified = profile?.emailVerified ?? false;
  const hasChanges = profile ? name.trim() !== profile.name : false;

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <header className="glass-surface sticky top-0 z-30 border-b border-[var(--border-hairline)]">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/orgs"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>Workspace</span>
            </Link>
            <Link href="/" className="hidden items-center gap-2 sm:flex">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/gather_icon.png"
                alt="Gather"
                width={22}
                height={22}
                className="h-5.5 w-5.5 rounded-[6px] object-cover"
              />
              <span className="text-[15px] font-bold tracking-[-0.03em] text-[var(--ink-primary)]">
                Gather
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/me/registrations"
              className="rounded-full px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
            >
              My Tickets
            </Link>
            <SoundToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-[-0.03em] text-[var(--ink-primary)]">
            Profile &amp; Preferences
          </h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            Manage your personal details, avatar, and workspace preferences.
          </p>
        </div>

        {loading ? (
          <div className="space-y-5" aria-busy="true" aria-label="Loading profile">
            <Skeleton className="h-36 w-full rounded-[22px]" />
            <Skeleton className="h-64 w-full rounded-[22px]" />
            <Skeleton className="h-44 w-full rounded-[22px]" />
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="rounded-[22px] border border-[var(--status-danger)]/30 bg-[var(--surface-subtle)] p-6 text-sm text-[var(--status-danger)]"
          >
            {loadError}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Avatar Card */}
            <section
              aria-labelledby="avatar-heading"
              className="rounded-[22px] bg-[var(--surface-subtle)] p-2"
            >
              <div className="rounded-[18px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 sm:p-6">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-4">
                    <div className="relative flex h-[76px] w-[76px] shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-lg font-semibold text-[var(--ink-secondary)]">
                      {avatarPreview && !avatarImgError ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={avatarPreview}
                          alt={displayName ? `${displayName} avatar` : "User avatar"}
                          onError={() => setAvatarImgError(true)}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span aria-hidden="true">{initials}</span>
                      )}
                    </div>

                    <div className="space-y-1">
                      <h2
                        id="avatar-heading"
                        className="text-base font-semibold tracking-[-0.02em] text-[var(--ink-primary)]"
                      >
                        Profile photo
                      </h2>
                      <p className="text-xs text-[var(--ink-muted)]">
                        PNG, JPEG, WebP · up to 5 MB
                      </p>
                      {avatarError ? (
                        <p role="alert" className="text-xs font-medium text-[var(--status-danger)]">
                          {avatarError}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleAvatarChange}
                      className="sr-only"
                      aria-label="Upload profile photo"
                    />
                    <button
                      type="button"
                      disabled={uploadingAvatar}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Camera className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                      <span>{uploadingAvatar ? "Uploading..." : "Change photo"}</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Profile Details Form */}
            <section
              aria-labelledby="details-heading"
              className="rounded-[22px] bg-[var(--surface-subtle)] p-2"
            >
              <form
                onSubmit={handleSaveDetails}
                noValidate
                className="space-y-5 rounded-[18px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 sm:p-6"
              >
                <div className="space-y-1">
                  <h2
                    id="details-heading"
                    className="text-base font-semibold tracking-[-0.02em] text-[var(--ink-primary)]"
                  >
                    Personal details
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Your name is shown to event organizers and team members.
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-name"
                      className="flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)]"
                    >
                      <UserIcon
                        className="h-3.5 w-3.5 shrink-0"
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />
                      <span>Full name</span>
                    </label>
                    <Input
                      id="profile-name"
                      name="name"
                      type="text"
                      value={name}
                      invalid={Boolean(nameError)}
                      maxLength={80}
                      autoComplete="name"
                      placeholder="Ada Lovelace"
                      onChange={(e) => {
                        const next = e.target.value;
                        setName(next);
                        if (nameError) {
                          setNameError(validateProfileName(next));
                        }
                      }}
                    />
                    {nameError ? (
                      <p role="alert" className="text-xs font-medium text-[var(--status-danger)]">
                        {nameError}
                      </p>
                    ) : (
                      <p className="text-xs text-[var(--ink-muted)]">
                        2–80 characters; letters, spaces, hyphens, and apostrophes only.
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="profile-email"
                        className="flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)]"
                      >
                        <Mail
                          className="h-3.5 w-3.5 shrink-0"
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />
                        <span>Email address</span>
                      </label>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 text-xs font-medium",
                          isVerified ? "text-[var(--status-positive)]" : "text-[var(--ink-muted)]"
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "h-1.5 w-1.5 rounded-full",
                            isVerified ? "bg-[var(--status-positive)]" : "bg-[var(--ink-muted)]"
                          )}
                        />
                        {isVerified ? "Verified" : "Unverified"}
                      </span>
                    </div>
                    <Input
                      id="profile-email"
                      type="email"
                      value={displayEmail}
                      readOnly
                      disabled
                      aria-readonly="true"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end border-t border-[var(--border-hairline)] pt-4">
                  <ActionButton
                    type="submit"
                    state={saveState}
                    disabled={!hasChanges && saveState === "idle"}
                    loadingLabel="Saving..."
                    successLabel="Saved"
                    errorLabel="Check input"
                  >
                    Save changes
                  </ActionButton>
                </div>
              </form>
            </section>

            {/* Preferences Card */}
            <section
              aria-labelledby="preferences-heading"
              className="rounded-[22px] bg-[var(--surface-subtle)] p-2"
            >
              <div className="space-y-5 rounded-[18px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 sm:p-6">
                <div className="space-y-1">
                  <h2
                    id="preferences-heading"
                    className="text-base font-semibold tracking-[-0.02em] text-[var(--ink-primary)]"
                  >
                    Preferences
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Customize appearance and tactile audio cues for this browser.
                  </p>
                </div>

                <div className="divide-y divide-[var(--border-hairline)]">
                  <div className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-medium text-[var(--ink-primary)]">Theme</p>
                      <p className="text-xs text-[var(--ink-muted)]">
                        Switch between light and dark surface palettes.
                      </p>
                    </div>
                    <div
                      role="group"
                      aria-label="Theme selection"
                      className="inline-flex rounded-full border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-1"
                    >
                      <button
                        type="button"
                        onClick={() => setTheme("light")}
                        aria-pressed={theme === "light"}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                          theme === "light"
                            ? "bg-[var(--surface-elevated)] text-[var(--ink-primary)] shadow-sm"
                            : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                        )}
                      >
                        <SunLight
                          className="h-3.5 w-3.5 shrink-0"
                          strokeWidth={1.9}
                          aria-hidden="true"
                        />
                        <span>Light</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTheme("dark")}
                        aria-pressed={theme === "dark"}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                          theme === "dark"
                            ? "bg-[var(--surface-elevated)] text-[var(--ink-primary)] shadow-sm"
                            : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                        )}
                      >
                        <HalfMoon
                          className="h-3.5 w-3.5 shrink-0"
                          strokeWidth={1.9}
                          aria-hidden="true"
                        />
                        <span>Dark</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3 pt-4">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-[var(--ink-primary)]">
                          UI sound cues
                        </p>
                        <p className="text-xs text-[var(--ink-muted)]">
                          Subtle tactile feedback on actions and check-ins.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={toggleSound}
                        aria-pressed={soundEnabled}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-muted)]"
                      >
                        {soundEnabled ? (
                          <>
                            <SoundHigh
                              className="h-3.5 w-3.5 shrink-0"
                              strokeWidth={1.9}
                              aria-hidden="true"
                            />
                            <span>On</span>
                          </>
                        ) : (
                          <>
                            <SoundOff
                              className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]"
                              strokeWidth={1.9}
                              aria-hidden="true"
                            />
                            <span className="text-[var(--ink-muted)]">Muted</span>
                          </>
                        )}
                      </button>
                    </div>
                    <SoundVolumeControl />
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      <FloatingToast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default function ProfilePage() {
  return (
    <AuthGate>
      <ProfileContent />
    </AuthGate>
  );
}
