import { redirect } from "next/navigation";
import { Suspense } from "react";

import { ApplicationsView, type ApplicationItem } from "@/components/applications-view";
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
    .select(
      "id, role_name, company, recruiter_name, recruiter_email, brief_description, notes, submission_date, status, job_url",
    )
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

  const items: ApplicationItem[] = (applications ?? []).map((application) => ({
    id: application.id,
    roleName: application.role_name,
    company: application.company,
    recruiterName: application.recruiter_name,
    recruiterEmail: application.recruiter_email,
    briefDescription: application.brief_description,
    notes: application.notes,
    submissionDate: application.submission_date,
    status: application.status,
    jobUrl: application.job_url,
    resumeUrl: resumeLinks.get(application.id) ?? null,
  }));

  return <ApplicationsView applications={items} />;
}
