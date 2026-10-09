"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";

import { importExperiencesFromResume } from "@/lib/experiences/import";
import { createClient } from "@/lib/supabase/server";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

function extensionFor(file: File) {
  return file.type === "application/pdf" ? "pdf" : "docx";
}

export async function saveBaseResume(formData: FormData) {
  const file = formData.get("resume");
  const label = String(formData.get("label") ?? "").trim();

  if (!(file instanceof File) || file.size === 0) {
    return { error: "Selecione um arquivo PDF ou DOCX." };
  }

  if (!ALLOWED_TYPES.has(file.type)) {
    return { error: "O currículo precisa estar em formato PDF ou DOCX." };
  }

  if (file.size > MAX_FILE_SIZE) {
    return { error: "O currículo deve ter no máximo 10 MB." };
  }

  if (!label) {
    return { error: "Dê um nome ao currículo (ex.: Português, Inglês)." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sua sessão expirou. Entre novamente para continuar." };
  }

  // First resume becomes the default automatically.
  const { count: existingCount } = await supabase
    .from("base_resumes")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);

  const isFirst = (existingCount ?? 0) === 0;

  const storagePath = `${user.id}/base-resume-${crypto.randomUUID()}.${extensionFor(file)}`;
  const fileBytes = new Uint8Array(await file.arrayBuffer());
  const { error: uploadError } = await supabase.storage
    .from("resume-documents")
    .upload(storagePath, fileBytes, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return { error: "Não foi possível armazenar o currículo." };
  }

  const { error: saveError } = await supabase.from("base_resumes").insert({
    user_id: user.id,
    storage_path: storagePath,
    original_filename: file.name,
    mime_type: file.type,
    file_size: file.size,
    label,
    is_default: isFirst,
  });

  if (saveError) {
    await supabase.storage.from("resume-documents").remove([storagePath]);
    return { error: "Não foi possível registrar o currículo." };
  }

  // Extract the resume's companies into "Experiências" without delaying the
  // upload response. Failures are non-fatal: the user can re-run it there.
  after(async () => {
    try {
      await importExperiencesFromResume(supabase, user.id, {
        bytes: fileBytes,
        mimeType: file.type,
      });
    } catch (error) {
      console.error(
        "experience_import_failed",
        error instanceof Error ? error.message : "unknown_error",
      );
    }
  });

  revalidatePath("/home");
  return { success: true };
}

export async function deleteBaseResume(formData: FormData) {
  const resumeId = String(formData.get("resumeId") ?? "").trim();

  if (!resumeId) {
    return { error: "Currículo inválido." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sua sessão expirou. Entre novamente para continuar." };
  }

  const { data: resume } = await supabase
    .from("base_resumes")
    .select("id, storage_path, is_default")
    .eq("id", resumeId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!resume) {
    return { error: "Currículo não encontrado." };
  }

  const { error: deleteError } = await supabase
    .from("base_resumes")
    .delete()
    .eq("id", resume.id)
    .eq("user_id", user.id);

  if (deleteError) {
    return { error: "Não foi possível remover o currículo." };
  }

  await supabase.storage.from("resume-documents").remove([resume.storage_path]);

  // If we removed the default, promote the most recent remaining resume.
  if (resume.is_default) {
    const { data: next } = await supabase
      .from("base_resumes")
      .select("id")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (next) {
      await supabase
        .from("base_resumes")
        .update({ is_default: true })
        .eq("id", next.id)
        .eq("user_id", user.id);
    }
  }

  revalidatePath("/home");
  return { success: true };
}

export async function setDefaultBaseResume(formData: FormData) {
  const resumeId = String(formData.get("resumeId") ?? "").trim();

  if (!resumeId) {
    return { error: "Currículo inválido." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sua sessão expirou. Entre novamente para continuar." };
  }

  // Clear the current default first to respect the single-default unique index.
  const { error: clearError } = await supabase
    .from("base_resumes")
    .update({ is_default: false })
    .eq("user_id", user.id)
    .eq("is_default", true);

  if (clearError) {
    return { error: "Não foi possível atualizar o currículo padrão." };
  }

  const { error: setError } = await supabase
    .from("base_resumes")
    .update({ is_default: true })
    .eq("id", resumeId)
    .eq("user_id", user.id);

  if (setError) {
    return { error: "Não foi possível definir o currículo padrão." };
  }

  revalidatePath("/home");
  return { success: true };
}
