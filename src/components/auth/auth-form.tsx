"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import { ApiError, listOrganizations, signInEmail, signUpEmail } from "@/lib/api-client";
import { safeNext } from "@/lib/use-auth";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FieldError, Label } from "@/components/ui/label";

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
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [submitting, setSubmitting] = React.useState(false);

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
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      const data = parsed.data as { name?: string; email: string; password: string };
      if (isSignup) {
        await signUpEmail({ name: data.name ?? "", email: data.email, password: data.password });
      } else {
        await signInEmail({ email: data.email, password: data.password });
      }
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
      setSubmitting(false);
    }
  }

  const suffix = next ? `?next=${encodeURIComponent(next)}` : "";

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader>
          <Link href="/" className="mb-2 text-lg font-bold text-indigo-700">
            Gather
          </Link>
          <CardTitle>{isSignup ? "Create your account" : "Welcome back"}</CardTitle>
          <CardDescription>
            {isSignup ? "Start organizing events in minutes." : "Sign in to your Gather account."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} noValidate className="space-y-4">
            {error ? <Alert kind="error">{error}</Alert> : null}
            {isSignup ? (
              <div>
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  name="name"
                  autoComplete="name"
                  disabled={submitting}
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
                disabled={submitting}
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
                disabled={submitting}
                invalid={!!fieldErrors.password}
                aria-describedby="password-error"
              />
              <FieldError id="password-error">{fieldErrors.password}</FieldError>
            </div>
            <Button type="submit" className="w-full" loading={submitting}>
              {submitting
                ? isSignup
                  ? "Creating account…"
                  : "Signing in…"
                : isSignup
                  ? "Create account"
                  : "Sign in"}
            </Button>
          </form>
          <p className="mt-4 text-center text-sm text-slate-600">
            {isSignup ? "Already have an account?" : "New to Gather?"}{" "}
            <Link
              href={`${isSignup ? "/login" : "/signup"}${suffix}`}
              className="font-medium text-indigo-700 hover:underline"
            >
              {isSignup ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
