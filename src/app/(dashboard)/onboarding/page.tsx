"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { toast } from "sonner";
import { ApiError, createOrganization } from "@/lib/api-client";
import { MODAL_SPRING, REDUCED_FADE } from "@/lib/motion";
import {
  INPUT_LIMITS,
  slugify,
  validateOrgDescription,
  validateOrgName,
  validateOrgSlug,
} from "@/lib/validation";
import { Alert } from "@/components/ui/alert";
import { ActionButton, useActionFeedback } from "@/components/ui/action-button";
import { Input, inputBaseClasses } from "@/components/ui/input";
import { FieldError, Label } from "@/components/ui/label";
import { ThemeToggle } from "@/components/theme/theme-provider";
import { SoundToggle } from "@/components/sound/sound-provider";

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

  function validateField(field: "name" | "slug" | "description", value: string) {
    let msg: string | null = null;
    if (field === "name") msg = validateOrgName(value);
    else if (field === "slug") msg = validateOrgSlug(value);
    else if (field === "description") msg = validateOrgDescription(value);

    setErrors((prev) => {
      if (!msg) {
        if (!(field in prev)) return prev;
        const nextErrs = { ...prev };
        delete nextErrs[field];
        return nextErrs;
      }
      return { ...prev, [field]: msg };
    });
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const errs: Record<string, string> = {};
    const nameErr = validateOrgName(name);
    if (nameErr) errs.name = nameErr;
    const slugErr = validateOrgSlug(slug);
    if (slugErr) errs.slug = slugErr;
    const descErr = validateOrgDescription(description);
    if (descErr) errs.description = descErr;

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      setActionState("error");
      return;
    }
    setErrors({});
    setActionState("loading");
    try {
      const org = await createOrganization({
        name: name.trim(),
        slug: slug.trim(),
        description: description.trim() || undefined,
      });
      setActionState("success");
      toast.success(`Workspace "${org.name}" created.`);
      router.replace(`/orgs/${org.id}`);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Could not create organization.";
      setError(message);
      toast.error(message);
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
              maxLength={INPUT_LIMITS.org.nameMax}
              placeholder="Acme Events"
              disabled={submitting}
              invalid={!!errors.name}
              onChange={(e) => {
                setName(e.target.value);
                if (!slugTouched) setSlug(slugify(e.target.value));
              }}
              onBlur={(e) => validateField("name", e.target.value)}
            />
            <FieldError>{errors.name}</FieldError>
          </div>
          <div>
            <Label htmlFor="org-slug">URL slug</Label>
            <Input
              id="org-slug"
              value={slug}
              maxLength={INPUT_LIMITS.org.slugMax}
              placeholder="acme-events"
              disabled={submitting}
              invalid={!!errors.slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              onBlur={(e) => validateField("slug", e.target.value)}
            />
            <FieldError>{errors.slug}</FieldError>
          </div>
          <div>
            <Label htmlFor="org-desc">Description (optional)</Label>
            <textarea
              id="org-desc"
              rows={3}
              value={description}
              maxLength={INPUT_LIMITS.org.descriptionMax}
              placeholder="What kind of events does your team host?"
              disabled={submitting}
              aria-invalid={!!errors.description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={(e) => validateField("description", e.target.value)}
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
