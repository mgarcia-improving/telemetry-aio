"use client";

import type { FormEvent } from "react";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Mail, ShieldCheck } from "lucide-react";

import { hasSupabaseConfig } from "@/lib/env";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

export function AuthCard() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");

  const disabled = useMemo(() => status === "loading" || email.trim().length === 0, [email, status]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const client = getSupabaseBrowserClient();

    if (!client) {
      setStatus("error");
      setMessage("Supabase is not configured yet. Add your project URL and anon key to enable magic-link auth.");
      return;
    }

    setStatus("loading");
    setMessage("");

    const { error } = await client.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
      },
    });

    if (error) {
      setStatus("error");
      setMessage(error.message);
      return;
    }

    setStatus("sent");
    setMessage(`Magic link sent to ${email}. Open the email on this device to complete sign in.`);
  }

  return (
    <div className="w-full max-w-md rounded-[32px] border border-white/10 bg-slate-900/80 p-8 shadow-glow backdrop-blur">
      <div className="flex items-center gap-3">
        <div className="rounded-2xl border border-teal-500/30 bg-teal-500/10 p-3 text-teal-200">
          <Mail className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Magic-link sign in</h1>
          <p className="mt-1 text-sm text-slate-300">Secure multi-user access for telemetry dashboards and org settings.</p>
        </div>
      </div>

      <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
        <label className="block space-y-2">
          <span className="text-sm font-medium text-slate-200">Work email</span>
          <input
            className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition focus:border-teal-400 focus:ring-2 focus:ring-teal-500/30"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@company.com"
            autoComplete="email"
            required
          />
        </label>

        <button
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-teal-500 px-4 py-3 text-sm font-medium text-white transition hover:bg-teal-400 disabled:cursor-not-allowed disabled:bg-teal-500/50"
          type="submit"
          disabled={disabled}
        >
          <ShieldCheck className="h-4 w-4" />
          {status === "loading" ? "Sending link..." : "Send magic link"}
        </button>
      </form>

      {message ? (
        <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-200">
          {message}
        </div>
      ) : null}

      {!hasSupabaseConfig ? (
        <div className="mt-4 rounded-2xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
          Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to enable authentication.
        </div>
      ) : null}

      <div className="mt-6 flex items-center justify-between text-sm text-slate-400">
        <span>Want to preview the UI first?</span>
        <Link href="/dashboard" className="font-medium text-teal-300 hover:text-teal-200">
          Open demo dashboard
        </Link>
      </div>
    </div>
  );
}
