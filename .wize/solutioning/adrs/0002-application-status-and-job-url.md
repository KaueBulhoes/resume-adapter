---
adr: 0002
title: Application status lifecycle and job portal URL
status: accepted
owner: Tony Stark
created: "2026-09-11"
migration: supabase/migrations/20260911000400_application_status_and_job_url.sql
---

# ADR-0002 — Application status lifecycle and job portal URL

## Status

Accepted (retroactive — implemented in commit `b37104e`, recorded via
`correct-course-2026-09-11.md`).

## Context

E02 modeled applications as lightweight records (role, company, brief, date, optional
recruiter). There was no way to track where an application stood in its lifecycle, nor to
store the job posting URL (Gupy, Indeed, LinkedIn, Solides). Users asked to tag status and
to be nudged when an application had gone quiet.

## Decision

### Status axis

Add a domain state axis to `applications`, distinct from the existing `adaptation_status`
enum (which tracks AI processing, not the human application funnel).

Schema (`20260911000400`):
- New enum `public.application_status`:
  `sent | rejected | cancelled | in_stages | expired`.
- `applications.status application_status not null default 'sent'`.
- `applications.job_url text` (nullable).

Server action `updateApplicationStatus` validates the incoming value against the enum set
before writing, scoped by `id + user_id`, and revalidates the history and dashboard paths.

### Derived "stale" tag (NOT persisted)

The "+30 days without response" indicator is **computed at render time**, not stored:
`status === 'sent' && daysSince(submission_date) > 30`. This is deliberate — it is a
projection of two existing facts, so persisting it would create a denormalized value that
must be kept in sync (a cron job or trigger for something that a comparison computes for
free). `expired` remains a separate, user-chosen status.

### Job URL provenance

`job_url` is populated by the Gemini analysis when a URL appears in the job description
(prompt instructs "do not invent URLs"), and is editable by the user in the application
form. Validated as `http(s)://…` before persistence.

## Consequences

Positive:
- Status is a first-class, queryable column with a DB-enforced domain.
- The stale tag has zero write path and cannot drift.
- Clear separation between AI-processing state (`adaptation_status`) and human-funnel
  state (`application_status`).

Negative / risk:
- Adding an enum value later requires an `ALTER TYPE ... ADD VALUE` migration.
- The 30-day threshold is a magic constant in the client (`DAY_MS`, `> 30`); if it becomes
  configurable it should move server-side.
- Migration must be applied to production Supabase manually.

## Alternatives considered

- **Persist the stale flag with a scheduled job**: rejected — needless infrastructure for
  a derivable value.
- **Free-text status**: rejected — loses queryability and invites typos; enum enforces the
  contract.
- **Reuse `adaptation_status`**: rejected — conflates two unrelated lifecycles.
