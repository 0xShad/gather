"use client";

import * as React from "react";
import { Trash2, UserPlus } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import type { Member } from "@/lib/api-client";
import type { EventStaffMember } from "@/lib/attendance-client";

interface StaffAssignmentPanelProps {
  staff: EventStaffMember[];
  orgMembers: Member[];
  loading?: boolean;
  error?: string | null;
  onAssign: (userId: string) => Promise<void>;
  onRemove: (userId: string) => Promise<void>;
}

export function StaffAssignmentPanel({
  staff,
  orgMembers,
  loading = false,
  error = null,
  onAssign,
  onRemove,
}: StaffAssignmentPanelProps) {
  const [selectedUserId, setSelectedUserId] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [pendingRemove, setPendingRemove] = React.useState<EventStaffMember | null>(null);
  const [removing, setRemoving] = React.useState(false);

  const assignedUserIds = React.useMemo(() => new Set(staff.map((s) => s.userId)), [staff]);
  const availableMembers = React.useMemo(
    () => orgMembers.filter((m) => !assignedUserIds.has(m.userId)),
    [orgMembers, assignedUserIds]
  );

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUserId) return;
    setSubmitting(true);
    setActionError(null);
    try {
      await onAssign(selectedUserId);
      setSelectedUserId("");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to assign staff member.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmRemove() {
    if (!pendingRemove) return;
    setRemoving(true);
    setActionError(null);
    try {
      await onRemove(pendingRemove.userId);
      setPendingRemove(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to remove staff member.");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Check-In Staff</CardTitle>
        <CardDescription>
          Assign organization members who can scan tickets at the door for this event.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {actionError && <Alert kind="error">{actionError}</Alert>}

        <form onSubmit={handleAssign} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="staff-member-select">Add staff member</Label>
            <select
              id="staff-member-select"
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              disabled={submitting || availableMembers.length === 0}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
            >
              <option value="">
                {availableMembers.length === 0
                  ? "All organization members assigned"
                  : "Select a member..."}
              </option>
              {availableMembers.map((member) => (
                <option key={member.userId} value={member.userId}>
                  {member.name ? `${member.name} (${member.email})` : member.email} — {member.role}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" disabled={!selectedUserId || submitting} className="shrink-0">
            <UserPlus className="mr-1.5 h-4 w-4" />
            {submitting ? "Assigning..." : "Assign"}
          </Button>
        </form>

        {loading && staff.length === 0 ? (
          <div className="space-y-2" aria-busy="true">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : staff.length === 0 ? (
          <EmptyState
            title="No check-in staff assigned"
            description="Assign an organization member above to grant door scanner access."
          />
        ) : (
          <ul className="divide-y divide-border">
            {staff.map((member) => (
              <li
                key={member.userId}
                className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {member.user.name || member.user.email}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{member.user.email}</p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setPendingRemove(member)}
                  aria-label={`Remove ${member.user.name || member.user.email} from check-in staff`}
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}

        <Dialog
          open={pendingRemove !== null}
          onClose={() => {
            if (!removing) setPendingRemove(null);
          }}
          title="Remove check-in staff"
          description={
            pendingRemove
              ? `Remove ${pendingRemove.user.name || pendingRemove.user.email} from check-in staff for this event?`
              : undefined
          }
        >
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPendingRemove(null)}
              disabled={removing}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleConfirmRemove}
              disabled={removing}
            >
              {removing ? "Removing..." : "Remove"}
            </Button>
          </div>
        </Dialog>
      </CardContent>
    </Card>
  );
}
