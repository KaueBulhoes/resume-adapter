"use client";

import { useState, useTransition } from "react";
import { Star, Trash2 } from "lucide-react";

import { BaseResumeUpload } from "@/components/base-resume-upload";
import { JobAnalysisForm } from "@/components/job-analysis-form";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deleteBaseResume, setDefaultBaseResume } from "@/features/base-resume/actions";
import { cn } from "@/lib/utils";

export type BaseResumeOption = {
  id: string;
  label: string;
  originalFilename: string;
  format: "pdf" | "docx";
  isDefault: boolean;
  updatedAt: string;
};

export function ResumeWorkspace({ resumes }: { resumes: BaseResumeOption[] }) {
  const defaultId = resumes.find((resume) => resume.isDefault)?.id ?? resumes[0]?.id;
  const [selectedId, setSelectedId] = useState<string | undefined>(defaultId);
  const [pending, startTransition] = useTransition();
  const [actionError, setActionError] = useState<string | null>(null);
  const [resumeToDelete, setResumeToDelete] = useState<BaseResumeOption | null>(null);

  const hasResumes = resumes.length > 0;
  const selected = resumes.find((resume) => resume.id === selectedId) ?? resumes[0];

  function handleSetDefault(id: string) {
    setActionError(null);
    const formData = new FormData();
    formData.set("resumeId", id);
    startTransition(async () => {
      const result = await setDefaultBaseResume(formData);
      if (result?.error) setActionError(result.error);
    });
  }

  function confirmDelete() {
    const resume = resumeToDelete;
    setResumeToDelete(null);
    if (!resume) return;

    setActionError(null);
    const formData = new FormData();
    formData.set("resumeId", resume.id);
    startTransition(async () => {
      const result = await deleteBaseResume(formData);
      if (result?.error) {
        setActionError(result.error);
        return;
      }
      if (selectedId === resume.id) {
        setSelectedId(resumes.find((item) => item.id !== resume.id)?.id);
      }
    });
  }

  return (
    <div className="flex w-full flex-1 flex-col gap-10">
      <section className="rounded-lg border bg-card p-6 shadow-sm">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold">Currículos-base</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Escolha qual currículo será usado como fonte para a próxima adaptação.
            </p>
          </div>
          {hasResumes && (
            <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium">
              {resumes.length} salvo{resumes.length > 1 ? "s" : ""}
            </span>
          )}
        </div>

        {hasResumes ? (
          <fieldset className="mb-6 space-y-3">
            <legend className="sr-only">Selecionar currículo-base</legend>
            {resumes.map((resume) => (
              <label
                key={resume.id}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-4 rounded-md border bg-background p-4 text-sm transition-colors",
                  selectedId === resume.id ? "border-primary ring-1 ring-primary" : "hover:bg-accent/40",
                )}
              >
                <span className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="baseResume"
                    value={resume.id}
                    checked={selectedId === resume.id}
                    onChange={() => setSelectedId(resume.id)}
                    className="size-4 accent-primary"
                  />
                  <span>
                    <span className="flex items-center gap-2 font-medium">
                      {resume.label}
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium uppercase">
                        {resume.format}
                      </span>
                      {resume.isDefault && (
                        <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium">
                          Padrão
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {resume.originalFilename} · Atualizado em{" "}
                      {new Date(resume.updatedAt).toLocaleDateString("pt-BR")}
                    </span>
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  {!resume.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(resume.id)}
                      disabled={pending}
                      title="Definir como padrão"
                      className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50"
                    >
                      <Star className="size-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setResumeToDelete(resume)}
                    disabled={pending}
                    title="Remover currículo"
                    className="rounded-md p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </span>
              </label>
            ))}
          </fieldset>
        ) : (
          <div className="mb-6 rounded-md border border-dashed p-5 text-sm text-muted-foreground">
            Nenhum currículo-base foi salvo ainda.
          </div>
        )}

        {actionError && (
          <p className="mb-4 text-sm text-destructive" role="alert">
            {actionError}
          </p>
        )}

        <BaseResumeUpload hasResume={hasResumes} />
      </section>

      <section className="rounded-lg border bg-card p-6 shadow-sm">
        <div className="mb-6">
          <h2 className="text-xl font-semibold">Preparar uma candidatura</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {selected
              ? `Adaptando a partir de "${selected.label}". Cole a vaga para começar.`
              : "Salve um currículo-base para começar."}
          </p>
        </div>
        <JobAnalysisForm baseResumeId={selectedId} selectedFormat={selected?.format} />
      </section>

      <ConfirmDialog
        open={resumeToDelete !== null}
        title="Remover currículo-base"
        description={
          <p>
            Tem certeza de que deseja remover{" "}
            <strong>{resumeToDelete?.label}</strong>? O arquivo será apagado e esta ação não
            pode ser desfeita.
          </p>
        }
        confirmLabel="Remover"
        cancelLabel="Cancelar"
        onCancel={() => setResumeToDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
