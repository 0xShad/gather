"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { Group, UserPlus } from "iconoir-react";
import { toast } from "sonner";
import {
  ApiError,
  inviteMember,
  listMembers,
  removeMember,
  updateMember,
  type Member,
  type OrgRole,
  type Page,
} from "@/lib/api-client";
import { peekCache, subscribeCache } from "@/lib/client-cache";
import { Alert } from "@/components/ui/alert";
import { RoleBadge, ROLE_LABELS } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, inputBaseClasses } from "@/components/ui/input";
import { FieldError, Label } from "@/components/ui/label";
import { INPUT_LIMITS, validateInviteEmail } from "@/lib/validation";
import { Skeleton } from "@/components/ui/skeleton";

const ROLES = Object.keys(ROLE_LABELS) as OrgRole[];
const inviteRoles = ROLES.filter((r) => r !== "OWNER");

export default function MembersPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const membersKey = `/api/v1/organizations/${encodeURIComponent(orgId)}/members?limit=25`;
  const [members, setMembers] = React.useState<Member[]>(
    () => peekCache<Page<Member>>(membersKey)?.data.items ?? []
  );
  const [cursor, setCursor] = React.useState<string | null>(
    () => peekCache<Page<Member>>(membersKey)?.data.nextCursor ?? null
  );
  const [loading, setLoading] = React.useState(() => peekCache<Page<Member>>(membersKey) === null);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [attempt, setAttempt] = React.useState(0);

  const [inviteOpen, setInviteOpen] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<OrgRole>("ORGANIZER");
  const [emailError, setEmailError] = React.useState<string | undefined>();
  const [inviteError, setInviteError] = React.useState<string | null>(null);
  const [inviting, setInviting] = React.useState(false);

  const [removing, setRemoving] = React.useState<Member | null>(null);
  const [removeBusy, setRemoveBusy] = React.useState(false);
  const [removeError, setRemoveError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const cached = peekCache<Page<Member>>(membersKey);
    if (cached) {
      setMembers(cached.data.items);
      setCursor(cached.data.nextCursor);
      setLoading(false);
    } else {
      setLoading(true);
    }

    const ctrl = new AbortController();
    const unsub = subscribeCache<Page<Member>>(membersKey, (p) => {
      setMembers(p.items);
      setCursor(p.nextCursor);
      setError(null);
      setLoading(false);
    });

    listMembers(orgId, {}, ctrl.signal)
      .then((p) => {
        setMembers(p.items);
        setCursor(p.nextCursor);
        setError(null);
      })
      .catch((e: unknown) => !ctrl.signal.aborted && setError((e as Error).message))
      .finally(() => !ctrl.signal.aborted && setLoading(false));
    return () => {
      ctrl.abort();
      unsub();
    };
  }, [orgId, membersKey, attempt]);

  async function loadMore() {
    if (!cursor) return;
    setLoadingMore(true);
    try {
      const p = await listMembers(orgId, { cursor });
      setMembers((m) => [...m, ...p.items]);
      setCursor(p.nextCursor);
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setLoadingMore(false);
    }
  }

  async function onInvite(e: React.FormEvent) {
    e.preventDefault();
    const err = validateInviteEmail(email);
    if (err) {
      setEmailError(err);
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    setEmailError(undefined);
    setInviteError(null);
    setInviting(true);
    try {
      await inviteMember(orgId, { email: normalizedEmail, role });
      setInviteOpen(false);
      setEmail("");
      toast.success(`Invitation sent to ${normalizedEmail}`);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Could not send invitation.";
      setInviteError(message);
      toast.error(message);
    } finally {
      setInviting(false);
    }
  }

  async function onRoleChange(m: Member, next: OrgRole) {
    setBusyId(m.id);
    setActionError(null);
    try {
      const updated = await updateMember(orgId, m.id, { role: next });
      setMembers((list) => list.map((x) => (x.id === m.id ? { ...x, ...updated, role: next } : x)));
      toast.success(`Updated role for ${m.email}`);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Could not update role.";
      setActionError(message);
      toast.error(message);
    } finally {
      setBusyId(null);
    }
  }

  async function onRemove() {
    if (!removing) return;
    setRemoveBusy(true);
    setRemoveError(null);
    try {
      await removeMember(orgId, removing.id);
      setMembers((list) => list.filter((x) => x.id !== removing.id));
      toast.success(`Removed ${removing.email}`);
      setRemoving(null);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Could not remove member.";
      setRemoveError(message);
      toast.error(message);
    } finally {
      setRemoveBusy(false);
    }
  }

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[38px]">
            Members &amp; Roles
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Manage who can access this organization.
          </p>
        </div>
        <Button
          onClick={() => {
            setInviteError(null);
            setInviteOpen(true);
          }}
        >
          <UserPlus className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
          <span>Invite member</span>
        </Button>
      </div>

      {actionError ? <Alert kind="error">{actionError}</Alert> : null}

      {loading ? (
        <div aria-busy="true" aria-label="Loading members" className="space-y-2.5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14 w-full rounded-[18px]" />
          ))}
        </div>
      ) : error ? (
        <div className="space-y-3">
          <Alert kind="error" title="Could not load members">
            {error}
          </Alert>
          <Button variant="outline" onClick={() => setAttempt((a) => a + 1)}>
            Retry
          </Button>
        </div>
      ) : members.length === 0 ? (
        <EmptyState
          icon={<Group className="h-6 w-6" strokeWidth={1.8} aria-hidden="true" />}
          title="No members yet"
          description="Invite teammates to collaborate."
        />
      ) : (
        <div className="overflow-x-auto rounded-[22px] bg-[var(--surface-subtle)] p-2">
          <div className="overflow-hidden rounded-[18px] bg-[var(--surface-elevated)]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-hairline)] text-[10px] font-semibold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Member
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Role
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {members.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-[var(--ink-primary)]">
                        {m.name || m.email}
                      </div>
                      {m.name ? (
                        <div className="text-xs text-[var(--ink-muted)]">{m.email}</div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5">
                      <RoleBadge role={m.role} />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <label className="sr-only" htmlFor={`role-${m.id}`}>
                          Change role for {m.email}
                        </label>
                        <select
                          id={`role-${m.id}`}
                          className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 text-xs font-medium text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-50"
                          value={m.role}
                          disabled={busyId === m.id || m.role === "OWNER"}
                          onChange={(e) => onRoleChange(m, e.target.value as OrgRole)}
                        >
                          {ROLES.map((r) => (
                            <option
                              key={r}
                              value={r}
                              disabled={r === "OWNER" && m.role !== "OWNER"}
                            >
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busyId === m.id || m.role === "OWNER"}
                          onClick={() => {
                            setRemoveError(null);
                            setRemoving(m);
                          }}
                        >
                          Remove
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {cursor ? (
            <div className="p-3 text-center">
              <Button variant="ghost" size="sm" loading={loadingMore} onClick={loadMore}>
                Load more
              </Button>
            </div>
          ) : null}
        </div>
      )}

      <Dialog
        open={inviteOpen}
        onClose={() => !inviting && setInviteOpen(false)}
        title="Invite member"
        description="They'll receive an email with an expiring invitation link."
        icon={<UserPlus className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />}
      >
        <form onSubmit={onInvite} noValidate className="space-y-4">
          {inviteError ? <Alert kind="error">{inviteError}</Alert> : null}
          <div>
            <Label htmlFor="invite-email">Email</Label>
            <Input
              id="invite-email"
              type="email"
              value={email}
              maxLength={INPUT_LIMITS.invitation.emailMax}
              disabled={inviting}
              invalid={!!emailError}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(undefined);
              }}
              onBlur={(e) => {
                const err = validateInviteEmail(e.target.value);
                setEmailError(err ?? undefined);
              }}
            />
            <FieldError>{emailError}</FieldError>
          </div>
          <div>
            <Label htmlFor="invite-role">Role</Label>
            <select
              id="invite-role"
              className={inputBaseClasses}
              value={role}
              disabled={inviting}
              onChange={(e) => setRole(e.target.value as OrgRole)}
            >
              {inviteRoles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" disabled={inviting} onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={inviting}>
              Send invitation
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={removing !== null}
        onClose={() => !removeBusy && setRemoving(null)}
        title="Remove member?"
        description={
          removing ? `${removing.email} will lose access to this organization.` : undefined
        }
      >
        {removeError ? (
          <Alert kind="error" className="mb-4">
            {removeError}
          </Alert>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" disabled={removeBusy} onClick={() => setRemoving(null)}>
            Cancel
          </Button>
          <Button variant="danger" loading={removeBusy} onClick={onRemove}>
            Remove member
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
