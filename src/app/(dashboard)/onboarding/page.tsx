"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { z } from "zod";
import { ApiError, createOrganization } from "@/lib/api-client";
import { MODAL_SPRING, REDUCED_FADE } from "@/lib/motion";
import { Alert } from "@/components/ui/alert";
import { ActionButton, useActionFeedback } from "@/components/ui/action-button";
import { Input, inputBaseClasses } from "@/components/ui/input";
import { FieldError, Label } from "@/components/ui/label";
import { ThemeToggle } from "@/components/theme/theme-provider";
import { SoundToggle } from "@/components/sound/sound-provider";

const schema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  slug: z
    .string()
    .trim()
    .min(2, "Slug must be at least 2 characters")
    .max(60)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens"),
  description: z.string().trim().max(500).optional(),
});

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export default function OnboardingPage() {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const [name, setName] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [slugTouched, setSlugTouched] = React.useState(false);
  const [description, setDescription] = React.useState("");
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);
  const [actionState, setActionState] = useActionFeedback("idle");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = schema.safeParse({ name, slug, description: description || undefined });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const i of parsed.error.issues) errs[String(i.path[0])] ??= i.message;
      setErrors(errs);
      setActionState("error");
      return;
    }
    setErrors({});
    setActionState("loading");
    try {
      const org = await createOrganization(parsed.data);
      setActionState("success");
      router.replace(`/orgs/${org.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create organization.");
      setActionState("error");
    }
  }

  const submitting = actionState === "loading";

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center bg-[var(--surface-subtle)] px-4 py-12 sm:px-6">
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <ThemeToggle />
        <SoundToggle />
      </div>

      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 py-1.5 text-[15px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)] shadow-[var(--shadow-card)]"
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
        className="w-full max-w-[480px] rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6 shadow-[var(--shadow-card)] sm:p-8"
      >
        <div className="mb-6 space-y-1.5">
          <p className="text-[10px] font-semibold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
            Workspace Setup
          </p>
          <h1 className="text-2xl font-semibold tracking-[-0.03em] text-[var(--ink-primary)]">
            Create your organization
          </h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Organizations own events and teams. You can invite members after creating it.
          </p>
        </div>

        <form onSubmit={onSubmit} noValidate className="space-y-4">
          {error ? <Alert kind="error">{error}</Alert> : null}
          <div>
            <Label htmlFor="org-name">Organization name</Label>
            <Input
              id="org-name"
              value={name}
              placeholder="Acme Events"
              disabled={submitting}
              invalid={!!errors.name}
              onChange={(e) => {
                setName(e.target.value);
                if (!slugTouched) setSlug(slugify(e.target.value));
              }}
            />
            <FieldError>{errors.name}</FieldError>
          </div>
          <div>
            <Label htmlFor="org-slug">URL slug</Label>
            <Input
              id="org-slug"
              value={slug}
              placeholder="acme-events"
              disabled={submitting}
              invalid={!!errors.slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
            />
            <FieldError>{errors.slug}</FieldError>
          </div>
          <div>
            <Label htmlFor="org-desc">Description (optional)</Label>
            <textarea
              id="org-desc"
              rows={3}
              value={description}
              placeholder="What kind of events does your team host?"
              disabled={submitting}
              onChange={(e) => setDescription(e.target.value)}
              className={inputBaseClasses}
            />
            <FieldError>{errors.description}</FieldError>
          </div>
          <ActionButton
            type="submit"
            state={actionState}
            loadingLabel="Creating..."
            successLabel="Workspace created"
            errorLabel="Check details"
            className="w-full"
          >
            Create organization
          </ActionButton>
        </form>
      </motion.div>
    </main>
  );
}
