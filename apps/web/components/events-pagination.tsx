"use client";

import { useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

type EventsPaginationProps = {
  eventCount: number;
  pageSize: number;
};

export function EventsPagination({ eventCount, pageSize }: EventsPaginationProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const page = Number(searchParams.get("page") ?? "0");

  const setPage = useCallback(
    (next: number) => {
      const params = new URLSearchParams(searchParams.toString());
      if (next <= 0) {
        params.delete("page");
      } else {
        params.set("page", String(next));
      }
      router.replace(`?${params.toString()}`, { scroll: false });
    },
    [router, searchParams],
  );

  const hasPrev = page > 0;
  const hasNext = eventCount >= pageSize;

  return (
    <div className="flex items-center justify-between rounded-[28px] border border-white/10 bg-slate-900/70 px-5 py-3 shadow-glow">
      <button
        onClick={() => setPage(page - 1)}
        disabled={!hasPrev}
        className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30"
      >
        <ChevronLeft className="h-4 w-4" />
        Previous
      </button>

      <span className="text-sm text-slate-400">Page {page + 1}</span>

      <button
        onClick={() => setPage(page + 1)}
        disabled={!hasNext}
        className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30"
      >
        Next
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
