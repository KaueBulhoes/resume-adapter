import type { SupabaseClient } from "@supabase/supabase-js";

import { extractExperiencesWithGemini } from "@/lib/ai/gemini";
import { extractDocumentText } from "@/lib/documents/extract-text";
import { mergeExtracted } from "@/lib/experiences/normalize";

/**
 * Extracts the companies from one resume and inserts the ones the user doesn't
 * have yet. Never updates or deletes existing experiences (the user may have
 * edited them). Returns how many experiences were added.
 */
export async function importExperiencesFromResume(
  supabase: SupabaseClient,
  userId: string,
  resume: { bytes: Uint8Array; mimeType: string },
): Promise<number> {
  const resumeText = await extractDocumentText(resume.bytes, resume.mimeType);
  if (!resumeText) return 0;

  const extracted = await extractExperiencesWithGemini(resumeText);
  if (!extracted.length) return 0;

  const { data: existing, error: loadError } = await supabase
    .from("experiences")
    .select("company_key")
    .eq("user_id", userId);

  if (loadError) throw new Error("experiences_load_failed");

  const toInsert = mergeExtracted(
    (existing ?? []).map((row) => row.company_key as string),
    extracted,
  );
  if (!toInsert.length) return 0;

  const { error: insertError } = await supabase.from("experiences").upsert(
    toInsert.map((experience) => ({
      user_id: userId,
      company: experience.company,
      company_key: experience.companyKey,
      role: experience.role,
      period: experience.period,
    })),
    { onConflict: "user_id,company_key", ignoreDuplicates: true },
  );

  if (insertError) throw new Error("experiences_insert_failed");
  return toInsert.length;
}
