"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowLeft, ChevronDown, ExternalLink, LayoutList, Table2, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deleteApplication, deleteApplications, updateApplicationStatus } from "@/features/applications/actions";
import { isStale as isStalePure } from "@/lib/applications/status";
import { cn } from "@/lib/utils";

export type ApplicationStatus =
  | "sent"
  | "rejected"
  | "cancelled"
  | "in_stages"
  | "expired";

export type ApplicationItem = {
  id: string;
  roleName: string;
  company: string | null;
  recruiterName: string | null;
  recruiterEmail: string | null;
  briefDescription: string;
  notes: string | null;
  submissionDate: string;
  status: ApplicationStatus;
  jobUrl: string | null;
  resumeUrl: string | null;
};

type ViewMode = "accordion" | "table";

const STATUS_OPTIONS: { value: ApplicationStatus; label: string }[] = [
  { value: "sent", label: "Enviado" },
  { value: "in_stages", label: "Em etapas" },
  { value: "rejected", label: "Rejeitado" },
  { value: "cancelled", label: "Cancelado" },
  { value: "expired", label: "Expirado" },
];

const STATUS_STYLES: Record<ApplicationStatus, string> = {
  sent: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  in_stages: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  rejected: "bg-red-500/10 text-red-600 dark:text-red-400",
  cancelled: "bg-muted text-muted-foreground",
  expired: "bg-orange-500/10 text-orange-600 dark:text-orange-400",
};

function formatDate(submissionDate: string) {
  return new Date(`${submissionDate}T00:00:00`).toLocaleDateString("pt-BR");
}

function isStale(application: ApplicationItem) {
  // Automatic tag: no response/progress after 30 days while still just "sent".
  return isStalePure(application.status, application.submissionDate);
}

function StatusBadge({
  application,
  onChange,
  pending,
}: {
  application: ApplicationItem;
  onChange: (id: string, status: ApplicationStatus) => void;
  pending: boolean;
}) {
  return (
    <div className="relative inline-flex" onClick={(event) => event.stopPropagation()}>
      <select
        value={application.status}
        disabled={pending}
        onChange={(event) => onChange(application.id, event.target.value as ApplicationStatus)}
        aria-label="Status da candidatura"
        className={cn(
          "cursor-pointer appearance-none rounded-full px-3 py-1 pr-7 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
          STATUS_STYLES[application.status],
        )}
      >
        {STATUS_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 opacity-60" />
    </div>
  );
}

function StaleTag() {
  return (
    <span className="rounded-full bg-yellow-500/10 px-2.5 py-1 text-xs font-medium text-yellow-700 dark:text-yellow-400">
      +30 dias sem resposta
    </span>
  );
}

function JobLink({ url, className }: { url: string | null; className?: string }) {
  if (!url) {
    return <span className="text-sm text-muted-foreground">Sem link</span>;
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(event) => event.stopPropagation()}
      className={cn(
        "inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline",
        className,
      )}
    >
      <ExternalLink className="size-3.5" />
      Portal da vaga
    </a>
  );
}

function ResumeCell({ url }: { url: string | null }) {
  if (!url) {
    return <span className="text-sm text-muted-foreground">Currículo não disponível</span>;
  }
  return (
    <a
      href={url}
      download
      className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      onClick={(event) => event.stopPropagation()}
    >
      Baixar currículo enviado
    </a>
  );
}

function AccordionCard({
  application,
  onStatusChange,
  pending,
  selectionMode,
  selected,
  onToggleSelected,
}: {
  application: ApplicationItem;
  onStatusChange: (id: string, status: ApplicationStatus) => void;
  pending: boolean;
  selectionMode: boolean;
  selected: boolean;
  onToggleSelected: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const stale = isStale(application);

  return (
    <article
      className={cn(
        "flex items-stretch rounded-lg border bg-card shadow-sm transition-colors",
        selectionMode && selected && "border-primary ring-1 ring-primary",
      )}
    >
      {selectionMode && (
        <label
          className="flex cursor-pointer items-center px-4"
          onClick={(event) => event.stopPropagation()}
        >
          <input
            type="checkbox"
            checked={selected}
            onChange={() => onToggleSelected(application.id)}
            aria-label={`Selecionar candidatura ${application.roleName}`}
            className="size-4 cursor-pointer accent-primary"
          />
        </label>
      )}
      <div className="min-w-0 flex-1">
      <button
        type="button"
        onClick={() => (selectionMode ? onToggleSelected(application.id) : setOpen((value) => !value))}
        aria-expanded={selectionMode ? undefined : open}
        className="flex w-full items-center justify-between gap-4 p-5 text-left"
      >
        <div className="flex flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold">{application.roleName}</h2>
            {application.company && (
              <span className="text-lg font-medium text-muted-foreground">
                · {application.company}
              </span>
            )}
            <StatusBadge application={application} onChange={onStatusChange} pending={pending} />
            {stale && <StaleTag />}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span>Enviada em {formatDate(application.submissionDate)}</span>
            <JobLink url={application.jobUrl} />
            <span onClick={(event) => event.stopPropagation()}>
              <ResumeCell url={application.resumeUrl} />
            </span>
          </div>
        </div>
        {!selectionMode && (
          <ChevronDown
            className={cn(
              "size-5 shrink-0 text-muted-foreground transition-transform duration-200",
              open && "rotate-180",
            )}
          />
        )}
      </button>

      {/* grid-rows trick: animates height smoothly, no layout jump */}
      <div
        className={cn(
          "grid transition-all duration-200 ease-out",
          open && !selectionMode ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="overflow-hidden">
          <div className="border-t px-5 pb-5 pt-4">
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium uppercase text-muted-foreground">Empresa</dt>
                <dd className="mt-1">{application.company || "Não informada"}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase text-muted-foreground">Recrutador</dt>
                <dd className="mt-1">{application.recruiterName || "Não informado"}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase text-muted-foreground">Email ou LinkedIn</dt>
                <dd className="mt-1 break-all">{application.recruiterEmail || "Não informado"}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase text-muted-foreground">Link do portal</dt>
                <dd className="mt-1 break-all">
                  {application.jobUrl ? (
                    <a
                      href={application.jobUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary underline-offset-4 hover:underline"
                    >
                      {application.jobUrl}
                    </a>
                  ) : (
                    "Não informado"
                  )}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium uppercase text-muted-foreground">Resumo da vaga</dt>
                <dd className="mt-1 whitespace-pre-wrap">{application.briefDescription}</dd>
              </div>
              {application.notes && (
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium uppercase text-muted-foreground">Observações</dt>
                  <dd className="mt-1 whitespace-pre-wrap">{application.notes}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </div>
      </div>
    </article>
  );
}

function AccordionView({
  applications,
  onStatusChange,
  pending,
  selectionMode,
  selectedIds,
  onToggleSelected,
}: {
  applications: ApplicationItem[];
  onStatusChange: (id: string, status: ApplicationStatus) => void;
  pending: boolean;
  selectionMode: boolean;
  selectedIds: Set<string>;
  onToggleSelected: (id: string) => void;
}) {
  return (
    <div className="space-y-4">
      {applications.map((application) => (
        <AccordionCard
          key={application.id}
          application={application}
          onStatusChange={onStatusChange}
          pending={pending}
          selectionMode={selectionMode}
          selected={selectedIds.has(application.id)}
          onToggleSelected={onToggleSelected}
        />
      ))}
    </div>
  );
}

function TableView({
  applications,
  onStatusChange,
  onDelete,
  pending,
}: {
  applications: ApplicationItem[];
  onStatusChange: (id: string, status: ApplicationStatus) => void;
  onDelete: (application: ApplicationItem) => void;
  pending: boolean;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left">
          <tr>
            <th className="px-4 py-3 font-medium">Vaga</th>
            <th className="px-4 py-3 font-medium">Empresa</th>
            <th className="px-4 py-3 font-medium">Enviado para</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium">Data de envio</th>
            <th className="px-4 py-3 font-medium">Portal</th>
            <th className="px-4 py-3 font-medium">Currículo</th>
            <th className="px-4 py-3 font-medium sr-only">Ações</th>
          </tr>
        </thead>
        <tbody>
          {applications.map((application) => {
            const sentTo =
              application.recruiterName || application.recruiterEmail
                ? [application.recruiterName, application.recruiterEmail]
                    .filter(Boolean)
                    .join(" · ")
                : "Não informado";
            return (
              <tr key={application.id} className="border-t">
                <td className="px-4 py-3 font-medium">{application.roleName}</td>
                <td className="px-4 py-3 text-muted-foreground">
                  {application.company || "Não informada"}
                </td>
                <td className="px-4 py-3 break-all text-muted-foreground">{sentTo}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      application={application}
                      onChange={onStatusChange}
                      pending={pending}
                    />
                    {isStale(application) && <StaleTag />}
                  </div>
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {formatDate(application.submissionDate)}
                </td>
                <td className="px-4 py-3">
                  <JobLink url={application.jobUrl} />
                </td>
                <td className="px-4 py-3">
                  <ResumeCell url={application.resumeUrl} />
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => onDelete(application)}
                    disabled={pending}
                    title="Excluir candidatura"
                    aria-label="Excluir candidatura"
                    className="rounded-md p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function ApplicationsView({ applications }: { applications: ApplicationItem[] }) {
  const [mode, setMode] = useState<ViewMode>("accordion");
  const [items, setItems] = useState(applications);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<ApplicationItem | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmBulk, setConfirmBulk] = useState(false);

  function exitSelection() {
    setSelectionMode(false);
    setSelectedIds(new Set());
  }

  function toggleSelected(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function confirmBulkDelete() {
    setConfirmBulk(false);
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    setError(null);
    const previous = items;
    // Optimistic removal.
    setItems((current) => current.filter((item) => !selectedIds.has(item.id)));
    exitSelection();
    const formData = new FormData();
    formData.set("applicationIds", ids.join(","));
    startTransition(async () => {
      const result = await deleteApplications(formData);
      if (result?.error) {
        setError(result.error);
        setItems(previous);
      }
    });
  }

  function handleStatusChange(id: string, status: ApplicationStatus) {
    setError(null);
    const previous = items;
    // Optimistic update.
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, status } : item)),
    );
    const formData = new FormData();
    formData.set("applicationId", id);
    formData.set("status", status);
    startTransition(async () => {
      const result = await updateApplicationStatus(formData);
      if (result?.error) {
        setError(result.error);
        setItems(previous);
      }
    });
  }

  function confirmDelete() {
    const application = toDelete;
    setToDelete(null);
    if (!application) return;

    setError(null);
    const previous = items;
    // Optimistic removal.
    setItems((current) => current.filter((item) => item.id !== application.id));
    const formData = new FormData();
    formData.set("applicationId", application.id);
    startTransition(async () => {
      const result = await deleteApplication(formData);
      if (result?.error) {
        setError(result.error);
        setItems(previous);
      }
    });
  }

  return (
    <div className="w-full space-y-8">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
          <Link href="/home">
            <ArrowLeft />
            Voltar para a página principal
          </Link>
        </Button>
      </div>

      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Histórico</p>
          <h1 className="text-3xl font-semibold tracking-tight">Minhas candidaturas</h1>
          <p className="mt-2 text-muted-foreground">
            Acompanhe as vagas para as quais você enviou seu currículo.
          </p>
        </div>
        <Button asChild>
          <Link href="/home">Preparar nova candidatura</Link>
        </Button>
      </header>

      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      {items.length > 0 ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex w-fit items-center gap-1 rounded-md border bg-muted/30 p-1">
              <button
                type="button"
                onClick={() => setMode("accordion")}
                aria-pressed={mode === "accordion"}
                className={cn(
                  "inline-flex items-center gap-2 rounded px-3 py-1.5 text-sm font-medium transition-colors",
                  mode === "accordion"
                    ? "bg-background shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <LayoutList className="size-4" />
                Cards
              </button>
              <button
                type="button"
                onClick={() => setMode("table")}
                aria-pressed={mode === "table"}
                className={cn(
                  "inline-flex items-center gap-2 rounded px-3 py-1.5 text-sm font-medium transition-colors",
                  mode === "table"
                    ? "bg-background shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Table2 className="size-4" />
                Tabela
              </button>
            </div>

            {mode === "accordion" && (
              selectionMode ? (
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={exitSelection} disabled={pending}>
                    Cancelar
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setConfirmBulk(true)}
                    disabled={pending || selectedIds.size === 0}
                  >
                    <Trash2 className="size-4" />
                    Excluir selecionados ({selectedIds.size})
                  </Button>
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectionMode(true)}
                  disabled={pending}
                >
                  <Trash2 className="size-4" />
                  Excluir
                </Button>
              )
            )}
          </div>

          {mode === "accordion" ? (
            <AccordionView
              applications={items}
              onStatusChange={handleStatusChange}
              pending={pending}
              selectionMode={selectionMode}
              selectedIds={selectedIds}
              onToggleSelected={toggleSelected}
            />
          ) : (
            <TableView
              applications={items}
              onStatusChange={handleStatusChange}
              onDelete={setToDelete}
              pending={pending}
            />
          )}
        </div>
      ) : (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          Nenhuma candidatura salva ainda.
        </div>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Excluir candidatura"
        description={
          <p>
            Tem certeza de que deseja excluir a candidatura para{" "}
            <strong>{toDelete?.roleName}</strong>? O currículo gerado e as mensagens serão
            removidos. Esta ação não pode ser desfeita.
          </p>
        }
        confirmLabel="Excluir"
        cancelLabel="Cancelar"
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
      />

      <ConfirmDialog
        open={confirmBulk}
        title="Excluir candidaturas selecionadas"
        description={
          <p>
            Tem certeza de que deseja excluir{" "}
            <strong>
              {selectedIds.size} candidatura{selectedIds.size === 1 ? "" : "s"}
            </strong>
            ? Os currículos gerados e as mensagens serão removidos. Esta ação não pode ser
            desfeita.
          </p>
        }
        confirmLabel="Excluir"
        cancelLabel="Cancelar"
        onCancel={() => setConfirmBulk(false)}
        onConfirm={confirmBulkDelete}
      />
    </div>
  );
}
