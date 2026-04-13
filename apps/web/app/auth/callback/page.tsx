"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, AlertCircle } from "lucide-react";

import { hasSupabaseConfig } from "@/lib/env";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

export default function AuthCallbackPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedNext = searchParams.get("next");
  const next = requestedNext && requestedNext.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/dashboard";
  const errorDescription = searchParams.get("error_description");
  const [status, setStatus] = useState<"loading" | "error">("loading");
  const [message, setMessage] = useState("Completing sign in...");

  useEffect(() => {
    if (!hasSupabaseConfig) {
      setStatus("error");
      setMessage("Supabase is not configured.");
      return;
    }

    if (errorDescription) {
      setStatus("error");
      setMessage(errorDescription);
      return;
    }

    const client = getSupabaseBrowserClient();
    if (!client) {
      setStatus("error");
      setMessage("Supabase client could not be initialized.");
      return;
    }
    const supabase = client;

    let active = true;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session && active) {
        router.replace(next);
      }
    });

    async function completeSignIn() {
      for (let attempt = 0; attempt < 10; attempt += 1) {
        const { data, error } = await supabase.auth.getSession();
        if (error) {
          if (active) {
            setStatus("error");
            setMessage(error.message);
          }
          return;
        }
        if (data.session) {
          router.replace(next);
          return;
        }
        await new Promise((resolve) => window.setTimeout(resolve, 300));
      }
      if (active) {
        setStatus("error");
        setMessage("Could not confirm the session. Try sending a new magic link.");
      }
    }

    void completeSignIn();

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [errorDescription, next, router]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-8 text-center shadow-card">
        <div className="flex flex-col items-center gap-4">
          {status === "loading" ? (
            <Loader2 className="h-8 w-8 animate-spin text-teal-500" />
          ) : (
            <AlertCircle className="h-8 w-8 text-amber-500" />
          )}

          <h1 className="text-lg font-semibold text-slate-900">
            {status === "loading" ? "Completing sign in" : "Sign-in issue"}
          </h1>
          <p className="text-sm text-slate-500">{message}</p>

          {status === "error" && (
            <div className="mt-2 flex items-center gap-3">
              <Link
                href="/"
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Try again
              </Link>
              <Link
                href="/dashboard"
                className="rounded-lg bg-teal-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-teal-600"
              >
                Demo dashboard
              </Link>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
