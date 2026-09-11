import { Suspense } from "react";

import { AuthButton } from "@/components/auth-button";
import { Brand } from "@/components/brand";
import { EnvVarWarning } from "@/components/env-var-warning";
import { hasEnvVars } from "@/lib/utils";

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-5">
          <Brand href="/protected" />
          {!hasEnvVars ? (
            <EnvVarWarning />
          ) : (
            <Suspense>
              <AuthButton />
            </Suspense>
          )}
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-12 p-5 py-10">
        {children}
      </div>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-5xl flex-col items-start justify-between gap-4 px-5 py-10 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <Brand href="/protected" />
            <p className="text-sm text-muted-foreground">
              Adapte seu currículo para cada vaga, sem inventar nada.
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            Seus dados ficam privados, protegidos por autenticação. · Tema disponível no menu
            do usuário.
          </p>
        </div>
      </footer>
    </main>
  );
}
