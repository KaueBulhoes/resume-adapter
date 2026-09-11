"use server";

import { revalidatePath } from "next/cache";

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

  if (!(file instanceof File) || file.size === 0) {
    return { error: "Selecione um arquivo PDF ou DOCX." };
  }

  if (!ALLOWED_TYPES.has(file.type)) {
    return { error: "O currículo precisa estar em formato PDF ou DOCX." };
  }

  if (file.size > MAX_FILE_SIZE) {
    return { error: "O currículo deve ter no máximo 10 MB." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sua sessão expirou. Entre novamente para continuar." };
  }

  const { data: currentResume } = await supabase
    .from("base_resumes")
    .select("id, storage_path")
    .eq("user_id", user.id)
    .maybeSingle();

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

  const { error: saveError } = await supabase.from("base_resumes").upsert(
    {
      user_id: user.id,
      storage_path: storagePath,
      original_filename: file.name,
      mime_type: file.type,
      file_size: file.size,
    },
    { onConflict: "user_id" },
  );

  if (saveError) {
    await supabase.storage.from("resume-documents").remove([storagePath]);
    return { error: "Não foi possível registrar o currículo." };
  }

  if (currentResume?.storage_path) {
    await supabase.storage
      .from("resume-documents")
      .remove([currentResume.storage_path]);
  }

  revalidatePath("/protected");
  return { success: true };
}
