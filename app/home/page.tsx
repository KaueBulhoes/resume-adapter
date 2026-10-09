import { redirect } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";

import { ResumeWorkspace, type BaseResumeOption } from "@/components/resume-workspace";
import { createClient } from "@/lib/supabase/server";

async function loadDashboardData() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const [{ data: baseResumes }, { count: applicationCount }, { data: applications }] = await Promise.all([
    supabase
      .from("base_resumes")
      .select("id, label, original_filename, mime_type, is_default, updated_at")
      .eq("user_id", user.id)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("applications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("applications")
      .select("id, role_name, company, submission_date")
      .eq("user_id", user.id)
      .order("submission_date", { ascending: false })
      .limit(5),
  ]);

  return {
    baseResumes: baseResumes ?? [],
    applicationCount: applicationCount ?? 0,
    applications: applications ?? [],
    email: user.email,
  };
}

export default function ProtectedPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-64 items-center justify-center text-sm text-muted-foreground">
          Carregando seu espaço...
        </div>
      }
    >
      <DashboardData />
    </Suspense>
  );
}

async function DashboardData() {
  const { baseResumes, applicationCount, applications, email } = await loadDashboardData();

  const resumeOptions: BaseResumeOption[] = baseResumes.map((resume) => ({
    id: resume.id,
    label: resume.label,
    originalFilename: resume.original_filename,
    format: resume.mime_type === "application/pdf" ? "pdf" : "docx",
    isDefault: resume.is_default,
    updatedAt: resume.updated_at,
  }));

  return (
    <div className="flex w-full flex-1 flex-col gap-10">
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground">{email}</p>
        <h1 className="text-3xl font-semibold tracking-tight">Seu espaço de candidaturas</h1>
        <p className="max-w-2xl text-muted-foreground">
          Mantenha seus currículos-base salvos e prepare cada candidatura a partir da vaga.
        </p>
      </header>

      <ResumeWorkspace resumes={resumeOptions} />

      <section className="flex flex-col gap-4 rounded-lg border bg-card p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold">Conte mais sobre suas experiências</h2>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Adicione métricas, sistemas e resultados que não couberam no currículo. A IA usa esses
            tópicos para enriquecer cada adaptação.
          </p>
        </div>
        <Link
          href="/home/experiencias"
          className="shrink-0 text-sm font-medium underline underline-offset-4"
        >
          Abrir experiências
        </Link>
      </section>

      <section className="rounded-lg border bg-card p-6 shadow-sm">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold">Histórico recente</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Suas últimas candidaturas registradas.
            </p>
          </div>
          <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium">
            {applicationCount} total
          </span>
        </div>
        <div className="mb-4">
          <Link href="/home/applications" className="text-sm font-medium underline underline-offset-4">
            Ver histórico completo
          </Link>
        </div>
        {applications.length > 0 ? (
          <div className="divide-y rounded-md border">
            {applications.map((application) => (
              <div key={application.id} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium">{application.role_name}</p>
                  <p className="text-sm text-muted-foreground">{application.company}</p>
                </div>
                <time className="text-sm text-muted-foreground">
                  {new Date(`${application.submission_date}T00:00:00`).toLocaleDateString("pt-BR")}
                </time>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-md border border-dashed p-5 text-sm text-muted-foreground">
            Nenhuma candidatura registrada ainda.
          </p>
        )}
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border bg-card p-6">
          <p className="text-sm text-muted-foreground">Candidaturas registradas</p>
          <p className="mt-2 text-3xl font-semibold">{applicationCount}</p>
        </div>
        <div className="rounded-lg border bg-card p-6">
          <p className="text-sm text-muted-foreground">Próximo passo</p>
          <p className="mt-2 font-medium">
            {resumeOptions.length > 0 ? "Registrar uma vaga para adaptar" : "Salvar seu currículo-base"}
          </p>
        </div>
      </section>
    </div>
  );
}
