"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Building2, Check, Pencil, Plus, Sparkles, Trash2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import {
  addExperience,
  addNote,
  deleteExperience,
  deleteNote,
  syncExperiencesFromResumes,
  updateExperience,
  updateNote,
} from "@/features/experiences/actions";
import { NOTE_MAX_LENGTH } from "@/lib/experiences/normalize";

export type ExperienceNoteItem = { id: string; content: string };

export type ExperienceItem = {
  id: string;
  company: string;
  role: string | null;
  period: string | null;
  notes: ExperienceNoteItem[];
};

const TEXTAREA_CLASS =
  "w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-sm outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring";

type ActionResult = { error?: string };

function toFormData(values: Record<string, string>) {
  const formData = new FormData();
  for (const [key, value] of Object.entries(values)) formData.set(key, value);
  return formData;
}

export function ExperiencesView({
  experiences,
  hasResume,
}: {
  experiences: ExperienceItem[];
  hasResume: boolean;
}) {
  const [isSyncing, startSync] = useTransition();
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [showAddCompany, setShowAddCompany] = useState(false);

  function handleSync() {
    setSyncMessage(null);
    setSyncError(null);
    startSync(async () => {
      const result = await syncExperiencesFromResumes();
      if ("error" in result) {
        setSyncError(result.error);
      } else {
        setSyncMessage(
          result.added === 0
            ? "Nenhuma empresa nova encontrada nos seus currículos."
            : result.added === 1
              ? "1 empresa nova adicionada."
              : `${result.added} empresas novas adicionadas.`,
        );
      }
    });
  }

  return (
    <div className="flex w-full flex-1 flex-col gap-8">
      <header className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight">Suas experiências</h1>
        <p className="max-w-2xl text-muted-foreground">
          Conte o que você fez em cada empresa e não coube no currículo: métricas, sistemas
          construídos, tempos reduzidos, pesquisas, resultados. A IA usa esses tópicos como fatos
          confirmados por você para enriquecer os bullets ao adaptar o currículo para cada vaga.
        </p>
        {hasResume && (
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" onClick={handleSync} disabled={isSyncing}>
              <Sparkles />
              {isSyncing ? "Buscando empresas..." : "Buscar empresas nos meus currículos"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowAddCompany((value) => !value)}
            >
              <Plus />
              Adicionar empresa manualmente
            </Button>
          </div>
        )}
        {syncMessage && <p className="text-sm text-muted-foreground">{syncMessage}</p>}
        {syncError && <p className="text-sm text-red-500">{syncError}</p>}
      </header>

      {showAddCompany && <AddCompanyForm onDone={() => setShowAddCompany(false)} />}

      {!hasResume ? (
        <p className="rounded-md border border-dashed p-5 text-sm text-muted-foreground">
          Salve um currículo-base no{" "}
          <Link href="/home" className="font-medium underline underline-offset-4">
            painel
          </Link>{" "}
          para que as empresas onde você trabalhou apareçam aqui.
        </p>
      ) : experiences.length === 0 ? (
        <p className="rounded-md border border-dashed p-5 text-sm text-muted-foreground">
          Nenhuma empresa ainda. Clique em &quot;Buscar empresas nos meus currículos&quot; para a IA
          encontrar suas experiências, ou adicione uma manualmente.
        </p>
      ) : (
        <div className="flex flex-col gap-6">
          {experiences.map((experience) => (
            <ExperienceCard key={experience.id} experience={experience} />
          ))}
        </div>
      )}
    </div>
  );
}

function AddCompanyForm({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <form
      className="grid gap-3 rounded-lg border bg-card p-6 shadow-sm sm:grid-cols-3"
      action={(formData) =>
        startTransition(async () => {
          setError(null);
          const result = await addExperience(formData);
          if (result.error) setError(result.error);
          else onDone();
        })
      }
    >
      <Input name="company" placeholder="Empresa" required aria-label="Empresa" />
      <Input name="role" placeholder="Cargo (opcional)" aria-label="Cargo" />
      <Input name="period" placeholder="Período (opcional)" aria-label="Período" />
      <div className="flex items-center gap-2 sm:col-span-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Adicionando..." : "Adicionar empresa"}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        {error && <p className="text-sm text-red-500">{error}</p>}
      </div>
    </form>
  );
}

function ExperienceCard({ experience }: { experience: ExperienceItem }) {
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function run(action: () => Promise<ActionResult>, onSuccess?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.error) setError(result.error);
      else onSuccess?.();
    });
  }

  const details = [experience.role, experience.period].filter(Boolean).join(" · ");

  return (
    <section className="rounded-lg border bg-card p-6 shadow-sm">
      {isEditing ? (
        <form
          className="grid gap-3 sm:grid-cols-3"
          action={(formData) =>
            run(
              () => updateExperience(formData),
              () => setIsEditing(false),
            )
          }
        >
          <input type="hidden" name="experienceId" value={experience.id} />
          <Input name="company" defaultValue={experience.company} required aria-label="Empresa" />
          <Input
            name="role"
            defaultValue={experience.role ?? ""}
            placeholder="Cargo"
            aria-label="Cargo"
          />
          <Input
            name="period"
            defaultValue={experience.period ?? ""}
            placeholder="Período"
            aria-label="Período"
          />
          <div className="flex gap-2 sm:col-span-3">
            <Button type="submit" size="sm" disabled={isPending}>
              Salvar
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setIsEditing(false)}>
              Cancelar
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <Building2 className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" />
            <div>
              <h2 className="text-xl font-semibold">{experience.company}</h2>
              {details && <p className="text-sm text-muted-foreground">{details}</p>}
            </div>
          </div>
          <div className="flex shrink-0 gap-1">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="Editar empresa"
              onClick={() => setIsEditing(true)}
            >
              <Pencil />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="Remover empresa"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 />
            </Button>
          </div>
        </div>
      )}

      <ul className="mt-5 flex flex-col gap-2">
        {experience.notes.map((note) => (
          <NoteRow key={note.id} note={note} />
        ))}
        {experience.notes.length === 0 && (
          <li className="text-sm text-muted-foreground">
            Nenhum tópico ainda. Adicione o primeiro abaixo.
          </li>
        )}
      </ul>

      <AddNoteForm experienceId={experience.id} />

      {error && <p className="mt-2 text-sm text-red-500">{error}</p>}

      <ConfirmDialog
        open={confirmDelete}
        title="Remover empresa?"
        description={
          experience.notes.length > 0
            ? `Os ${experience.notes.length} tópicos de ${experience.company} também serão removidos.`
            : `${experience.company} será removida da sua lista.`
        }
        confirmLabel="Remover"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          run(() => deleteExperience(toFormData({ experienceId: experience.id })));
        }}
      />
    </section>
  );
}

function AddNoteForm({ experienceId }: { experienceId: string }) {
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit() {
    if (!content.trim() || isPending) return;
    setError(null);
    startTransition(async () => {
      const result = await addNote(toFormData({ experienceId, content }));
      if (result.error) setError(result.error);
      else setContent("");
    });
  }

  return (
    <div className="mt-4 space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <textarea
          rows={2}
          value={content}
          maxLength={NOTE_MAX_LENGTH}
          onChange={(event) => setContent(event.target.value)}
          onKeyDown={(event) => {
            // Enter adds the topic; Shift+Enter breaks the line.
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              submit();
            }
          }}
          placeholder="Ex.: Reduzi o tempo de deploy de 40 para 8 minutos migrando o CI para GitHub Actions"
          aria-label="Novo tópico"
          className={TEXTAREA_CLASS}
        />
        <Button
          type="button"
          onClick={submit}
          disabled={isPending || !content.trim()}
          className="shrink-0"
        >
          <Plus />
          {isPending ? "Adicionando..." : "Adicionar tópico"}
        </Button>
      </div>
      {error && <p className="text-sm text-red-500">{error}</p>}
    </div>
  );
}

function NoteRow({ note }: { note: ExperienceNoteItem }) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(note.content);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function save() {
    if (!draft.trim()) return;
    setError(null);
    startTransition(async () => {
      const result = await updateNote(toFormData({ noteId: note.id, content: draft }));
      if (result.error) setError(result.error);
      else setIsEditing(false);
    });
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteNote(toFormData({ noteId: note.id }));
      if (result.error) setError(result.error);
    });
  }

  return (
    <li className="group rounded-md border bg-background px-3 py-2">
      {isEditing ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <textarea
            rows={2}
            value={draft}
            maxLength={NOTE_MAX_LENGTH}
            autoFocus
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                save();
              }
              if (event.key === "Escape") {
                setDraft(note.content);
                setIsEditing(false);
              }
            }}
            aria-label="Editar tópico"
            className={TEXTAREA_CLASS}
          />
          <div className="flex shrink-0 gap-1">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="Salvar tópico"
              onClick={save}
              disabled={isPending || !draft.trim()}
            >
              <Check />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="Cancelar edição"
              onClick={() => {
                setDraft(note.content);
                setIsEditing(false);
              }}
            >
              <X />
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-3">
          <p className="whitespace-pre-wrap text-sm">
            <span className="mr-2 text-muted-foreground">•</span>
            {note.content}
          </p>
          <div className="flex shrink-0 gap-1 opacity-60 transition-opacity group-hover:opacity-100">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              aria-label="Editar tópico"
              onClick={() => setIsEditing(true)}
              disabled={isPending}
            >
              <Pencil />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              aria-label="Remover tópico"
              onClick={remove}
              disabled={isPending}
            >
              <Trash2 />
            </Button>
          </div>
        </div>
      )}
      {error && <p className="mt-1 text-sm text-red-500">{error}</p>}
    </li>
  );
}
