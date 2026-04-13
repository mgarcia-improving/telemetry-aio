import Link from "next/link";
import { ArrowRight, BarChart3, ShieldCheck, Waves } from "lucide-react";

import { LogoMark } from "@/components/logo-mark";

const features = [
  {
    title: "Cross-provider telemetry",
    description:
      "Track Claude Code, Windsurf, Codex, Gemini, and provider APIs with a normalized event model.",
    icon: BarChart3,
  },
  {
    title: "Multi-user visibility",
    description:
      "Group usage by organization, project, user, session, and model with spend awareness baked in.",
    icon: ShieldCheck,
  },
  {
    title: "Prompt/response capture",
    description:
      "Persist raw request and response payloads for debugging, analytics, and replay workflows.",
    icon: Waves,
  },
] as const;

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-6 py-10 lg:px-10">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <LogoMark />
          <div>
            <p className="text-sm uppercase tracking-[0.28em] text-teal-200">
              telemetry-aio
            </p>
            <p className="text-sm text-slate-400">
              Multi-provider LLM usage intelligence
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/auth"
            className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/10"
          >
            Sign in
          </Link>
          <Link
            href="/dashboard"
            className="rounded-2xl bg-teal-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-teal-400"
          >
            View dashboard
          </Link>
        </div>
      </header>

      <section className="grid flex-1 items-center gap-12 py-16 lg:grid-cols-[1.1fr,0.9fr] lg:py-24">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-500/20 bg-teal-500/10 px-4 py-2 text-sm text-teal-100">
            Claude Code MVP ready
          </div>
          <h1 className="mt-6 max-w-4xl text-5xl font-semibold tracking-tight text-white lg:text-7xl">
            Observe LLM usage across every team, provider, and coding agent.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">
            telemetry-aio gives you a single control plane for tokens, cost,
            latency, errors, prompts, responses, and session-level activity from
            CLI agents and provider APIs.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-2xl bg-teal-500 px-5 py-3 text-sm font-medium text-white transition hover:bg-teal-400"
            >
              Open telemetry dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/auth"
              className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-medium text-white transition hover:bg-white/10"
            >
              Enable magic-link access
            </Link>
          </div>
        </div>

        <div className="grid gap-4 rounded-[36px] border border-white/10 bg-slate-900/70 p-6 shadow-glow backdrop-blur">
          {features.map(({ title, description, icon: Icon }) => (
            <div
              key={title}
              className="rounded-3xl border border-white/10 bg-slate-950/60 p-5"
            >
              <div className="flex items-start gap-4">
                <div className="rounded-2xl border border-teal-500/20 bg-teal-500/10 p-3 text-teal-200">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-medium text-white">{title}</h2>
                  <p className="mt-2 text-sm leading-7 text-slate-300">
                    {description}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
