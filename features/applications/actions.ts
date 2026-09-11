"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

export async function createApplication(formData: FormData) {
  const roleName = String(formData.get("roleName") ?? "").trim();
  const company = String(formData.get("company") ?? "").trim();
  const recruiterName = String(formData.get("recruiterName") ?? "").trim();
  const recruiterEmail = String(formData.get("recruiterEmail") ?? "").trim();
  const briefDescription = String(
    formData.get("briefDescription") ?? "",
  ).trim();
  const submissionDate = String(formData.get("submissionDate") ?? "").trim();

  const notes = String(formData.get("notes") ?? "").trim();
  const adaptationPayload = String(formData.get("adaptationPayload") ?? "");
  const downloadConfirmed = formData.get("downloadConfirmed") === "true";

  if (!roleName || !briefDescription || !submissionDate || !downloadConfirmed) {
    return { error: "Preencha a vaga, a descrição e a data." };
  }

  if (recruiterEmail && !/^\S+@\S+\.\S+$/.test(recruiterEmail)) {
    return { error: "Informe um email de recrutador válido." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sua sessão expirou. Entre novamente para continuar." };
  }

  let adaptationData: {
    changes: Array<{ currentText: string; approvedText: string }>;
    requirements: unknown[];
    linkedinMessage: string;
    emailSubject: string;
    emailMessage: string;
  };

  try {
    adaptationData = JSON.parse(adaptationPayload);
  } catch {
    return { error: "A revisão da adaptação não está disponível. Analise a vaga novamente." };
  }

  const { data: baseResume } = await supabase
    .from("base_resumes")
    .select("id, mime_type")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!baseResume) {
    return { error: "O currículo-base não está disponível para registrar a adaptação." };
  }

  const { data: application, error } = await supabase
    .from("applications")
    .insert({
    user_id: user.id,
    role_name: roleName,
    company: company || null,
    recruiter_name: recruiterName || null,
    recruiter_email: recruiterEmail || null,
    brief_description: briefDescription,
    submission_date: submissionDate,
    notes: notes || null,
    })
    .select("id")
    .single();

  if (error || !application) {
    return { error: "Não foi possível salvar a candidatura." };
  }

  const { data: adaptation, error: adaptationError } = await supabase
    .from("adaptations")
    .insert({
      user_id: user.id,
      application_id: application.id,
      base_resume_id: baseResume.id,
      status: "approved",
      source_format: baseResume.mime_type.endsWith("wordprocessingml.document") ? "docx" : "pdf",
      proposed_resume: adaptationData.changes,
      flagged_requirements: adaptationData.requirements,
      linkedin_message: adaptationData.linkedinMessage,
      email_message: JSON.stringify({
        subject: adaptationData.emailSubject,
        body: adaptationData.emailMessage,
      }),
      approved_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (adaptationError || !adaptation) {
    await supabase.from("applications").delete().eq("id", application.id);
    return { error: "Não foi possível salvar a adaptação aprovada." };
  }

  const { error: outputsError } = await supabase.from("generated_outputs").insert([
    {
      user_id: user.id,
      application_id: application.id,
      adaptation_id: adaptation.id,
      output_type: "linkedin_message",
      content: adaptationData.linkedinMessage,
      mime_type: "text/plain",
    },
    {
      user_id: user.id,
      application_id: application.id,
      adaptation_id: adaptation.id,
      output_type: "email_message",
      content: JSON.stringify({
        subject: adaptationData.emailSubject,
        body: adaptationData.emailMessage,
      }),
      mime_type: "application/json",
    },
  ]);

  if (outputsError) {
    await supabase.from("applications").delete().eq("id", application.id);
    return { error: "Não foi possível salvar as mensagens revisadas." };
  }

  revalidatePath("/protected");
  return { success: true };
}
