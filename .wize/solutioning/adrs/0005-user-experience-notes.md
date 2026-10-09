# ADR-0005: User-supplied experience notes feed the adaptation

- Status: accepted
- Date: 2026-10-09
- Deciders: kaueb (owner), Wizer

## Context

Base resumes rarely capture everything a person did at each employer: metrics,
systems built, time reductions, research. The adaptation prompt forbids inventing
achievements (brief criterion 10, PRD AC-E03-2), so anything not written in the
resume could never reach a suggestion, even when it is true.

The PRD's out-of-scope list excludes "automatic claims about qualifications not
supported by the base resume **or user decisions**". Facts the user writes down
themselves are a user decision, not an automatic claim.

## Decision

1. Add a user-level **Experiências** area (`/home/experiencias`) backed by two
   tables: `experiences` (one row per company, de-duplicated across resumes by a
   normalized `company_key`) and `experience_notes` (free-form topics per
   company, max 1000 chars).
2. Companies are extracted by Gemini (`extractExperiencesWithGemini`) right after
   a base resume upload (via `after()`, non-blocking) and on demand from the
   page. Extraction only **inserts** new companies; it never overwrites or
   deletes what the user edited. Users can also add companies manually.
3. Experiences are **not** tied to `base_resumes`: deleting a resume keeps the
   notes, and a PT and an EN resume share the same companies.
4. On job analysis, notes are sent to the prompt as "FATOS ADICIONAIS
   CONFIRMADOS PELO USUÁRIO", with rules: use a fact only for bullets of the
   same company, only to enrich **existing** bullets (`currentText` stays a
   literal copy of the resume), never create new bullets. Users without notes
   get the exact previous prompt.

## Consequences

- The "do not invent" rule now reads "do not invent beyond the resume **and the
  user's confirmed notes**".
- New bullets from notes are out of scope: DOCX export only replaces existing
  text. Revisit if users ask for it.
- One extra Gemini call per upload, plus one per resume when syncing manually.
- Migration `20261009000100_experiences.sql` must be applied manually to the
  production Supabase project before deploy.
