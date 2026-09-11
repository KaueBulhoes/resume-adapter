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

function decodeXml(value: string) {
  return value
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function normalizedWithMap(value: string) {
  const normalized: string[] = [];
  const map: number[] = [];
  let previousWasSpace = false;

  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    if (/\s/.test(character)) {
      if (!previousWasSpace) {
        normalized.push(" ");
        map.push(index);
      }
      previousWasSpace = true;
      continue;
    }

    normalized.push(character);
    map.push(index);
    previousWasSpace = false;
  }

  return { value: normalized.join(""), map };
}

function replaceTextAcrossRuns(xml: string, currentText: string, approvedText: string) {
  const nodePattern = /<w:t([^>]*)>([\s\S]*?)<\/w:t>/g;
  const nodes: Array<{
    fullStart: number;
    fullEnd: number;
    openTag: string;
    closeTag: string;
    text: string;
    textStart: number;
    textEnd: number;
  }> = [];
  let match: RegExpExecArray | null;
  let plainText = "";

  while ((match = nodePattern.exec(xml)) !== null) {
    const text = decodeXml(match[2]);
    const textStart = plainText.length;
    plainText += text;
    nodes.push({
      fullStart: match.index,
      fullEnd: match.index + match[0].length,
      openTag: `<w:t${match[1]}>`,
      closeTag: "</w:t>",
      text,
      textStart,
      textEnd: plainText.length,
    });
  }

  const normalizedDocument = normalizedWithMap(plainText);
  const normalizedTarget = normalizedWithMap(currentText);
  const normalizedStart = normalizedDocument.value.indexOf(normalizedTarget.value);
  if (normalizedStart < 0) {
    return { xml, replaced: false };
  }

  const start = normalizedDocument.map[normalizedStart];
  const normalizedEnd = normalizedStart + normalizedTarget.value.length;
  const end = normalizedEnd < normalizedDocument.map.length
    ? normalizedDocument.map[normalizedEnd]
    : plainText.length;
  const firstNodeIndex = nodes.findIndex((node) => start >= node.textStart && start < node.textEnd);
  const lastNodeIndex = nodes.findIndex((node) => end > node.textStart && end <= node.textEnd);

  if (firstNodeIndex < 0 || lastNodeIndex < firstNodeIndex) {
    return { xml, replaced: false };
  }

  const replacements = new Map<number, string>();
  for (let index = firstNodeIndex; index <= lastNodeIndex; index += 1) {
    const node = nodes[index];
    const prefix = index === firstNodeIndex ? node.text.slice(0, start - node.textStart) : "";
    const suffix = index === lastNodeIndex ? node.text.slice(end - node.textStart) : "";
    const replacementText = index === firstNodeIndex
      ? `${prefix}${approvedText}${suffix}`
      : suffix;
    replacements.set(index, `${node.openTag}${escapeXml(replacementText)}${node.closeTag}`);
  }

  let result = "";
  let cursor = 0;
  nodes.forEach((node, index) => {
    result += xml.slice(cursor, node.fullStart);
    result += replacements.get(index) ?? xml.slice(node.fullStart, node.fullEnd);
    cursor = node.fullEnd;
  });
  result += xml.slice(cursor);

  return { xml: result, replaced: true };
}

export async function generateAdaptedDocx(
  changes: ApprovedResumeChange[],
  baseResumeId?: string,
): Promise<{ fileBase64: string; filename: string; storagePath: string; replacedCount: number } | { error: string }> {
  const validChanges = changes.filter(
    (change) =>
      change.currentText.trim() &&
      change.approvedText.trim() &&
      change.currentText.trim() !== change.approvedText.trim(),
  );

  if (validChanges.length === 0) {
    return { error: "Nenhuma alteração real foi aprovada para o currículo." };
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
    .select("storage_path, original_filename, mime_type")
    .eq("user_id", user.id);

  const { data: baseResume } = baseResumeId
    ? await baseQuery.eq("id", baseResumeId).maybeSingle()
    : await baseQuery.order("is_default", { ascending: false }).order("created_at", { ascending: false }).limit(1).maybeSingle();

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
    const replacement = replaceTextAcrossRuns(
      documentXml,
      change.currentText.trim(),
      change.approvedText.trim(),
    );

    if (replacement.replaced) {
      replacedCount += 1;
      documentXml = replacement.xml;
    }
  }

  zip.file("word/document.xml", documentXml);
  const output = await zip.generateAsync({ type: "base64" });
  const originalName = baseResume.original_filename.replace(/\.docx$/i, "");
  const storagePath = `${user.id}/generated/${crypto.randomUUID()}.docx`;
  const { error: outputUploadError } = await supabase.storage
    .from("resume-documents")
    .upload(storagePath, Uint8Array.from(atob(output), (character) => character.charCodeAt(0)), {
      contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      upsert: false,
    });

  if (outputUploadError) {
    return { error: "Não foi possível armazenar o currículo adaptado." };
  }

  return {
    fileBase64: output,
    filename: `${originalName} - adaptado.docx`,
    storagePath,
    replacedCount,
  };
}
