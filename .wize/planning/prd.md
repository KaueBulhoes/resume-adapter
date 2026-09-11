---
status: validated
owner: Maria Hill
created: 2026-09-11
---

# PRD - resume-adapter

## Product summary

A personal application-preparation tool that stores one reusable base resume, analyzes a target job description, proposes factual adaptations, and produces a reviewed resume plus concise LinkedIn and email messages. The user remains the final decision-maker before any output is exported or copied.

## Goals

1. Reduce the user's manual resume-tailoring work so a typical application package can be prepared in minutes during MVP validation (signal: `application_outputs_exported`; trigger-map rows 1, 3, and 6).
2. Produce a role-specific resume that highlights relevant and adjacent experience without inventing professional facts (signal: `outputs_approved`; trigger-map rows 3, 4, and 5).
3. Preserve the source document's visual structure by returning an adapted PDF or DOCX in the source format whenever technically possible (signal: `application_outputs_exported`; trigger-map row 6).
4. Provide concise, human-sounding LinkedIn and email messages that the user can review and copy with the application package (signal: `outputs_approved`; trigger-map rows 3 and 5).
5. Give the user persistent, explicit control over the stored base resume and application history, including deletion (signals: `base_resume_saved`, `application_history_viewed`, `stored_data_deleted`; trigger-map rows 1, 7, and 8).

## Scope

### In scope

- **Base resume management:** Upload, replace, view metadata for, and delete one reusable PDF or DOCX base resume.
- **Job intake and analysis:** Accept a raw job description before creating an application record; extract role, company, recruiter contact, a concise description, requirements, and missing fields.
- **Application tracking:** After review/download, save and revisit a lightweight application record containing extracted or user-completed role name, company, recruiter name or email when available, brief job description, submission date, notes, and generated-output references.
- **AI adaptation:** Generate proposed resume text changes and draft a concise LinkedIn message and contextual email using Gemini API initially, with an Ollama-compatible provider abstraction.
- **Human review:** Show proposed changes and messages in an editable review experience; require user approval or edits before export or copying.
- **Document output:** Generate an adapted document in the source format, PDF or DOCX, preserving the source layout and visual identity as closely as possible.
- **Message output:** Display copyable LinkedIn and email drafts; do not send them automatically.
- **Persistence and deletion:** Store the base resume and reviewed/generated outputs in Supabase; persist an application record only after the user reviews/downloads the package and confirms the final fields. Support deleting individual records and all stored data.

### Out of scope

- Automatic job discovery, application submission, email sending, or LinkedIn sending; the user must perform the external action.
- Google Docs import or export; deferred until the document workflow is validated.
- Multiple resume templates or automatic template recommendations; the MVP preserves the source format.
- Multi-user accounts, team collaboration, recruiter workflows, or role-based administration.
- Automatic claims about qualifications not supported by the base resume or user decisions.
- Persisting a job or application record before the adaptation review/download step.
- Full-text archival of every job description; the application stores only the brief description defined in the application record.

## Backbone (coarse stories)

- **E01:** As a job seeker, I want to save one reusable base resume, so that I do not re-upload or rebuild my professional history for every application.
- **E02:** As a job seeker, I want to paste a target job before saving it, so that the system can extract its details and pre-fill the final application record.
- **E03:** As a job seeker, I want the system to analyze a job description against my base resume, so that relevant and adjacent experience is surfaced quickly.
- **E04:** As a job seeker, I want to resolve flagged gaps and review editable suggestions, so that the final materials remain truthful and sound like me.
- **E05:** As a job seeker, I want to export the adapted resume and copy the messages, so that I can complete the external application myself.
- **E06:** As a job seeker, I want to view and delete stored data, so that I retain control over my professional information.

## Acceptance criteria

### E01 - Base resume management

- **AC-E01-1:** Given no base resume exists, when the user uploads a PDF or DOCX, then the system validates the file type, stores the file, and marks it as the active base resume.
- **AC-E01-2:** Given an active base resume exists, when the user uploads a replacement PDF or DOCX, then the new file becomes active and the previous file is no longer used for new adaptations.
- **AC-E01-3:** Given an unsupported or unreadable document, when the user uploads it, then the system explains the failure and does not mark it as the active base resume.
- **AC-E01-4:** Given an active base resume exists, when the user deletes it, then it is removed from future adaptation inputs and the interface confirms that no active base resume remains.

### E02 - Application tracking

- **AC-E02-1:** Given an authenticated user has an active base resume, when they paste a job description, then the system analyzes it without creating an application record.
- **AC-E02-2:** Given analysis returns job details, when the user opens the review step, then role name, company, recruiter contact, concise description, requirements, and missing fields are displayed for review.
- **AC-E02-3:** Given company or recruiter details are unavailable, when the user reaches the save step, then those fields are editable and optional, while the user can add general notes.
- **AC-E02-4:** Given the user has reviewed or downloaded the adapted package, when they confirms the final fields, then the system creates the application record.
- **AC-E02-5:** Given an application record exists, when the user opens it, then the system displays its role, company, recruiter detail when present, brief description, notes, submission date, and linked generated outputs.

### E03 - Job analysis and adaptation

- **AC-E03-1:** Given an active base resume and a job description, when the user requests adaptation, then the system returns proposed changes that connect job requirements to specific resume experience or mark the requirement as unsupported or ambiguous.
- **AC-E03-2:** Given a requirement has no supported evidence in the base resume, when the system presents the result, then it does not create a new employer, title, date, skill, achievement, or qualification as fact.
- **AC-E03-3:** Given Gemini API is unavailable, when adaptation is requested and Ollama is configured, then the system can route the request through the provider abstraction or clearly report that no provider is available.
- **AC-E03-4:** Given adaptation is in progress, when the provider fails, then the system preserves the original base resume and reports an actionable failure without creating a misleading final output.

### E04 - User decisions and review

- **AC-E04-1:** Given the system flags an unsupported or ambiguous requirement, when the user reviews it, then the interface explains the gap and offers an explicit decision path before finalization.
- **AC-E04-2:** Given proposed resume text or message drafts exist, when the user edits them, then the edited content is retained in the pending application output.
- **AC-E04-3:** Given proposed outputs exist, when the user has not approved them, then export and copy actions are unavailable or clearly marked as not final.
- **AC-E04-4:** Given the user approves the reviewed outputs, when approval is recorded, then export and copy actions become available and the system emits `outputs_approved`.

### E05 - Output and external application preparation

- **AC-E05-1:** Given approved adaptations and a PDF source, when the user exports the resume, then the system produces a PDF that preserves the source layout and visual identity as closely as possible.
- **AC-E05-2:** Given approved adaptations and a DOCX source, when the user exports the resume, then the system produces a DOCX that preserves the source document structure and formatting as closely as possible.
- **AC-E05-3:** Given approved messages, when the user selects LinkedIn or email, then the system displays the corresponding concise draft in a copyable form.
- **AC-E05-4:** Given a generated output is exported or copied, when the operation succeeds, then the application record references the output and emits `application_outputs_exported`.
- **AC-E05-5:** Given the system cannot preserve the source layout reliably, when export is requested, then it warns the user and requires review rather than silently presenting the result as unchanged.

### E06 - Storage, history, and deletion

- **AC-E06-1:** Given stored base-resume or application data exists, when the user opens the history or resume area, then the system lists the stored records and available generated-output references.
- **AC-E06-2:** Given a stored record exists, when the user requests deletion and confirms it, then the record and associated stored files are deleted and no longer appear in the interface.
- **AC-E06-3:** Given stored data exists, when the user chooses delete all, then the system requires confirmation, deletes all stored resume and application data, and shows an empty state.
- **AC-E06-4:** Given a deletion operation fails, when the user receives the result, then the system reports the failure and does not claim the data was deleted.

## Constraints

- Personal project for one user; no employer-owned credentials.
- No deadline or fixed budget defined.
- Resume and recruiter data are personal information and require private storage and protected credentials.
- Gemini API is the initial provider; Ollama is the local fallback behind a provider abstraction.
- Supabase is the initial persistence layer.
- PDF and DOCX are the supported document formats; Google Docs is deferred.
- The user must approve content before export or copying, and external communication remains manual.
- TEA gates are advisory during the initial development cycle, as configured in `.wize/config/tea.toml`.

## Assumptions

- **Assumption:** The user can provide a text-readable PDF or DOCX in the MVP. **Verification:** Test representative files during technical solutioning and define an explicit fallback for scanned PDFs.
- **Assumption:** Supabase Storage and database policies can isolate the single user's documents and records. **Verification:** Confirm the data model and access policies during architecture design.
- **Assumption:** The selected Gemini API access is available through a personal account within acceptable free-tier limits. **Verification:** Validate API key creation, model access, quotas, and failure behavior before implementation.
- **Assumption:** Source-format preservation is more reliable for DOCX than PDF. **Verification:** Prototype both conversion paths with representative documents before committing to the export implementation.

## Dependencies

- Supabase project, database schema, file storage, and access policies.
- Gemini API credentials or Ollama installation/configuration.
- PDF and DOCX parsing and generation libraries selected during architecture.
- A review interface capable of presenting editable text and flagged decisions.

## NFR pointer

See `.wize/planning/nfr-principles.md` when Fury defines the project NFR baseline. Project-specific tightening: stored resume and recruiter data must remain private, destructive actions must be explicit, and the system must never claim a failed export or deletion succeeded.

## Open questions

- [ ] **(important)** What authentication mechanism should protect the single-user Supabase data: application login, magic link, or a local-only development mode? - _owner: Project owner, by 2026-09-18_
- [ ] **(important)** Which Gemini model and free-tier quota are acceptable for resume analysis and generation? - _owner: Project owner, by 2026-09-18_
- [ ] **(important)** What is the minimum acceptable fidelity for PDF text replacement, especially for scanned or complex PDFs? - _owner: Project owner, by 2026-09-18_

## Validation log - 2026-09-11

**Status:** validated

**Signatories**

- Maria Hill (PM) - concerns: none after checklist review.
- Pepper Potts (Analyst) - concerns: none; goals are traced to the Trigger Map.
- Mantis (UX) - concerns: none; implied review, history, deletion, and export screens are addressable in UX.
- Fury (Solution Strategy) - concerns: none; NFR pointer and privacy constraints are present.
- Hawkeye (TEA) - preview: gates are advisory, with observable ACs covering the primary risk areas.

**Notes**

- Open questions remain important decisions for architecture and implementation, not blockers to the validated product scope.
- PDF layout fidelity and scanned-document handling require a technical prototype during solutioning.
