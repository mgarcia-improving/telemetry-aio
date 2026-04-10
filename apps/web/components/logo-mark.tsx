import { Waves } from "lucide-react";

import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <div className={cn("flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-600/20 text-teal-200 shadow-glow", className)}>
      <Waves className="h-5 w-5" />
    </div>
  );
}
