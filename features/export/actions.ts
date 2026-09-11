"use server";

import JSZip from "jszip";

import { createClient } from "@/lib/supabase/server";

export type ApprovedResumeChange = {
  currentText: string;
  approvedText: string;
};

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function generateAdaptedDocx(
  changes: ApprovedResumeChange[],
): Promise<{ fileBase64: string; filename: string; replacedCount: number } | { error: string }> {
  const validChanges = changes.filter(
    (change) => change.currentText.trim() && change.approvedText.trim(),
  );

  if (validChanges.length === 0) {
    return { error: "Aprove pelo menos uma alteração antes de baixar o currículo." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sua sessão expirou. Entre novamente para continuar." };
  }

  const { data: baseResume } = await supabase
    .from("base_resumes")
    .select("storage_path, original_filename, mime_type")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!baseResume || baseResume.mime_type !== "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
    return { error: "O download adaptado desta primeira versão exige um currículo-base DOCX." };
  }

  const { data: file, error: downloadError } = await supabase.storage
    .from("resume-documents")
    .download(baseResume.storage_path);

  if (downloadError || !file) {
    return { error: "Não foi possível ler o currículo-base salvo." };
  }

  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const documentFile = zip.file("word/document.xml");

  if (!documentFile) {
    return { error: "Não foi possível editar a estrutura do DOCX." };
  }

  let documentXml = await documentFile.async("string");
  let replacedCount = 0;

  for (const change of validChanges) {
    const currentText = escapeXml(change.currentText.trim());
    const approvedText = escapeXml(change.approvedText.trim());
    const pattern = new RegExp(`(<w:t[^>]*>)${escapeRegex(currentText)}(</w:t>)`);
    const nextXml = documentXml.replace(pattern, `$1${approvedText}$2`);

    if (nextXml !== documentXml) {
      replacedCount += 1;
      documentXml = nextXml;
    }
  }

  zip.file("word/document.xml", documentXml);
  const output = await zip.generateAsync({ type: "base64" });
  const originalName = baseResume.original_filename.replace(/\.docx$/i, "");

  return {
    fileBase64: output,
    filename: `${originalName} - adaptado.docx`,
    replacedCount,
  };
}
