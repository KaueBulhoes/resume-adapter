export type ExtractedExperience = {
  company: string;
  role: string | null;
  period: string | null;
};

export type ExperienceWithNotes = {
  company: string;
  role: string | null;
  period: string | null;
  notes: string[];
};

export const NOTE_MAX_LENGTH = 1000;
export const COMPANY_MAX_LENGTH = 200;

const LEGAL_SUFFIXES = new Set([
  "ltda",
  "sa",
  "s a",
  "me",
  "epp",
  "eireli",
  "inc",
  "llc",
  "ltd",
  "corp",
  "corporation",
  "gmbh",
  "co",
]);

/**
 * Normalized company name used to de-duplicate the same employer across
 * resumes (e.g. "Itaú Unibanco S.A." and "itau unibanco" → "itau unibanco").
 */
export function companyKey(name: string): string {
  let words = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);

  // Strip trailing legal suffixes ("S.A." becomes "s a" after punctuation removal).
  while (words.length > 1) {
    const lastTwo = words.slice(-2).join(" ");
    if (words.length > 2 && LEGAL_SUFFIXES.has(lastTwo)) {
      words = words.slice(0, -2);
    } else if (LEGAL_SUFFIXES.has(words[words.length - 1])) {
      words = words.slice(0, -1);
    } else {
      break;
    }
  }

  return words.join(" ");
}

/** Cleans raw model output, dropping entries without a usable company name. */
export function sanitizeExtracted(raw: unknown): ExtractedExperience[] {
  const list =
    raw && typeof raw === "object" && Array.isArray((raw as { experiences?: unknown }).experiences)
      ? (raw as { experiences: unknown[] }).experiences
      : [];

  const text = (value: unknown) =>
    typeof value === "string" && value.trim() ? value.trim() : null;

  return list.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const entry = item as Record<string, unknown>;
    const company = text(entry.company)?.slice(0, COMPANY_MAX_LENGTH);
    if (!company || !companyKey(company)) return [];
    return [{ company, role: text(entry.role), period: text(entry.period) }];
  });
}

/**
 * Returns only the extracted experiences whose company isn't already known,
 * de-duplicated among themselves (first occurrence wins).
 */
export function mergeExtracted(
  existingKeys: Iterable<string>,
  extracted: ExtractedExperience[],
): Array<ExtractedExperience & { companyKey: string }> {
  const seen = new Set(existingKeys);
  const result: Array<ExtractedExperience & { companyKey: string }> = [];

  for (const experience of extracted) {
    const key = companyKey(experience.company);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push({ ...experience, companyKey: key });
  }

  return result;
}

/**
 * Formats the user's notes for the adaptation prompt. Returns null when there
 * is nothing to add, so the prompt stays unchanged for users without notes.
 */
export function formatNotesForPrompt(experiences: ExperienceWithNotes[]): string | null {
  const blocks = experiences
    .map((experience) => {
      const notes = experience.notes.map((note) => note.trim()).filter(Boolean);
      if (!notes.length) return null;
      const details = [experience.role, experience.period].filter(Boolean).join(", ");
      const header = details ? `${experience.company} (${details})` : experience.company;
      return `${header}:\n${notes.map((note) => `- ${note}`).join("\n")}`;
    })
    .filter((block): block is string => block !== null);

  return blocks.length ? blocks.join("\n\n") : null;
}
