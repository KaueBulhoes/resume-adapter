"use server";

import { revalidatePath } from "next/cache";

import { importExperiencesFromResume } from "@/lib/experiences/import";
import {
  COMPANY_MAX_LENGTH,
  NOTE_MAX_LENGTH,
  companyKey,
} from "@/lib/experiences/normalize";
import { createClient } from "@/lib/supabase/server";

const EXPERIENCES_PATH = "/home/experiencias";
const SESSION_EXPIRED = "Sua sessão expirou. Entre novamente para continuar.";

async function getAuthenticated() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

function optionalText(formData: FormData, key: string) {
  const value = String(formData.get(key) ?? "").trim();
  return value ? value.slice(0, 120) : null;
}

export async function syncExperiencesFromResumes(): Promise<
  { added: number } | { error: string }
> {
  const { supabase, user } = await getAuthenticated();
  if (!user) return { error: SESSION_EXPIRED };

  const { data: resumes } = await supabase
    .from("base_resumes")
    .select("storage_path, mime_type")
    .eq("user_id", user.id)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: false });

  if (!resumes?.length) {
    return { error: "Salve um currículo-base antes de buscar suas experiências." };
  }

  let added = 0;
  let failures = 0;

  // Sequential on purpose: keeps Gemini usage predictable and lets the default
  // resume's spelling of each company win.
  for (const resume of resumes) {
    try {
      const { data: file, error } = await supabase.storage
        .from("resume-documents")
        .download(resume.storage_path);
      if (error || !file) throw new Error("download_failed");

      added += await importExperiencesFromResume(supabase, user.id, {
        bytes: new Uint8Array(await file.arrayBuffer()),
        mimeType: resume.mime_type,
      });
    } catch (error) {
      failures += 1;
      console.error(
        "experience_sync_failed",
        error instanceof Error ? error.message : "unknown_error",
      );
    }
  }

  revalidatePath(EXPERIENCES_PATH);

  if (failures === resumes.length) {
    return {
      error: "Não foi possível ler suas experiências agora. Tente novamente em alguns segundos.",
    };
  }

  return { added };
}

export async function addExperience(formData: FormData) {
  const company = String(formData.get("company") ?? "").trim().slice(0, COMPANY_MAX_LENGTH);
  const key = companyKey(company);

  if (!key) return { error: "Informe o nome da empresa." };

  const { supabase, user } = await getAuthenticated();
  if (!user) return { error: SESSION_EXPIRED };

  const { error } = await supabase.from("experiences").insert({
    user_id: user.id,
    company,
    company_key: key,
    role: optionalText(formData, "role"),
    period: optionalText(formData, "period"),
  });

  if (error) {
    return {
      error:
        error.code === "23505"
          ? "Essa empresa já está na sua lista."
          : "Não foi possível adicionar a empresa.",
    };
  }

  revalidatePath(EXPERIENCES_PATH);
  return { success: true };
}

export async function updateExperience(formData: FormData) {
  const experienceId = String(formData.get("experienceId") ?? "").trim();
  const company = String(formData.get("company") ?? "").trim().slice(0, COMPANY_MAX_LENGTH);
  const key = companyKey(company);

  if (!experienceId) return { error: "Experiência inválida." };
  if (!key) return { error: "Informe o nome da empresa." };

  const { supabase, user } = await getAuthenticated();
  if (!user) return { error: SESSION_EXPIRED };

  const { error } = await supabase
    .from("experiences")
    .update({
      company,
      company_key: key,
      role: optionalText(formData, "role"),
      period: optionalText(formData, "period"),
    })
    .eq("id", experienceId)
    .eq("user_id", user.id);

  if (error) {
    return {
      error:
        error.code === "23505"
          ? "Já existe outra experiência com essa empresa."
          : "Não foi possível salvar a experiência.",
    };
  }

  revalidatePath(EXPERIENCES_PATH);
  return { success: true };
}

export async function deleteExperience(formData: FormData) {
  const experienceId = String(formData.get("experienceId") ?? "").trim();
  if (!experienceId) return { error: "Experiência inválida." };

  const { supabase, user } = await getAuthenticated();
  if (!user) return { error: SESSION_EXPIRED };

  const { error } = await supabase
    .from("experiences")
    .delete()
    .eq("id", experienceId)
    .eq("user_id", user.id);

  if (error) return { error: "Não foi possível remover a experiência." };

  revalidatePath(EXPERIENCES_PATH);
  return { success: true };
}

function noteContent(formData: FormData) {
  const content = String(formData.get("content") ?? "").trim();
  if (!content) return { error: "Escreva o tópico antes de salvar." } as const;
  if (content.length > NOTE_MAX_LENGTH) {
    return { error: `O tópico deve ter no máximo ${NOTE_MAX_LENGTH} caracteres.` } as const;
  }
  return { content } as const;
}

export async function addNote(formData: FormData) {
  const experienceId = String(formData.get("experienceId") ?? "").trim();
  const parsed = noteContent(formData);

  if (!experienceId) return { error: "Experiência inválida." };
  if ("error" in parsed) return parsed;

  const { supabase, user } = await getAuthenticated();
  if (!user) return { error: SESSION_EXPIRED };

  const { data: last } = await supabase
    .from("experience_notes")
    .select("position")
    .eq("experience_id", experienceId)
    .eq("user_id", user.id)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();

  // RLS rejects the insert if the experience doesn't belong to the user.
  const { error } = await supabase.from("experience_notes").insert({
    user_id: user.id,
    experience_id: experienceId,
    content: parsed.content,
    position: (last?.position ?? -1) + 1,
  });

  if (error) return { error: "Não foi possível adicionar o tópico." };

  revalidatePath(EXPERIENCES_PATH);
  return { success: true };
}

export async function updateNote(formData: FormData) {
  const noteId = String(formData.get("noteId") ?? "").trim();
  const parsed = noteContent(formData);

  if (!noteId) return { error: "Tópico inválido." };
  if ("error" in parsed) return parsed;

  const { supabase, user } = await getAuthenticated();
  if (!user) return { error: SESSION_EXPIRED };

  const { error } = await supabase
    .from("experience_notes")
    .update({ content: parsed.content })
    .eq("id", noteId)
    .eq("user_id", user.id);

  if (error) return { error: "Não foi possível salvar o tópico." };

  revalidatePath(EXPERIENCES_PATH);
  return { success: true };
}

export async function deleteNote(formData: FormData) {
  const noteId = String(formData.get("noteId") ?? "").trim();
  if (!noteId) return { error: "Tópico inválido." };

  const { supabase, user } = await getAuthenticated();
  if (!user) return { error: SESSION_EXPIRED };

  const { error } = await supabase
    .from("experience_notes")
    .delete()
    .eq("id", noteId)
    .eq("user_id", user.id);

  if (error) return { error: "Não foi possível remover o tópico." };

  revalidatePath(EXPERIENCES_PATH);
  return { success: true };
}
