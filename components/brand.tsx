import Link from "next/link";
import { FileText } from "lucide-react";

import { cn } from "@/lib/utils";

export function Brand({
  href = "/",
  className,
  iconOnly = false,
}: {
  href?: string;
  className?: string;
  iconOnly?: boolean;
}) {
  const content = (
    <span className={cn("inline-flex items-center gap-2 font-semibold", className)}>
      <span className="inline-flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <FileText className="size-4" />
      </span>
      {!iconOnly && (
        <span className="text-lg tracking-tight">
          Resume<span className="text-primary">Adapter</span>
        </span>
      )}
    </span>
  );

  if (!href) return content;

  return (
    <Link href={href} aria-label="Resume Adapter — início">
      {content}
    </Link>
  );
}
