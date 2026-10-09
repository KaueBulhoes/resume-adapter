"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/home", label: "Painel" },
  { href: "/home/applications", label: "Candidaturas" },
  { href: "/home/experiencias", label: "Experiências" },
];

export function HomeNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Principal" className="flex items-center gap-1 overflow-x-auto">
      {LINKS.map((link) => {
        const isActive =
          link.href === "/home" ? pathname === "/home" : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              isActive
                ? "bg-secondary text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
