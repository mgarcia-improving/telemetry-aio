"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

type DashboardAutoRefreshProps = {
  enabled: boolean;
  intervalMs?: number;
};

export function DashboardAutoRefresh({ enabled, intervalMs = 5000 }: DashboardAutoRefreshProps) {
  const router = useRouter();

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const handle = window.setInterval(() => {
      router.refresh();
    }, intervalMs);

    return () => {
      window.clearInterval(handle);
    };
  }, [enabled, intervalMs, router]);

  return null;
}
