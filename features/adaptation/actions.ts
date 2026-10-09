"use server";

import { createClient } from "@/lib/supabase/server";
import { analyzeWithGemini, type JobAnalysis } from "@/lib/ai/gemini";
import { extractDocumentText } from "@/lib/documents/extract-text";
import { formatNotesForPrompt } from "@/lib/experiences/normalize";

export async function analyzeJobDescription(
  jobDescription: string,
  baseResumeId?: string,
): Promise<{ analysis: JobAnalysis } | { error: string }> {
  const normalizedDescription = jobDescription.trim();

  if (normalizedDescription.length < 80) {
    return { error: "Cole uma descrição de vaga mais completa para analisar." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sua sessão expirou. Entre novamente para continuar." };
  }

  const baseQuery = supabase
    .from("base_resumes")
    .select("storage_path, mime_type")
    .eq("user_id", user.id);

  const { data: baseResume, error: resumeError } = baseResumeId
    ? await baseQuery.eq("id", baseResumeId).maybeSingle()
    : await baseQuery.order("is_default", { ascending: false }).order("created_at", { ascending: false }).limit(1).maybeSingle();

  if (resumeError || !baseResume) {
    return { error: "Salve um currículo-base antes de analisar uma vaga." };
  }

  const { data: file, error: downloadError } = await supabase.storage
    .from("resume-documents")
    .download(baseResume.storage_path);

  if (downloadError || !file) {
    return { error: "Não foi possível ler o currículo-base salvo." };
  }

  try {
    const resumeText = await extractDocumentText(
      new Uint8Array(await file.arrayBuffer()),
      baseResume.mime_type,
    );

    if (!resumeText) {
      return { error: "Não foi possível extrair texto do currículo-base." };
    }

    const { data: experiences } = await supabase
      .from("experiences")
      .select("company, role, period, experience_notes(content, position)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true });

    const experienceNotes = formatNotesForPrompt(
      (experiences ?? []).map((experience) => ({
        company: experience.company,
        role: experience.role,
        period: experience.period,
        notes: [...(experience.experience_notes ?? [])]
          .sort((a, b) => a.position - b.position)
          .map((note) => note.content),
      })),
    );

    const analysis = await analyzeWithGemini(
      resumeText,
      normalizedDescription,
      experienceNotes,
    );
    return { analysis };
  } catch (error) {
    const errorCode = error instanceof Error ? error.message : "unknown_error";
    console.error("job_analysis_failed", errorCode);

    if (errorCode === "gemini_key_missing") {
      return { error: "A chave do Gemini não está configurada no ambiente." };
    }

    if (errorCode === "gemini_invalid_json") {
      return {
        error:
          "O Gemini retornou uma resposta que não pôde ser estruturada. Tente novamente.",
      };
    }

    if (errorCode === "gemini_no_adaptations") {
      return {
        error:
          "A análise não encontrou alterações concretas no currículo. Tente novamente com a descrição completa da vaga.",
      };
    }

    if (errorCode.startsWith("gemini_request_failed_")) {
      return {
        error:
          "O Gemini recusou a análise. Verifique o modelo e os limites da API.",
      };
    }

    if (errorCode === "gemini_request_timeout") {
      return {
        error:
          "O Gemini está demorando para responder. Tente novamente em alguns segundos; nenhum dado foi salvo.",
      };
    }

    return { error: "Não foi possível analisar a vaga. Tente novamente." };
  }
}
