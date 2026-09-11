import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";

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
    .select("id, role_name, recruiter_name, recruiter_email, brief_description, submission_date")
    .eq("user_id", user.id)
    .order("submission_date", { ascending: false });

  if (error) {
    return <p>Não foi possível carregar suas candidaturas.</p>;
  }

  const applicationIds = applications?.map((application) => application.id) ?? [];
  const { data: resumeOutputs } = applicationIds.length
    ? await supabase
        .from("generated_outputs")
        .select("application_id, storage_path")
        .eq("output_type", "resume_docx")
        .in("application_id", applicationIds)
    : { data: [] };

  const resumeLinks = new Map<string, string>();
  await Promise.all(
    (resumeOutputs ?? []).map(async (output) => {
      if (!output.storage_path) return;
      const { data } = await supabase.storage
        .from("resume-documents")
        .createSignedUrl(output.storage_path, 60 * 60);
      if (data?.signedUrl) resumeLinks.set(output.application_id, data.signedUrl);
    }),
  );

  return (
    <div className="w-full space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Histórico</p>
          <h1 className="text-3xl font-semibold tracking-tight">Minhas candidaturas</h1>
          <p className="mt-2 text-muted-foreground">
            Acompanhe as vagas para as quais você enviou seu currículo.
          </p>
        </div>
        <Button asChild>
          <Link href="/protected">Preparar nova candidatura</Link>
        </Button>
      </header>

      {applications && applications.length > 0 ? (
        <div className="space-y-4">
          {applications.map((application) => (
            <article key={application.id} className="rounded-lg border bg-card p-6 shadow-sm">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-xl font-semibold">{application.role_name}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Enviada em {new Date(`${application.submission_date}T00:00:00`).toLocaleDateString("pt-BR")}
                  </p>
                </div>
                {resumeLinks.get(application.id) ? (
                  <Button asChild variant="outline" size="sm">
                    <a href={resumeLinks.get(application.id)} download>
                      Baixar currículo enviado
                    </a>
                  </Button>
                ) : (
                  <span className="text-sm text-muted-foreground">Currículo não disponível</span>
                )}
              </div>

              <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium uppercase text-muted-foreground">Recrutador</dt>
                  <dd className="mt-1">{application.recruiter_name || "Não informado"}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase text-muted-foreground">Email ou LinkedIn</dt>
                  <dd className="mt-1 break-all">{application.recruiter_email || "Não informado"}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium uppercase text-muted-foreground">Resumo da vaga</dt>
                  <dd className="mt-1 whitespace-pre-wrap">{application.brief_description}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          Nenhuma candidatura salva ainda.
        </div>
      )}
    </div>
  );
}
