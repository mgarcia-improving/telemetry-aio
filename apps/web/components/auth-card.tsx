"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Mail } from "lucide-react";

import { useAuth } from "@/components/auth-provider";

export function AuthCard() {
  const [email, setEmail] = useState("");
  const { signIn } = useAuth();
  const router = useRouter();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    signIn(trimmed);
    router.push("/dashboard");
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card">
      <h2 className="text-center text-base font-semibold text-slate-900">Sign in</h2>
      <p className="mt-1 text-center text-sm text-slate-500">
        Enter your email to start tracking
      </p>

      <form className="mt-5 space-y-3" onSubmit={handleSubmit}>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            autoComplete="email"
            required
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500"
          />
        </div>
        <button
          type="submit"
          disabled={email.trim().length === 0}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-teal-600 disabled:opacity-50"
        >
          Continue
        </button>
      </form>
    </div>
  );
}
