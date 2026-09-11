---
type: correct-course
owner: Maria Hill
created: "2026-09-11"
status: accepted
triggered_by: "Off-plan feature delivery during Copilot->Kiro migration"
---

# Correct Course - Application History & Base Resume Enhancements

## Why this record exists

Between the last Wize checkpoint (Solutioning: architecture + 6 epics, no stories, no
active sprint) and now, four blocks of user-facing features were implemented and shipped
directly to code (commit `b37104e`) **without passing through the Wize lifecycle** — no
stories, no TEA design/gate, no ADR for two schema migrations, and no `.wize/` trail.

The work is functionally validated (lint + build green, user confirms the app works in
production) but was untraceable inside the kit. This record realigns the plan with reality
and hands the follow-up to Tony (ADRs) and Hawkeye (tests).

## What was delivered off-plan

| # | Delivery | Epic touched | Schema change |
|---|----------|--------------|---------------|
| 1 | Application history: accordion + table views, back button, per-application resume link, company + recruiter/destination columns | E02 | none |
| 2 | Multiple base resumes per user (radio selector, labels, default), replacing single-resume model | E01 | migration `20260911000300` |
| 3 | Application status tags (sent/rejected/cancelled/in_stages/expired, editable) + automatic "+30 days no response" tag + job portal URL (AI-extracted or manual) | E02 | migration `20260911000400` |
| 4 | UX fixes: smooth accordion (no layout jump), disabled textarea resize handles | E02 | none |

## Scope deviation (the important one)

**E01 and the architecture specified a SINGLE, replaceable, immutable base resume.**
- Architecture: "Preserve the active base resume as immutable input"; "Replace the active base resume".
- E01 goal: "upload, replace, inspect, and delete **one** reusable PDF or DOCX base resume".
- Original schema: `base_resumes` had `unique (user_id)`.

**Delivered instead: MULTIPLE base resumes per user, user-selected per adaptation.**

This is a genuine product scope change, not just an implementation detail. Rationale
accepted: users maintain resumes in different languages/focuses (e.g. PT and EN) and want
to choose which one to adapt per job. The immutability principle is preserved (base
resumes are still never mutated in place; generated outputs are separate), only the
cardinality changed from 1 to N.

## Decision

1. **Accept** all four deliveries into the plan as retroactively-scoped work.
2. **Amend E01** goal from "one reusable base resume" to "one or more base resumes,
   user-selected per adaptation, each immutable".
3. **Amend E02** to include application status lifecycle and the job portal URL.
4. **Require** Tony to record ADRs for the two schema migrations (cardinality change is
   architectural; status enum defines a new domain state axis).
5. **Require** Hawkeye to stand up a test framework (project has none) and cover the new
   logic — status validation, the +30-day derived tag, and the status enum — since the
   architecture's enforcement rule "Add or update tests when changing a domain workflow"
   was not met at delivery time.

## Follow-up owners

- Tony Stark -> `.wize/solutioning/adrs/` (this session)
- Hawkeye -> test framework + coverage of new flows (this session)
- Peggy Carter -> fold into changelog at next release

## Residual risk

- Migrations `20260911000300` and `20260911000400` must be applied to the production
  Supabase database; they do not run automatically on Vercel deploy. Until applied,
  production queries on `label`, `is_default`, `status`, `job_url` will fail.
- No automated tests existed at delivery; regression risk was carried by lint + build +
  manual verification only. Addressed by the Hawkeye follow-up below.
