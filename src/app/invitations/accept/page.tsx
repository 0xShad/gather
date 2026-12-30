import { Suspense } from "react";
import type { Metadata } from "next";
import { AcceptInvitation } from "@/components/orgs/accept-invitation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Accept Invitation",
  robots: { index: false, follow: false },
};

function InvitationFallback() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Organization invitation</CardTitle>
          <CardDescription>Joining your new team on Gather.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2" aria-busy="true">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
        </CardContent>
      </Card>
    </main>
  );
}

export default function AcceptInvitationPage() {
  return (
    <Suspense fallback={<InvitationFallback />}>
      <AcceptInvitation />
    </Suspense>
  );
}
