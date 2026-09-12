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
  const built = await buildAdaptedDocx(changes, baseResumeId);
  if ("error" in built) {
    return built;
  }

  const output = built.docxBytes.toString("base64");
  const storagePath = `${built.userId}/generated/${crypto.randomUUID()}.docx`;
  const supabase = built.supabase;
  const { error: outputUploadError } = await supabase.storage
    .from("resume-documents")
    .upload(storagePath, built.docxBytes, {
      contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      upsert: false,
    });

  if (outputUploadError) {
    return { error: "Não foi possível armazenar o currículo adaptado." };
  }

  return {
    fileBase64: output,
    filename: `${built.originalName} - adaptado.docx`,
    storagePath,
    replacedCount: built.replacedCount,
  };
}

/**
 * Produce a PDF from the adapted resume by converting the adapted DOCX with
 * CloudConvert (high-fidelity, LibreOffice/Office engine). See ADR-0004: this
 * sends resume content to a third party — an accepted trade-off for personal
 * use, to be revisited if the product scales. Vercel-serverless-safe (HTTP only).
 */
export async function generateAdaptedPdf(
  changes: ApprovedResumeChange[],
  baseResumeId?: string,
): Promise<{ fileBase64: string; filename: string; storagePath: string; replacedCount: number } | { error: string }> {
  const apiKey = process.env.CLOUDCONVERT_API_KEY;
  if (!apiKey) {
    return { error: "A geração de PDF não está configurada neste ambiente (CLOUDCONVERT_API_KEY ausente)." };
  }

  const built = await buildAdaptedDocx(changes, baseResumeId);
  if ("error" in built) {
    return built;
  }

  let pdfBytes: Uint8Array;
  try {
    pdfBytes = await convertDocxToPdf(built.docxBytes, `${built.originalName}.docx`, apiKey);
  } catch (error) {
    console.error("cloudconvert_failed", error instanceof Error ? error.message : "unknown");
    return { error: "Não foi possível converter o currículo para PDF. Baixe em DOCX ou tente novamente." };
  }

  const output = Buffer.from(pdfBytes).toString("base64");
  const storagePath = `${built.userId}/generated/${crypto.randomUUID()}.pdf`;
  const { error: outputUploadError } = await built.supabase.storage
    .from("resume-documents")
    .upload(storagePath, pdfBytes, {
      contentType: "application/pdf",
      upsert: false,
    });

  if (outputUploadError) {
    return { error: "Não foi possível armazenar o PDF adaptado." };
  }

  return {
    fileBase64: output,
    filename: `${built.originalName} - adaptado.pdf`,
    storagePath,
    replacedCount: built.replacedCount,
  };
}

async function convertDocxToPdf(
  docxBytes: Buffer,
  filename: string,
  apiKey: string,
): Promise<Uint8Array> {
  const CloudConvert = (await import("cloudconvert")).default;
  const cloudConvert = new CloudConvert(apiKey);

  let job = await cloudConvert.jobs.create({
    tasks: {
      "import-docx": { operation: "import/upload" },
      "convert-pdf": {
        operation: "convert",
        input: "import-docx",
        input_format: "docx",
        output_format: "pdf",
      },
      "export-pdf": { operation: "export/url", input: "convert-pdf" },
    },
  });

  const uploadTask = job.tasks.find((task) => task.name === "import-docx");
  if (!uploadTask) {
    throw new Error("upload_task_missing");
  }
  await cloudConvert.tasks.upload(uploadTask, docxBytes, filename);

  job = await cloudConvert.jobs.wait(job.id);

  const exportTask = job.tasks.find(
    (task) => task.name === "export-pdf" && task.status === "finished",
  );
  const fileUrl = exportTask?.result?.files?.[0]?.url;
  if (!fileUrl) {
    throw new Error("export_url_missing");
  }

  const response = await fetch(fileUrl);
  if (!response.ok) {
    throw new Error(`download_failed_${response.status}`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

/**
 * Remaining CloudConvert conversion credits (source of truth for the "PDFs left
 * today" counter). Free tier resets to 10/day; `credits` is the live balance.
 * Returns `null` when PDF isn't configured so the UI can hide the counter.
 */
export async function getPdfConversionCredits(): Promise<{ credits: number } | { credits: null }> {
  const apiKey = process.env.CLOUDCONVERT_API_KEY;
  if (!apiKey) {
    return { credits: null };
  }

  try {
    const response = await fetch("https://api.cloudconvert.com/v2/users/me", {
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: "no-store",
    });
    if (!response.ok) {
      return { credits: null };
    }
    const payload = (await response.json()) as { data?: { credits?: number } };
    const credits = payload.data?.credits;
    return typeof credits === "number" ? { credits } : { credits: null };
  } catch {
    return { credits: null };
  }
}

type BuiltDocx =
  | { error: string }
  | {
      supabase: Awaited<ReturnType<typeof createClient>>;
      userId: string;
      docxBytes: Buffer;
      originalName: string;
      replacedCount: number;
    };

async function buildAdaptedDocx(
  changes: ApprovedResumeChange[],
  baseResumeId?: string,
): Promise<BuiltDocx> {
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
  const docxBytes = await zip.generateAsync({ type: "nodebuffer" });
  const originalName = baseResume.original_filename.replace(/\.docx$/i, "");

  return {
    supabase,
    userId: user.id,
    docxBytes,
    originalName,
    replacedCount,
  };
}
