import { CheckCircle2 } from "lucide-react";

import { Brand } from "@/components/brand";
import { LoginForm } from "@/components/login-form";

const HIGHLIGHTS = [
  "Um ou mais currículos-base, adaptados para cada vaga.",
  "Sugestões factuais da IA — você aprova antes de exportar.",
  "Histórico de candidaturas com status e lembretes.",
];

export default function Page() {
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      {/* Marketing / about panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-primary p-10 text-primary-foreground lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, white 0, transparent 45%), radial-gradient(circle at 80% 60%, white 0, transparent 40%)",
          }}
        />
        <div className="relative">
          <Brand href="" className="text-primary-foreground [&_span]:text-primary-foreground" />
        </div>

        <div className="relative space-y-6">
          <h1 className="text-3xl font-semibold tracking-tight">
            Adapte seu currículo para cada vaga, sem inventar nada.
          </h1>
          <ul className="space-y-3">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-primary-foreground/90">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-primary-foreground/70">
          Seus dados ficam privados, protegidos por autenticação.
        </p>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center p-6 md:p-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Brand href="" />
          </div>
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
