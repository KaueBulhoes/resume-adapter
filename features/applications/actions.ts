"use server";

import { revalidatePath } from "next/cache";

import { isValidStatus } from "@/lib/applications/status";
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
  const jobUrl = String(formData.get("jobUrl") ?? "").trim();
  const adaptationPayload = String(formData.get("adaptationPayload") ?? "");
  const baseResumeId = String(formData.get("baseResumeId") ?? "").trim();
  const downloadConfirmed = formData.get("downloadConfirmed") === "true";

  if (!roleName || !briefDescription || !submissionDate || !downloadConfirmed) {
    return { error: "Preencha a vaga, a descrição e a data." };
  }

  if (recruiterEmail && !/^\S+@\S+\.\S+$/.test(recruiterEmail)) {
    return { error: "Informe um email de recrutador válido." };
  }

  if (jobUrl && !/^https?:\/\/\S+$/i.test(jobUrl)) {
    return { error: "Informe um link do portal válido (começando com http:// ou https://)." };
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
    resumeStoragePath: string;
  };

  try {
    adaptationData = JSON.parse(adaptationPayload);
  } catch {
    return { error: "A revisão da adaptação não está disponível. Analise a vaga novamente." };
  }

  const baseQuery = supabase
    .from("base_resumes")
    .select("id, mime_type")
    .eq("user_id", user.id);

  const { data: baseResume } = baseResumeId
    ? await baseQuery.eq("id", baseResumeId).maybeSingle()
    : await baseQuery
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(1)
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
    job_url: jobUrl || null,
    })
    .select("id")
    .single();

  if (error || !application) {
    console.error("application_insert_failed", error?.code ?? "unknown", error?.message ?? "unknown");
    return {
      error: error?.code === "23502"
        ? "A empresa é obrigatória no banco atual. Execute a migration 20260911000200 no Supabase."
        : error?.code === "42703"
          ? "A coluna de observações não existe. Execute a migration 20260911000200 no Supabase."
          : "Não foi possível salvar a candidatura. Verifique se as migrations estão atualizadas.",
    };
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
    console.error("adaptation_insert_failed", adaptationError?.code ?? "unknown", adaptationError?.message ?? "unknown");
    await supabase.from("applications").delete().eq("id", application.id);
    return { error: "Não foi possível salvar a adaptação aprovada." };
  }

  const { error: outputsError } = await supabase.from("generated_outputs").insert([
    {
      user_id: user.id,
      application_id: application.id,
      adaptation_id: adaptation.id,
      output_type: "resume_docx",
      storage_path: adaptationData.resumeStoragePath,
      mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    },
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
    console.error("generated_outputs_insert_failed", outputsError.code, outputsError.message);
    await supabase.from("applications").delete().eq("id", application.id);
    return { error: "Não foi possível salvar as mensagens revisadas." };
  }

  revalidatePath("/home");
  return { success: true };
}

export async function updateApplicationStatus(formData: FormData) {
  const applicationId = String(formData.get("applicationId") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();

  if (!applicationId || !isValidStatus(status)) {
    return { error: "Status inválido." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sua sessão expirou. Entre novamente para continuar." };
  }

  const { error } = await supabase
    .from("applications")
    .update({ status })
    .eq("id", applicationId)
    .eq("user_id", user.id);

  if (error) {
    return { error: "Não foi possível atualizar o status." };
  }

  revalidatePath("/home/applications");
  revalidatePath("/home");
  return { success: true };
}

export async function deleteApplication(formData: FormData) {
  const applicationId = String(formData.get("applicationId") ?? "").trim();

  if (!applicationId) {
    return { error: "Candidatura inválida." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sua sessão expirou. Entre novamente para continuar." };
  }

  // Ownership check before touching anything.
  const { data: application } = await supabase
    .from("applications")
    .select("id")
    .eq("id", applicationId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!application) {
    return { error: "Candidatura não encontrada." };
  }

  // Collect generated files to remove from storage (cascade deletes DB rows only).
  const { data: outputs } = await supabase
    .from("generated_outputs")
    .select("storage_path")
    .eq("application_id", applicationId)
    .eq("user_id", user.id);

  const storagePaths = (outputs ?? [])
    .map((output) => output.storage_path)
    .filter((path): path is string => Boolean(path));

  if (storagePaths.length > 0) {
    await supabase.storage.from("resume-documents").remove(storagePaths);
  }

  // Deleting the application cascades to adaptations and generated_outputs.
  const { error: deleteError } = await supabase
    .from("applications")
    .delete()
    .eq("id", applicationId)
    .eq("user_id", user.id);

  if (deleteError) {
    return { error: "Não foi possível excluir a candidatura." };
  }

  revalidatePath("/home/applications");
  revalidatePath("/home");
  return { success: true };
}

export async function deleteApplications(formData: FormData) {
  const rawIds = String(formData.get("applicationIds") ?? "").trim();
  const applicationIds = rawIds
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  if (applicationIds.length === 0) {
    return { error: "Selecione ao menos uma candidatura." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sua sessão expirou. Entre novamente para continuar." };
  }

  // Only operate on rows the user actually owns.
  const { data: owned } = await supabase
    .from("applications")
    .select("id")
    .eq("user_id", user.id)
    .in("id", applicationIds);

  const ownedIds = (owned ?? []).map((row) => row.id);

  if (ownedIds.length === 0) {
    return { error: "Nenhuma das candidaturas selecionadas foi encontrada." };
  }

  // Collect generated files to remove from storage before cascading DB delete.
  const { data: outputs } = await supabase
    .from("generated_outputs")
    .select("storage_path")
    .eq("user_id", user.id)
    .in("application_id", ownedIds);

  const storagePaths = (outputs ?? [])
    .map((output) => output.storage_path)
    .filter((path): path is string => Boolean(path));

  if (storagePaths.length > 0) {
    await supabase.storage.from("resume-documents").remove(storagePaths);
  }

  const { error: deleteError } = await supabase
    .from("applications")
    .delete()
    .eq("user_id", user.id)
    .in("id", ownedIds);

  if (deleteError) {
    return { error: "Não foi possível excluir as candidaturas selecionadas." };
  }

  revalidatePath("/home/applications");
  revalidatePath("/home");
  return { success: true, deletedCount: ownedIds.length };
}

