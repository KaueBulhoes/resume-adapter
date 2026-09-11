---
status: ready-for-prd
owner: Pepper Potts
created: 2026-09-11
---

# Brief - resume-adapter

## Vision

The user will maintain one complete source resume and quickly produce a truthful, role-specific resume from a job description, without manually rewriting the document for every application.

## Audience

- **Primary:** Job seeker applying to new roles who needs to tailor a resume efficiently and consistently.
- **Secondary:** None for the initial release.
- **Stakeholders:** The product owner and resume reviewers or recruiters who receive the generated resume.

## Success criteria

1. The user can provide a base resume as a PDF or DOCX.
2. The system stores one reusable base resume that the user can update when needed.
3. The user can paste a job description before creating an application record and receive a tailored resume that highlights relevant and adjacent experience for each prior role.
4. The user can export the tailored resume in the source format, PDF or DOCX, while preserving its visual structure and formatting as closely as possible.
5. The user receives a concise, human-sounding LinkedIn message with a simple call to action for the recruiter.
6. The user receives a concise email message that includes relevant context about the applicant and a simple call to action.
7. The user can review and edit the suggested resume changes and generated messages before exporting or copying them.
8. After reviewing and downloading the adapted resume, the user can save a lightweight application record with extracted job details, missing fields completed manually, notes, and submission date.
9. The user can complete a typical application preparation in minutes instead of manually rewriting the full resume and messages.
10. The generated resume and messages preserve the user's factual experience and do not invent employers, titles, dates, skills, achievements, or context.

## Non-goals

- Automating job discovery, job applications, or communication with employers.
- Sending emails or LinkedIn messages automatically on the user's behalf.
- Inventing qualifications or materially changing the user's professional history.
- Supporting multiple users, teams, or recruiter workflows in the initial release.
- Replacing the user's final review before an application is submitted.
- Recommending or automatically selecting resume templates based on the job description in the initial release.

## Constraints

- **Deadline:** None defined.
- **Budget:** None defined.
- **Compliance:** No specific requirement defined yet; resume and job-description data may contain personal information and must be handled accordingly.
- **Integrations:** PDF and DOCX import/export, plus an integrated AI agent for resume and application-message adaptation. Gemini API is the initial provider; Ollama is the local fallback.
- **Document format:** The MVP should preserve the input document's layout and visual identity, changing the text content without introducing a new template. DOCX is preferred when available because its text structure is easier to edit reliably. Future versions may recommend a template based on the job description.
- **Storage:** Use Supabase as the initial persistence layer for the reusable base resume and lightweight application history. The job description is analyzed before persistence; after review/download, the user can save extracted role name, company, recruiter email or name when available, a brief description, submission date, and notes. The full job description is not required to be stored. Data is retained until the user explicitly deletes it through the application interface, which must support deleting individual records and all stored data.
- **AI strategy:** Use a provider abstraction so the application can switch between Gemini API and Ollama without changing the resume-adaptation domain logic. The project will use a personal account and must not depend on employer-owned credentials.
- **Team:** Personal project for a single user.

## Open questions

- [ ] **(nice-to-know)** Should a future version support Google Docs import, export, or both? What authentication and sharing permissions would be acceptable? - _owner: Project owner_
- [x] **(blocker)** Which AI provider or deployment model should process resume and job-description data? Gemini API as the initial provider, with Ollama as a local fallback. - _owner: Project owner_
- [x] **(important)** Should the system preserve a fixed resume template, offer multiple templates, or choose formatting automatically? The MVP preserves the input PDF or DOCX format; future versions may recommend a template based on the job description. - _owner: Project owner_
- [x] **(important)** Should the user be able to review and accept suggested changes before generating the final document? Yes. Review and editing are required before final export or copying. - _owner: Project owner_
- [x] **(important)** How should the system handle unsupported or ambiguous requirements in a job description? The system must flag the requirement, explain the gap or ambiguity, and ask the user how to proceed before finalizing the resume or messages. - _owner: Project owner_
- [x] **(important)** Should generated resumes and source documents be stored persistently, and if so, for how long? Yes. Store the reusable base resume and application history in Supabase until the user explicitly deletes them through the application interface. Support deleting individual records and all stored data. Application records contain the role, company, recruiter email or name when available, brief job description, submission date, and generated-output references. - _owner: Project owner_
- [x] **(important)** Should the application be saved before or after adaptation? Analyze the job first; require review/download before saving the application, with extracted fields pre-filled and missing data completed by the user. - _owner: Project owner_
