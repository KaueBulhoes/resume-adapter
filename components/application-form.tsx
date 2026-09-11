"use client";

import { useRef, useState } from "react";

import { createApplication } from "@/features/applications/actions";
import { Button } from "@/components/ui/button";

export function ApplicationForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(formData: FormData) {
    setIsSaving(true);
    setMessage(null);

    const result = await createApplication(formData);
    setMessage(result.error ?? "Candidatura registrada com sucesso.");
    setIsSaving(false);

    if (result.success) {
      formRef.current?.reset();
    }
  }

  return (
    <form ref={formRef} action={handleSubmit} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="grid gap-2 text-sm font-medium">
          Nome da vaga
          <input
            name="roleName"
            required
            placeholder="Desenvolvedor Full Stack"
            className="h-10 rounded-md border border-input bg-background px-3 font-normal outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Empresa
          <input
            name="company"
            required
            placeholder="Nome da empresa"
            className="h-10 rounded-md border border-input bg-background px-3 font-normal outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Nome do recrutador
          <input
            name="recruiterName"
            placeholder="Opcional"
            className="h-10 rounded-md border border-input bg-background px-3 font-normal outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Email do recrutador
          <input
            name="recruiterEmail"
            type="email"
            placeholder="Opcional"
            className="h-10 rounded-md border border-input bg-background px-3 font-normal outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label className="grid gap-2 text-sm font-medium sm:col-span-2">
          Data de envio
          <input
            name="submissionDate"
            type="date"
            required
            defaultValue={new Date().toISOString().slice(0, 10)}
            className="h-10 rounded-md border border-input bg-background px-3 font-normal outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label className="grid gap-2 text-sm font-medium sm:col-span-2">
          Breve descrição da vaga
          <textarea
            name="briefDescription"
            required
            rows={4}
            placeholder="Resumo dos requisitos e do contexto da vaga"
            className="rounded-md border border-input bg-background px-3 py-2 font-normal outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
      </div>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Salvando..." : "Registrar candidatura"}
        </Button>
        {message && (
          <p className="text-sm text-muted-foreground" role="status">
            {message}
          </p>
        )}
      </div>
    </form>
  );
}
