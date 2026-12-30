"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { UserPlus, Users } from "lucide-react";
import { z } from "zod";
import {
  ApiError,
  inviteMember,
  listMembers,
  removeMember,
  updateMember,
  type Member,
  type OrgRole,
} from "@/lib/api-client";
import { Alert } from "@/components/ui/alert";
import { RoleBadge, ROLE_LABELS } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { FieldError, Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

const ROLES = Object.keys(ROLE_LABELS) as OrgRole[];
const inviteRoles = ROLES.filter((r) => r !== "OWNER");
const emailSchema = z.string().trim().email("Enter a valid email address");
const selectClass =
  "h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm focus-visible:outline-2 focus-visible:outline-indigo-600 disabled:opacity-50";

export default function MembersPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const [members, setMembers] = React.useState<Member[]>([]);
  const [cursor, setCursor] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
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
    const ctrl = new AbortController();
    setLoading(true);
    listMembers(orgId, {}, ctrl.signal)
      .then((p) => {
        setMembers(p.items);
        setCursor(p.nextCursor);
        setError(null);
      })
      .catch((e: unknown) => !ctrl.signal.aborted && setError((e as Error).message))
      .finally(() => !ctrl.signal.aborted && setLoading(false));
    return () => ctrl.abort();
  }, [orgId, attempt]);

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
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setEmailError(parsed.error.issues[0]?.message ?? "Invalid email");
      return;
    }
    setEmailError(undefined);
    setInviteError(null);
    setInviting(true);
    try {
      await inviteMember(orgId, { email: parsed.data, role });
      setInviteOpen(false);
      setEmail("");
      setNotice(`Invitation sent to ${parsed.data}.`);
    } catch (err) {
      setInviteError(err instanceof ApiError ? err.message : "Could not send invitation.");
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
      setNotice(`Updated role for ${m.email}.`);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Could not update role.");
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
      setNotice(`Removed ${removing.email}.`);
      setRemoving(null);
    } catch (err) {
      setRemoveError(err instanceof ApiError ? err.message : "Could not remove member.");
    } finally {
      setRemoveBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Members & Roles</h1>
          <p className="text-sm text-slate-600">Manage who can access this organization.</p>
        </div>
        <Button
          onClick={() => {
            setInviteError(null);
            setInviteOpen(true);
          }}
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" /> Invite member
        </Button>
      </div>

      {notice ? <Alert kind="success">{notice}</Alert> : null}
      {actionError ? <Alert kind="error">{actionError}</Alert> : null}

      {loading ? (
        <div aria-busy="true" aria-label="Loading members" className="space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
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
          icon={<Users className="h-10 w-10" aria-hidden="true" />}
          title="No members yet"
          description="Invite teammates to collaborate."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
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
            <tbody className="divide-y divide-slate-100">
              {members.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{m.name || m.email}</div>
                    {m.name ? <div className="text-slate-500">{m.email}</div> : null}
                  </td>
                  <td className="px-4 py-3">
                    <RoleBadge role={m.role} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <label className="sr-only" htmlFor={`role-${m.id}`}>
                        Change role for {m.email}
                      </label>
                      <select
                        id={`role-${m.id}`}
                        className={selectClass}
                        value={m.role}
                        disabled={busyId === m.id || m.role === "OWNER"}
                        onChange={(e) => onRoleChange(m, e.target.value as OrgRole)}
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r} disabled={r === "OWNER" && m.role !== "OWNER"}>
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
          {cursor ? (
            <div className="border-t border-slate-100 p-3 text-center">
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
        description="They’ll receive an email with an expiring invitation link."
      >
        <form onSubmit={onInvite} noValidate className="space-y-4">
          {inviteError ? <Alert kind="error">{inviteError}</Alert> : null}
          <div>
            <Label htmlFor="invite-email">Email</Label>
            <Input
              id="invite-email"
              type="email"
              value={email}
              disabled={inviting}
              invalid={!!emailError}
              onChange={(e) => setEmail(e.target.value)}
            />
            <FieldError>{emailError}</FieldError>
          </div>
          <div>
            <Label htmlFor="invite-role">Role</Label>
            <select
              id="invite-role"
              className={`${selectClass} w-full`}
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
