import Link from "next/link";
import { ChevronLeft, LockKeyhole, MailCheck, Users } from "lucide-react";

import { AuthCard } from "@/components/auth-card";
import { LogoMark } from "@/components/logo-mark";

const highlights = [
  {
    title: "Magic-link access",
    description: "Use Supabase email auth for the MVP and keep signup friction low.",
    icon: MailCheck,
  },
  {
    title: "Org-aware telemetry",
    description: "Separate events by organization, project, and user while keeping dashboards fast.",
    icon: Users,
  },
  {
    title: "Private prompt storage",
    description: "Capture raw prompt and response payloads for debugging and auditability.",
    icon: LockKeyhole,
  },
] as const;

export default function AuthPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-6 py-10 lg:px-10">
      <div className="flex items-center justify-between gap-4">
        <Link href="/" className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/10">
          <ChevronLeft className="h-4 w-4" />
          Back home
        </Link>
        <div className="flex items-center gap-3">
          <LogoMark />
          <div>
            <p className="text-sm uppercase tracking-[0.28em] text-teal-200">telemetry-aio</p>
            <p className="text-sm text-slate-400">Secure org access for LLM telemetry</p>
          </div>
        </div>
      </div>

      <section className="grid flex-1 items-center gap-10 py-12 lg:grid-cols-[0.9fr,1.1fr] lg:py-20">
        <div className="grid gap-4">
          {highlights.map(({ title, description, icon: Icon }) => (
            <div key={title} className="rounded-[28px] border border-white/10 bg-slate-900/70 p-6 shadow-glow">
              <div className="flex items-start gap-4">
                <div className="rounded-2xl border border-teal-500/20 bg-teal-500/10 p-3 text-teal-200">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-medium text-white">{title}</h2>
                  <p className="mt-2 text-sm leading-7 text-slate-300">{description}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-center lg:justify-end">
          <AuthCard />
        </div>
      </section>
    </main>
  );
}
