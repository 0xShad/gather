import Link from "next/link";
import { QrCode, ShieldCheck, Users } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";

const features = [
  {
    icon: Users,
    title: "Multi-organization teams",
    text: "Invite organizers and check-in staff with scoped roles.",
  },
  {
    icon: QrCode,
    title: "Secure QR ticketing",
    text: "Opaque, encrypted tokens and atomic, duplicate-proof check-in.",
  },
  {
    icon: ShieldCheck,
    title: "Built for scale",
    text: "Capacity and attendance enforced by the database, not the browser.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 to-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <span className="text-xl font-bold text-indigo-700">Gather</span>
        <nav aria-label="Main" className="flex items-center gap-2">
          <Link href="/events" className={buttonClasses("ghost")}>
            Browse events
          </Link>
          <Link href="/login" className={buttonClasses("ghost")}>
            Sign in
          </Link>
          <Link href="/signup" className={buttonClasses("primary")}>
            Get started
          </Link>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-6 pb-24 pt-16">
        <section className="mx-auto max-w-3xl text-center">
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Run events. Issue tickets. Check people in.
          </h1>
          <p className="mt-5 text-lg text-slate-600">
            Gather is event management with secure QR ticketing and live attendance, built for teams
            that run more than one event.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/signup" className={buttonClasses("primary", "lg")}>
              Get started free
            </Link>
            <Link href="/events" className={buttonClasses("outline", "lg")}>
              Browse events
            </Link>
            <Link href="/orgs" className={buttonClasses("ghost", "lg")}>
              Go to dashboard
            </Link>
          </div>
        </section>
        <section className="mt-20 grid gap-6 sm:grid-cols-3" aria-label="Features">
          {features.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <Icon className="h-6 w-6 text-emerald-600" aria-hidden="true" />
              <h2 className="mt-3 font-semibold text-slate-900">{title}</h2>
              <p className="mt-1 text-sm text-slate-600">{text}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
