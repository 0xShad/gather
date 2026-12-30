import { Suspense } from "react";
import { AcceptInvitation } from "@/components/orgs/accept-invitation";

export default function AcceptInvitationPage() {
  return (
    <Suspense fallback={null}>
      <AcceptInvitation />
    </Suspense>
  );
}
