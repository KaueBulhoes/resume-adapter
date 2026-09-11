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

  if (!roleName || !briefDescription || !submissionDate) {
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

  const { error } = await supabase.from("applications").insert({
    user_id: user.id,
    role_name: roleName,
    company: company || null,
    recruiter_name: recruiterName || null,
    recruiter_email: recruiterEmail || null,
    brief_description: briefDescription,
    submission_date: submissionDate,
    notes: notes || null,
  });

  if (error) {
    return { error: "Não foi possível salvar a candidatura." };
  }

  revalidatePath("/protected");
  return { success: true };
}
