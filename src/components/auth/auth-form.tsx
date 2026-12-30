"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { z } from "zod";
import { ApiError, listOrganizations, signInEmail, signUpEmail } from "@/lib/api-client";
import { safeNext } from "@/lib/use-auth";
import { MODAL_SPRING, REDUCED_FADE } from "@/lib/motion";
import { Alert } from "@/components/ui/alert";
import { ActionButton, useActionFeedback } from "@/components/ui/action-button";
import { Input } from "@/components/ui/input";
import { FieldError, Label } from "@/components/ui/label";
import { ThemeToggle } from "@/components/theme/theme-provider";
import { SoundToggle } from "@/components/sound/sound-provider";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});
const signupSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(100),
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const isSignup = mode === "signup";
  const prefersReducedMotion = useReducedMotion();

  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [actionState, setActionState] = useActionFeedback("idle");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const raw = {
      name: String(form.get("name") ?? ""),
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
    };
    const parsed = (isSignup ? signupSchema : loginSchema).safeParse(raw);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) errs[String(issue.path[0])] ??= issue.message;
      setFieldErrors(errs);
      setActionState("error");
      return;
    }
    setFieldErrors({});
    setActionState("loading");
    try {
      const data = parsed.data as { name?: string; email: string; password: string };
      if (isSignup) {
        await signUpEmail({ name: data.name ?? "", email: data.email, password: data.password });
      } else {
        await signInEmail({ email: data.email, password: data.password });
      }
      setActionState("success");
      if (next) {
        router.replace(safeNext(next, "/orgs"));
        return;
      }
      if (isSignup) {
        router.replace("/onboarding");
        return;
      }
      const orgs = await listOrganizations().catch(() => null);
      router.replace(orgs && orgs.length === 0 ? "/onboarding" : "/orgs");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      setActionState("error");
    }
  }

  const suffix = next ? `?next=${encodeURIComponent(next)}` : "";
  const isSubmitting = actionState === "loading";

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center bg-[var(--surface-subtle)] px-4 py-10 sm:px-6">
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <ThemeToggle />
        <SoundToggle />
      </div>

      {/* Top Brand Pill */}
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 py-1.5 text-[15px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)] shadow-[var(--shadow-card)] transition-colors hover:bg-[var(--surface-canvas)]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/gather_icon.png"
          alt="Gather"
          width={22}
          height={22}
          className="h-[22px] w-[22px] rounded-[6px] object-cover"
        />
        <span>Gather</span>
      </Link>

      <motion.div
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.985 }}
        animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
        transition={prefersReducedMotion ? REDUCED_FADE : MODAL_SPRING}
        className="w-full max-w-[440px] rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6 shadow-[var(--shadow-card)] sm:p-8"
      >
        <div className="mb-6 space-y-1.5">
          <p className="text-[10px] font-semibold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
            {isSignup ? "Create account" : "Account access"}
          </p>
          <h1 className="text-2xl font-semibold tracking-[-0.03em] text-[var(--ink-primary)]">
            {isSignup ? "Start with Gather" : "Welcome back"}
          </h1>
          <p className="text-sm text-[var(--ink-muted)]">
            {isSignup
              ? "Set up your workspace and start running events in minutes."
              : "Sign in to manage events, teams, and QR check-ins."}
          </p>
        </div>

        <form onSubmit={onSubmit} noValidate className="space-y-4">
          {error ? <Alert kind="error">{error}</Alert> : null}
          {isSignup ? (
            <div>
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                name="name"
                autoComplete="name"
                placeholder="Ada Lovelace"
                disabled={isSubmitting}
                invalid={!!fieldErrors.name}
                aria-describedby="name-error"
              />
              <FieldError id="name-error">{fieldErrors.name}</FieldError>
            </div>
          ) : null}
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@organization.org"
              disabled={isSubmitting}
              invalid={!!fieldErrors.email}
              aria-describedby="email-error"
            />
            <FieldError id="email-error">{fieldErrors.email}</FieldError>
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              placeholder="••••••••"
              disabled={isSubmitting}
              invalid={!!fieldErrors.password}
              aria-describedby="password-error"
            />
            <FieldError id="password-error">{fieldErrors.password}</FieldError>
          </div>
          <ActionButton
            type="submit"
            state={actionState}
            loadingLabel={isSignup ? "Creating account..." : "Signing in..."}
            successLabel={isSignup ? "Account ready" : "Signed in"}
            errorLabel="Check details"
            className="mt-2 w-full"
          >
            {isSignup ? "Create account" : "Sign in"}
          </ActionButton>
        </form>

        <div className="mt-6 border-t border-[var(--border-hairline)] pt-5 text-center text-sm text-[var(--ink-muted)]">
          {isSignup ? "Already have an account?" : "New to Gather?"}{" "}
          <Link
            href={`${isSignup ? "/login" : "/signup"}${suffix}`}
            className="font-semibold text-[var(--accent-ink)] hover:underline"
          >
            {isSignup ? "Sign in" : "Create an account"}
          </Link>
        </div>
      </motion.div>
    </main>
  );
}
