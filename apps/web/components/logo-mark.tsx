import { Waves } from "lucide-react";

import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <div className={cn("flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-600", className)}>
      <Waves className="h-5 w-5" />
    </div>
  );
}
