---
adr: 0001
title: Multiple base resumes per user
status: accepted
owner: Tony Stark
created: "2026-09-11"
supersedes: "architecture.md — single immutable base resume assumption"
migration: supabase/migrations/20260911000300_multiple_base_resumes.sql
---

# ADR-0001 — Multiple base resumes per user

## Status

Accepted (retroactive — implemented in commit `b37104e`, recorded via
`correct-course-2026-09-11.md`).

## Context

The original architecture and E01 modeled **one** reusable base resume per user:
`base_resumes` carried a `unique (user_id)` constraint, and the upload flow used
`upsert(onConflict: user_id)`, deleting the previous file on replacement. The
architecture's process pattern "Preserve the active base resume as immutable input"
was about not mutating a file mid-generation — not about cardinality.

Product need surfaced during use: applicants keep resumes in multiple languages/focuses
(e.g. Portuguese and English) and want to choose which one to adapt for a given job.
A single-slot model forced destructive replacement and lost the other variant.

## Decision

Allow **N base resumes per user**, each independently immutable, with one marked default.

Schema (`20260911000300`):
- Drop `base_resumes_user_id_key` (the `unique (user_id)` constraint).
- Add `label text not null` (user-facing name, backfilled from `original_filename`).
- Add `is_default boolean not null default false`.
- Partial unique index `base_resumes_user_default_idx` on `(user_id) where is_default`
  — guarantees at most one default per user.
- Index `(user_id, created_at desc)` for listing.

Application logic:
- `saveBaseResume` now `insert`s (no longer `upsert`) and does not delete siblings;
  the first resume for a user becomes default automatically.
- New actions `deleteBaseResume` and `setDefaultBaseResume`.
- The three adaptation-flow actions (`analyzeJobDescription`, `generateAdaptedDocx`,
  `createApplication`) accept an optional `baseResumeId`. When absent, they fall back to
  `is_default` then most-recent. This keeps a single selected resume consistent across
  analysis, DOCX generation, and the saved application.
- UI: `ResumeWorkspace` (client) holds the selected id in a radio selector and passes it
  to `JobAnalysisForm`.

## Consequences

Positive:
- Preserves the immutability principle (files never mutated in place; generated outputs
  remain separate records).
- Removes destructive replacement; variants coexist.
- Single-default invariant enforced at the database, not just the app.

Negative / risk:
- RLS policy on `base_resumes` was already `auth.uid() = user_id` scoped, so multi-row
  per user needs no policy change — verified against `20260911000100`.
- The `baseResumeId` must be threaded through every adaptation entry point; a missed call
  site would silently fall back to default. Mitigated by the fallback being deterministic
  and by Hawkeye coverage.
- Migration must be applied to production Supabase manually.

## Alternatives considered

- **Keep single resume, add a language column**: rejected — doesn't scale beyond two
  variants and conflates language with the file identity.
- **Separate table per variant**: rejected — over-engineered for the MVP; a labeled row
  per resume is sufficient.
