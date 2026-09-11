import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";

function parseEmailMessage(value: string | null) {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value) as { subject?: string; body?: string };
  } catch {
    return { body: value };
  }
}

export default function ApplicationsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-64 items-center justify-center text-sm text-muted-foreground">
          Carregando histórico...
        </div>
      }
    >
      <ApplicationsData />
    </Suspense>
  );
}

async function ApplicationsData() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const { data: applications, error } = await supabase
    .from("applications")
    .select("id, role_name, company, recruiter_name, recruiter_email, brief_description, submission_date, notes, created_at")
    .eq("user_id", user.id)
    .order("submission_date", { ascending: false });

  if (error) {
    return <p>Não foi possível carregar suas candidaturas.</p>;
  }

  const applicationIds = applications?.map((application) => application.id) ?? [];
  const { data: adaptations } = applicationIds.length
    ? await supabase
        .from("adaptations")
        .select("id, application_id, status, proposed_resume, linkedin_message, email_message, approved_at")
        .in("application_id", applicationIds)
        .order("created_at", { ascending: false })
    : { data: [] };

  const adaptationByApplication = new Map(
    (adaptations ?? []).map((adaptation) => [adaptation.application_id, adaptation]),
  );

  return (
    <div className="w-full space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Histórico</p>
          <h1 className="text-3xl font-semibold tracking-tight">Minhas candidaturas</h1>
          <p className="mt-2 text-muted-foreground">
            Consulte os dados salvos e as mensagens revisadas de cada candidatura.
          </p>
        </div>
        <Button asChild>
          <Link href="/protected">Preparar nova candidatura</Link>
        </Button>
      </header>

      {applications && applications.length > 0 ? (
        <div className="space-y-5">
          {applications.map((application) => {
            const adaptation = adaptationByApplication.get(application.id);
            const email = parseEmailMessage(adaptation?.email_message ?? null);
            const changes = Array.isArray(adaptation?.proposed_resume)
              ? adaptation.proposed_resume as Array<{ currentText?: string; approvedText?: string }>
              : [];

            return (
              <article key={application.id} className="rounded-lg border bg-card p-6 shadow-sm">
                <div className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2 className="text-xl font-semibold">{application.role_name}</h2>
                    <p className="mt-1 text-muted-foreground">
                      {application.company || "Empresa não informada"}
                    </p>
                  </div>
                  <time className="text-sm text-muted-foreground">
                    {new Date(`${application.submission_date}T00:00:00`).toLocaleDateString("pt-BR")}
                  </time>
                </div>

                <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-medium uppercase text-muted-foreground">Recrutador</dt>
                    <dd className="mt-1">{application.recruiter_name || "Não informado"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase text-muted-foreground">Email</dt>
                    <dd className="mt-1">{application.recruiter_email || "Não informado"}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs font-medium uppercase text-muted-foreground">Resumo da vaga</dt>
                    <dd className="mt-1 whitespace-pre-wrap">{application.brief_description}</dd>
                  </div>
                  {application.notes && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs font-medium uppercase text-muted-foreground">Observações</dt>
                      <dd className="mt-1 whitespace-pre-wrap">{application.notes}</dd>
                    </div>
                  )}
                </dl>

                {adaptation && (
                  <div className="mt-6 space-y-5 border-t pt-5">
                    <div className="flex items-center justify-between gap-4">
                      <h3 className="font-semibold">Adaptação aprovada</h3>
                      <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium">
                        {adaptation.status}
                      </span>
                    </div>

                    {changes.length > 0 && (
                      <div className="space-y-3">
                        {changes.map((change, index) => (
                          <div key={index} className="rounded-md border p-4 text-sm">
                            <p className="font-medium">Alteração {index + 1}</p>
                            <p className="mt-2 text-muted-foreground">{change.approvedText}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="grid gap-4 lg:grid-cols-2">
                      {adaptation.linkedin_message && (
                        <div className="rounded-md border p-4">
                          <h3 className="font-medium">Mensagem do LinkedIn</h3>
                          <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">
                            {adaptation.linkedin_message}
                          </p>
                        </div>
                      )}
                      {email && (
                        <div className="rounded-md border p-4">
                          <h3 className="font-medium">Email</h3>
                          {email.subject && <p className="mt-3 text-sm font-medium">{email.subject}</p>}
                          {email.body && (
                            <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
                              {email.body}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          Nenhuma candidatura salva ainda.
        </div>
      )}
    </div>
  );
}
