---
status: draft
owner: Tony Stark
created: "2026-09-11"
stepsCompleted: [1, 2, 3, 4, 5, 6]
inputDocuments:
  - .wize/planning/brief.md
  - .wize/planning/prd.md
  - .wize/planning/ux/trigger-map.md
  - .wize/planning/ux/ux-scenarios.md
  - .wize/planning/tech-vision.md
---

# Architecture - resume-adapter

## Summary

{{One paragraph: stack family, runtime, primary data store, deploy target. The frame.}}

## Project Context Analysis

### Requirements Overview

**Functional Requirements:**

- Manage one reusable PDF or DOCX base resume.
- Create and revisit lightweight application records.
- Analyze a job description against resume evidence and propose factual adaptations.
- Flag unsupported or ambiguous requirements for an explicit user decision.
- Edit and approve resume changes and LinkedIn/email drafts before export or copying.
- Export the adapted resume in the source format and persist or delete related records and files.

**Non-Functional Requirements:**

- Resume and recruiter data must remain private behind authenticated access and row-level security.
- The base resume must not be overwritten by failed or partial processing.
- AI claims must be traceable to source evidence or explicit user decisions.
- Export and deletion operations must report their actual outcome.
- Provider credentials must stay outside source control, and provider-specific logic must remain replaceable.

### Scale & Complexity

- Primary domain: authenticated web application with document and AI processing.
- Complexity level: medium for the MVP.
- Architectural components: web UI, application service, document processor, AI provider boundary, Supabase persistence/storage, and export service.
- Real-time, offline, multi-tenant, and high-volume requirements are not part of the MVP.

### Technical Constraints & Dependencies

- PDF and DOCX parsing/generation libraries are required; scanned or complex PDFs may need a fidelity warning.
- Gemini API access and Ollama configuration are external provider dependencies.
- Supabase Auth, Postgres, Storage, and RLS are required for persistence.
- Processing must use a Node-capable server runtime rather than an edge-only path.

### Cross-Cutting Concerns Identified

- Privacy and secret management across UI, server, storage, and providers.
- Provenance and validation of every AI-generated claim.
- Idempotency and failure reporting for generation, export, and deletion.
- Versioning of source and generated documents without mutating the active base resume.
- Consistent audit metadata for application records and generated outputs.

## Starter Template Evaluation

### Primary Technology Domain

Authenticated full-stack web application with server-side document and AI processing.

### Starter Options Considered

1. **Next.js standard starter with manual Supabase setup** - Provides a clean TypeScript/App Router foundation, but requires manually establishing Supabase SSR clients, cookie-based authentication, and route protection.
2. **Official Supabase `with-supabase` starter** - Provides Next.js App Router, TypeScript, Tailwind CSS, cookie-based Supabase Auth, and browser/server Supabase clients. It matches the selected stack family and reduces setup risk for the protected single-user workspace.

### Selected Starter: Official Supabase `with-supabase`

**Rationale:** The project already chose Next.js-class fullstack and Supabase. The official starter establishes the authentication and server/client boundaries required by the PRD while leaving document processing, AI providers, and domain modules available for focused implementation.

**Initialization Command:**

```bash
npx create-next-app@latest resume-adapter -e with-supabase
```

**Architectural Decisions Provided by Starter:**

- Language and runtime: TypeScript with Next.js App Router.
- Styling solution: Tailwind CSS.
- Authentication: Supabase Auth with cookie-based server-side sessions.
- Data clients: Separate Supabase browser and server clients.
- Route organization: App Router conventions with server-first rendering.
- Development experience: ESLint, TypeScript, and current Next.js defaults.

## Core Architectural Decisions

### Decision Priority Analysis

**Critical Decisions (block implementation):**

- Supabase Postgres and private Storage data boundaries.
- RLS and authenticated access for every persisted record and file.
- Provider interface separating adaptation logic from Gemini and Ollama.
- Immutable base-resume handling and versioned generated outputs.
- Server-side document processing and export.

**Important Decisions (shape architecture):**

- SQL migrations and schema validation are versioned with the application.
- Internal Next.js Route Handlers/server actions are the API boundary.
- Server Components are the default UI model; interactive review uses Client Components.
- Vercel hosts the application and Supabase hosts persistence and authentication.
- Operational logs exclude resume, job-description, recruiter, and generated-message contents.

**Deferred Decisions (post-MVP):**

- Caching and background job queues, until generation duration or concurrent usage requires them.
- Google Docs integration, multiple templates, automatic sending, and multi-user collaboration.

### Data Architecture

- **Decision:** Supabase Postgres is the system of record; Supabase Storage holds private source and generated documents.
- **Modeling:** Relational tables represent the base resume, applications, generated outputs, and adaptation decisions; Storage paths are referenced by database records.
- **Validation:** Request payloads and persisted domain inputs use shared TypeScript schemas; database constraints enforce required fields and ownership.
- **Migrations:** Schema changes are SQL migrations committed to the repository and applied through the Supabase migration workflow.
- **Caching:** No application cache in the MVP; sensitive generated content remains authoritative in the database/storage records.
- **Affects:** E01, E02, E05, E06. **Provided by starter:** Partially; Supabase clients are provided, domain schema is not.

### Authentication & Security

- **Decision:** Supabase Auth protects the workspace; begin with email-based authentication and allow the exact UX variant (magic link or password) to be selected during implementation.
- **Authorization:** Every table has ownership columns and RLS policies; storage objects use private buckets and user-scoped paths.
- **Server boundary:** Privileged operations run server-side; the service-role key is never sent to the browser.
- **File access:** The application creates short-lived signed URLs or streams files through an authorized server operation.
- **Secrets:** Provider keys and Supabase secrets are environment variables and are never logged or committed.
- **Affects:** All epics, especially E01, E03, E05, and E06. **Provided by starter:** Supabase Auth client/session foundation.

### API & Communication Patterns

- **Decision:** Use internal Next.js Route Handlers and server actions rather than a separate API service for the MVP.
- **Contracts:** Normalize adaptation requests and results around provider-neutral domain types; return stable error codes and actionable messages.
- **Provider boundary:** `AIProvider`-style interface accepts structured resume/job inputs and returns proposed changes, flags, and message drafts; Gemini and Ollama implement the boundary.
- **Failure handling:** A failed provider, export, or deletion operation returns failure state and never creates or claims a final output.
- **Rate limiting:** Apply per-user generation throttling before provider calls; defer distributed rate limiting until multi-user scope exists.
- **Affects:** E03, E04, E05, E06. **Provided by starter:** Route and server runtime primitives only.

### Frontend Architecture

- **Decision:** Use App Router and Server Components by default; use Client Components for upload progress, editable review, flagged decisions, confirmations, and copy/export interactions.
- **State:** Keep state local to each workflow; server data is revalidated after mutations rather than mirrored in a global store.
- **Routes:** Organize around protected areas for base resume, applications, application review, and settings/data deletion.
- **Performance:** Stream or progressively reveal non-sensitive status where useful; avoid loading document bytes into the initial page payload.
- **Affects:** E01 through E06. **Provided by starter:** App Router, TypeScript, Tailwind, and server/client Supabase boundaries.

### Infrastructure & Deployment

- **Hosting:** Deploy the Next.js application to Vercel and use a managed Supabase project for Auth, Postgres, and Storage.
- **CI/CD:** GitHub Actions runs typecheck, lint, unit tests, and build on pull requests; deployment is triggered only after checks pass.
- **Configuration:** Separate local, preview, and production environment variables; keep `.env*` files out of Git.
- **Observability:** Structured server logs contain request IDs, operation type, status, and duration, but never document or message contents.
- **Scaling:** Start synchronous for a single-user workflow; introduce background processing when document conversion or AI generation exceeds interactive request limits.
- **Affects:** All epics. **Provided by starter:** Basic local scripts and Next.js build pipeline only.

### Decision Impact Analysis

**Implementation Sequence:**

1. Establish Supabase schema, private buckets, Auth session handling, RLS, and environment configuration.
2. Implement base resume upload/replacement/deletion and application record persistence.
3. Define provider-neutral adaptation contracts and add Gemini/Ollama adapters.
4. Add document extraction, adaptation orchestration, flagged decisions, and review editing.
5. Add source-format export, copyable messages, output references, and truthful failure states.
6. Add history views, delete-one/delete-all flows, and operational validation.

**Cross-Component Dependencies:**

- RLS and ownership rules must exist before UI mutations or Storage paths are exposed.
- The provider-neutral contract must exist before Gemini or Ollama is wired into adaptation.
- Parsed document structure must exist before review editing and source-format export can be reliable.
- Approval state gates both export and copy actions.
- Output references depend on successful Storage writes and application record updates.

## Implementation Patterns & Consistency Rules

### Naming Patterns

- Database tables and columns use plural `snake_case`, for example `base_resumes`, `application_records`, and `generated_outputs`.
- TypeScript variables, functions, and API fields use `camelCase`.
- React components and files representing components use `PascalCase`; utility files use descriptive `kebab-case` or established framework conventions consistently.
- Routes use plural resource names, for example `/applications` and `/applications/[id]/review`.
- Domain events use `snake_case` past-tense names, for example `adaptation_generated` and `stored_data_deleted`.

### Structure Patterns

- `app/` contains route entry points and layouts only.
- `components/` contains reusable presentational UI; it does not call Supabase or AI providers directly.
- `features/` contains user-facing domain workflows and their server actions.
- `lib/supabase/` contains browser/server clients and persistence helpers.
- `lib/ai/` contains the provider-neutral contract and Gemini/Ollama adapters.
- `lib/documents/` contains parsing, structured document representation, transformation, fidelity checks, and export.
- `lib/validation/` contains shared input and output schemas.
- `supabase/migrations/` contains committed SQL migrations.
- Tests live next to focused modules or in `tests/` when they cover multiple boundaries.

### Format Patterns

- API payloads use `camelCase`; database persistence uses `snake_case`.
- Persisted timestamps use ISO 8601 UTC.
- Errors use `{ code, message, details? }`; `details` must not include document contents or secrets.
- Domain workflow states are explicit: `pending`, `processing`, `needs_review`, `approved`, `completed`, and `failed`.
- File references contain storage path, media type, size, checksum, and creation timestamp; document bytes are not embedded in ordinary API responses.

### Communication Patterns

- Server actions and route handlers return typed results rather than throwing user-facing strings.
- Mutations revalidate the affected server-rendered data instead of maintaining a second global client cache.
- Logs include request ID, operation name, actor ID, status, duration, and safe error code only.
- Logs never include resume text, job descriptions, recruiter contact details, generated messages, provider prompts, or secrets.
- Adaptation results include evidence references and flagged decisions so review can explain why a suggestion was made.

### Process Patterns

- Validate payloads at the application boundary and validate ownership before every read or mutation.
- Preserve the active base resume as immutable input during generation; write generated files to separate output records.
- Use explicit loading and failure states for upload, generation, review, export, and deletion.
- Retry only transient provider or storage failures with bounded attempts; never retry a user decision automatically.
- Require `approved` state before enabling export or copy actions.
- Make deletion operations idempotent and require explicit confirmation in the UI.

### Enforcement Guidelines

**All AI agents MUST:**

- Keep provider, Supabase, and document-library calls behind their owning module boundaries.
- Add or update tests when changing a domain workflow or state transition.
- Preserve source files and avoid destructive in-place transformations.
- Use typed schemas and stable error codes at external boundaries.
- Treat document and recruiter data as sensitive in code, tests, logs, and fixtures.

### Pattern Examples

**Good:** A review page invokes a feature server action, which validates the request, loads authorized records, calls the provider interface, persists a structured result, and returns a safe typed response.

**Anti-patterns:** A React component imports the Gemini SDK; a route trusts a client-supplied `userId`; a parser overwrites the base resume; or a logger records the generated email body.

## Stack

- Language:
- Front-end:
- Back-end:
- DB:
- Auth:
- Hosting:
- Observability:
- Test:

## Components

| Component | Responsibility | Boundary |
| --------- | -------------- | -------- |

## Data model

## Sequences

## Cross-cutting concerns

## NFR check

## ADRs

See `.wize/solutioning/adrs/`.

- ADR-0001 — Multiple base resumes per user (amends single-resume assumption).
- ADR-0002 — Application status lifecycle and job portal URL.
- ADR-0003 — Auth routing, root redirect, and session storage model.

## Project Structure & Boundaries

### Complete Project Directory Structure

```text
app/
  (auth)/
    login/
    auth/callback/
  (protected)/
    resume/
    applications/
    applications/[id]/
    applications/[id]/review/
    settings/data/
  api/
    adaptations/
    exports/
    files/
  layout.tsx
  page.tsx
components/
  ui/
  resume/
  applications/
  review/
  files/
features/
  base-resume/
  applications/
  adaptation/
  review/
  export/
  data-management/
lib/
  ai/
    provider.ts
    gemini.ts
    ollama.ts
  documents/
    pdf/
    docx/
    extraction/
    transformation/
    export/
  supabase/
    browser.ts
    server.ts
    storage.ts
  validation/
  errors/
  logging/
supabase/
  migrations/
  seed.sql
tests/
  features/
  integration/
  documents/
  ai/
public/
.env.example
next.config.ts
package.json
tsconfig.json
```

### Architectural Boundaries

- `app/` owns routing, layouts, and request entry points; it delegates business behavior to `features/`.
- `components/` owns presentation and user interaction; it does not call Supabase or AI SDKs directly.
- `features/` owns workflow orchestration, state transitions, authorization checks, and application-facing server actions.
- `lib/ai/` owns the provider-neutral contract and provider adapters; it does not persist domain records or render UI.
- `lib/documents/` owns extraction, structured document representation, transformation, fidelity checks, and export; it does not decide user permissions.
- `lib/supabase/` owns authenticated database and Storage access helpers; RLS remains the final authorization boundary.
- `supabase/` owns schema, constraints, indexes, Storage policies, and RLS migrations.
- `tests/` may cross boundaries only in integration tests; unit tests should replace external providers with deterministic fakes.

### Requirements to Structure Mapping

**Epic E01 - Base Resume Management**

- Components: `components/resume/`, `components/files/`
- Feature services: `features/base-resume/`
- Routes: `app/(protected)/resume/`, `app/api/files/`
- Persistence: `supabase/migrations/`, `lib/supabase/storage.ts`
- Tests: `tests/features/base-resume/`, `tests/documents/`

**Epic E02 - Application Tracking**

- Components: `components/applications/`
- Feature services: `features/applications/`
- Routes: `app/(protected)/applications/`, `app/(protected)/applications/[id]/`
- Persistence: `supabase/migrations/`
- Tests: `tests/features/applications/`

**Epic E03 - AI Adaptation**

- Components: `components/review/`
- Feature services: `features/adaptation/`
- Routes: `app/api/adaptations/`
- Provider boundary: `lib/ai/provider.ts`, `lib/ai/gemini.ts`, `lib/ai/ollama.ts`
- Tests: `tests/ai/`, `tests/features/adaptation/`

**Epic E04 - Review and Output**

- Components: `components/review/`
- Feature services: `features/review/`, `features/export/`
- Routes: `app/(protected)/applications/[id]/review/`, `app/api/exports/`
- Document boundary: `lib/documents/`
- Tests: `tests/features/review/`, `tests/documents/`

**Epic E05 - Storage, History, and Deletion**

- Components: `components/applications/`, `components/resume/`
- Feature services: `features/data-management/`
- Routes: `app/(protected)/settings/data/`, protected application routes
- Persistence: `lib/supabase/`, `supabase/migrations/`
- Tests: `tests/features/data-management/`, `tests/integration/`

**Epic E06 - Provider Foundation**

- Provider adapters: `lib/ai/`
- Configuration and errors: `lib/validation/`, `lib/errors/`, `lib/logging/`
- Tests: `tests/ai/`, `tests/integration/`

### Integration Points

- Browser to application: authenticated Server Components, Client Components, server actions, and Route Handlers.
- Application to Supabase: server-side clients using the authenticated session; database and Storage enforce ownership with RLS/policies.
- Application to AI: provider-neutral request/result contract with Gemini and Ollama adapters.
- Application to documents: structured intermediate representation between extraction, review, transformation, and export.
- Application to deployment: environment variables for Supabase and provider credentials; no secrets in client bundles or repository.

### File Organization Patterns

- Keep one domain operation per feature service module and name files after the operation, such as `saveBaseResume.ts` or `generateAdaptation.ts`.
- Keep schemas beside the boundary they validate, with shared primitives in `lib/validation/`.
- Keep fixtures sanitized and synthetic; never commit the real resume, recruiter contacts, job descriptions, API keys, or generated outputs.
- Keep migrations append-only and avoid editing an applied migration.
