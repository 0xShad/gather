"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Eye, EyeClosed } from "iconoir-react";
import { motion, useReducedMotion } from "motion/react";
import { useForm, type Resolver } from "react-hook-form";
import { toast } from "sonner";
import { ApiError, listOrganizations, signInEmail, signUpEmail } from "@/lib/api-client";
import { getPasswordStrengthChecks, signInSchema, signUpSchema } from "@/lib/auth-schemas";
import { MODAL_SPRING, REDUCED_FADE } from "@/lib/motion";
import { safeNext } from "@/lib/use-auth";
import { cn } from "@/lib/utils";
import { INPUT_LIMITS } from "@/lib/validation";
import { ActionButton, useActionFeedback } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { FieldError, Label } from "@/components/ui/label";
import { Cloudscape } from "@/components/marketing/cloudscape";
import { SoundToggle } from "@/components/sound/sound-provider";
import { ThemeToggle, useTheme } from "@/components/theme/theme-provider";

type AuthFormValues = {
  name?: string;
  email: string;
  password: string;
};

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const isSignup = mode === "signup";
  const prefersReducedMotion = useReducedMotion();
  const { theme } = useTheme();

  const [error, setError] = React.useState<string | null>(null);
  const [showPassword, setShowPassword] = React.useState(false);
  const [actionState, setActionState] = useActionFeedback("idle");

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<AuthFormValues>({
    resolver: zodResolver(isSignup ? signUpSchema : signInSchema) as Resolver<AuthFormValues>,
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: {
      name: "",
      email: "",
      password: "",
    },
  });

  const passwordValue = watch("password") ?? "";
  const passwordChecks = getPasswordStrengthChecks(passwordValue);

  const passwordRequirements = [
    { key: "minLength", label: "At least 8 characters", met: passwordChecks.minLength },
    { key: "hasUpper", label: "One uppercase letter (A–Z)", met: passwordChecks.hasUpper },
    { key: "hasLower", label: "One lowercase letter (a–z)", met: passwordChecks.hasLower },
    { key: "hasNumber", label: "One number (0–9)", met: passwordChecks.hasNumber },
    { key: "hasSymbol", label: "One symbol (!@#$...)", met: passwordChecks.hasSymbol },
  ] as const;

  async function onValid(values: AuthFormValues) {
    setError(null);
    setActionState("loading");
    try {
      const normalizedEmail = values.email.trim().toLowerCase();
      if (isSignup) {
        await signUpEmail({
          name: (values.name ?? "").trim(),
          email: normalizedEmail,
          password: values.password,
        });
      } else {
        await signInEmail({
          email: normalizedEmail,
          password: values.password,
        });
      }
      setActionState("success");
      toast.success(isSignup ? "Account created. Welcome to Gather!" : "Signed in successfully.");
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
      const message =
        err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
      setError(message);
      toast.error(message);
      setActionState("error");
    }
  }

  function onInvalid() {
    setActionState("error");
  }

  const suffix = next ? `?next=${encodeURIComponent(next)}` : "";
  const isSubmitting = actionState === "loading";

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[var(--surface-canvas)] px-4 py-10 sm:px-6">
      <Cloudscape
        colorBottom={theme === "dark" ? "#1e1b4b" : "#dbeafe"}
        colorMid={theme === "dark" ? "#141824" : "#eff6ff"}
        colorTop={theme === "dark" ? "#0b0c0e" : "#fafafa"}
        speed={0.45}
        className="pointer-events-none fixed inset-0"
      />

      {/* Contrast scrim for razor-sharp legibility in both light and dark modes */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_center,rgba(250,250,250,0.68)_0%,rgba(250,250,250,0.34)_55%,transparent_100%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(11,12,14,0.68)_0%,rgba(11,12,14,0.34)_55%,transparent_100%)]"
      />

      <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
        <ThemeToggle />
        <SoundToggle />
      </div>

      {/* Top Brand Pill */}
      <Link
        href="/"
        className="relative z-10 mb-6 inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/90 px-3.5 py-1.5 text-[15px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)] shadow-[var(--shadow-card)] backdrop-blur-md transition-colors hover:bg-[var(--surface-canvas)]"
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
        className="relative z-10 w-full max-w-[440px] rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/92 p-6 shadow-[var(--shadow-card)] backdrop-blur-md sm:p-8"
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

        <form onSubmit={handleSubmit(onValid, onInvalid)} noValidate className="space-y-4">
          {error ? <Alert kind="error">{error}</Alert> : null}
          {isSignup ? (
            <div>
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                autoComplete="name"
                placeholder="Ada Lovelace"
                maxLength={80}
                disabled={isSubmitting}
                invalid={!!errors.name}
                aria-describedby="name-error"
                {...register("name")}
              />
              <FieldError id="name-error">{errors.name?.message}</FieldError>
            </div>
          ) : null}
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@organization.org"
              maxLength={INPUT_LIMITS.auth.emailMax}
              disabled={isSubmitting}
              invalid={!!errors.email}
              aria-describedby="email-error"
              {...register("email")}
            />
            <FieldError id="email-error">{errors.email?.message}</FieldError>
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete={isSignup ? "new-password" : "current-password"}
                placeholder="••••••••"
                maxLength={INPUT_LIMITS.auth.passwordMax}
                disabled={isSubmitting}
                invalid={!!errors.password}
                aria-describedby="password-error"
                className="pr-10"
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={isSubmitting}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute top-1/2 right-2.5 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--ink-primary)] disabled:pointer-events-none disabled:opacity-50"
              >
                {showPassword ? (
                  <EyeClosed className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                )}
              </button>
            </div>
            <FieldError id="password-error">{errors.password?.message}</FieldError>

            {isSignup ? (
              <ul
                aria-label="Password requirements"
                className="mt-2.5 grid grid-cols-1 gap-1 text-xs sm:grid-cols-2"
              >
                {passwordRequirements.map((req) => (
                  <li
                    key={req.key}
                    className={cn(
                      "flex items-center gap-1.5 transition-colors",
                      req.met ? "text-[var(--status-success)]" : "text-[var(--ink-muted)]"
                    )}
                  >
                    {req.met ? (
                      <Check
                        className="h-3.5 w-3.5 shrink-0"
                        strokeWidth={2.2}
                        aria-hidden="true"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="mx-1 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60"
                      />
                    )}
                    <span>{req.label}</span>
                  </li>
                ))}
              </ul>
            ) : null}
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
