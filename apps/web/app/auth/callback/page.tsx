"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LoaderCircle, TriangleAlert } from "lucide-react";

import { LogoMark } from "@/components/logo-mark";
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
      setMessage("Supabase is not configured for this deployment yet.");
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
        setMessage("We could not confirm the session from the magic link. Try sending a new link from the auth page.");
      }
    }

    void completeSignIn();

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [errorDescription, next, router]);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col items-center justify-center px-6 py-10 text-center">
      <div className="mb-8 flex items-center gap-3">
        <LogoMark />
        <div>
          <p className="text-sm uppercase tracking-[0.28em] text-teal-200">telemetry-aio</p>
          <p className="text-sm text-slate-400">Finishing your secure sign in</p>
        </div>
      </div>

      <div className="w-full max-w-xl rounded-[32px] border border-white/10 bg-slate-900/80 p-8 shadow-glow backdrop-blur">
        <div className="flex flex-col items-center gap-4">
          {status === "loading" ? (
            <LoaderCircle className="h-10 w-10 animate-spin text-teal-300" />
          ) : (
            <TriangleAlert className="h-10 w-10 text-amber-300" />
          )}

          <h1 className="text-2xl font-semibold text-white">
            {status === "loading" ? "Completing sign in" : "Sign-in issue"}
          </h1>
          <p className="max-w-md text-sm leading-7 text-slate-300">{message}</p>

          {status === "error" ? (
            <div className="mt-2 flex items-center gap-3">
              <Link
                href="/auth"
                className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/10"
              >
                Return to auth
              </Link>
              <Link
                href="/dashboard"
                className="rounded-2xl bg-teal-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-teal-400"
              >
                Open dashboard
              </Link>
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
