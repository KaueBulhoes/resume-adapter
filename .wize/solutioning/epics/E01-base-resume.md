---
status: outline
owner: Tony Stark
---

# E01 - Base Resume Management

## Goal

Allow the user to upload, inspect, select, and delete one or more reusable PDF or DOCX
base resumes. Each resume is immutable; the user picks which one to adapt per application.
(Amended 2026-09-11 — see ADR-0001. Original scope was a single replaceable resume.)

## Stories to refine

- Upload and validate a base resume (with a user-facing label).
- Maintain multiple base resumes; mark one as default.
- Select which base resume to adapt for a given job.
- Show resume metadata and format.
- Delete a base resume (promoting a new default when the deleted one was default).

## Traceability

- Trigger-map rows: 1, 8
- PRD ACs: AC-E01-1 through AC-E01-4
- ADR: ADR-0001 (multiple base resumes)
