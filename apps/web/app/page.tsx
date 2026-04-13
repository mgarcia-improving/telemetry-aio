import { Waves } from "lucide-react";

import { AuthCard } from "@/components/auth-card";

export default function SignInPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="mb-8 flex flex-col items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50">
            <Waves className="h-6 w-6 text-teal-600" />
          </div>
          <div className="text-center">
            <h1 className="text-xl font-semibold text-slate-900">telemetry-aio</h1>
            <p className="mt-1 text-sm text-slate-500">Multi-provider LLM usage intelligence</p>
          </div>
        </div>

        {/* Auth card */}
        <AuthCard />

        <p className="mt-6 text-center text-xs text-slate-400">
          No account needed — just enter your email to get started.
        </p>
      </div>
    </main>
  );
}
