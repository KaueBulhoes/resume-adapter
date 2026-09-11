---
status: ready-for-prd
owner: Pepper Potts
created: 2026-09-11
---

# Trigger Map - resume-adapter

## Actions

| #   | Action                                              | Trigger                                                                                                                                                 | Friction                                                                                                           | Business outcome                                                                                              | Signal                         | Evidence   |
| --- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- | ------------------------------ | ---------- |
| 1   | Upload or update the reusable base resume           | The user wants to stop rebuilding the same professional history for every application.                                                                  | The current process requires finding, editing, and rechecking a resume file each time.                             | Reduces repeated setup work and creates a reliable source of truth for future applications.                   | `base_resume_saved`            | hypothesis |
| 2   | Record a target job and its description             | The user finds a relevant opportunity and wants to prepare an application before the opportunity goes cold.                                             | Job details are scattered across job boards, messages, and notes, making it easy to lose context.                  | Creates a traceable application record and preserves the minimum context needed for adaptation.               | `application_created`          | hypothesis |
| 3   | Generate a tailored resume and application messages | The user wants to present relevant experience quickly without manually translating the job requirements into every resume section and message.          | Manual tailoring is slow, repetitive, and difficult to do consistently.                                            | Shortens application preparation time while improving relevance and consistency of the submitted materials.   | `adaptation_generated`         | hypothesis |
| 4   | Resolve flagged gaps or ambiguous requirements      | The user sees that a requirement may be missing, unclear, or only partially supported by their experience and wants control over how it is represented. | A fully automatic rewrite can overstate experience or force the user to discover inaccuracies only after export.   | Reduces factual and credibility risk in generated application materials.                                      | `adaptation_decision_recorded` | hypothesis |
| 5   | Review and edit the proposed outputs                | The user wants confidence that the resume and messages sound like them before contacting a recruiter.                                                   | AI-generated content may have an incorrect emphasis, tone, or detail even when the underlying facts are available. | Improves user trust and increases the chance that exported materials are accurate and usable.                 | `outputs_approved`             | hypothesis |
| 6   | Export the adapted resume and copy the messages     | The user is ready to apply and needs materials in a form they can submit immediately.                                                                   | Reformatting or manually copying content introduces last-minute work and transcription errors.                     | Completes the application-preparation workflow with usable PDF/DOCX output and ready-to-send text.            | `application_outputs_exported` | hypothesis |
| 7   | Save and revisit the application history            | The user wants to remember where they applied and reuse or inspect previous application materials.                                                      | Without a history, applications, recruiter details, dates, and generated files are easy to forget or duplicate.    | Enables personal follow-up and makes the product useful across repeated applications rather than one-off use. | `application_history_viewed`   | hypothesis |
| 8   | Delete stored resume or application data            | The user wants control over personal and professional information stored by the system.                                                                 | Persistent storage creates privacy concerns if deletion is difficult or unclear.                                   | Reduces privacy risk and reinforces user control over retained data.                                          | `stored_data_deleted`          | hypothesis |

## Coverage of brief success criteria

- **Criterion 1** (provide a base resume as PDF or DOCX) -> covered by row 1 (`base_resume_saved`).
- **Criterion 2** (store one reusable base resume) -> covered by row 1 (`base_resume_saved`).
- **Criterion 3** (adapt the resume to a job description) -> covered by rows 2 and 3 (`application_created`, `adaptation_generated`).
- **Criterion 4** (export in the source format while preserving structure) -> covered by row 6 (`application_outputs_exported`).
- **Criterion 5** (generate a concise LinkedIn message) -> covered by row 3 (`adaptation_generated`) and row 5 (`outputs_approved`).
- **Criterion 6** (generate a concise contextual email) -> covered by row 3 (`adaptation_generated`) and row 5 (`outputs_approved`).
- **Criterion 7** (review and edit outputs) -> covered by row 5 (`outputs_approved`).
- **Criterion 8** (store application history) -> covered by rows 2 and 7 (`application_created`, `application_history_viewed`).
- **Criterion 9** (prepare an application in minutes) -> covered by rows 1, 3, and 6 (`base_resume_saved`, `adaptation_generated`, `application_outputs_exported`).
- **Criterion 10** (preserve factual experience and avoid invention) -> covered by rows 4 and 5 (`adaptation_decision_recorded`, `outputs_approved`).

## Product implication

The PRD should treat user control as a primary workflow requirement: the AI may propose changes, but the user must resolve flagged gaps and approve the final resume and messages before export or copying.
