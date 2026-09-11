---
status: aligned
owner: Nick Fury
created: 2026-09-11
---

# Tech Vision - resume-adapter

## Stack family

Authenticated web application with a TypeScript fullstack runtime, Supabase as the managed backend and system of record, and a Node-capable processing path for document conversion and AI orchestration. The application should be deployable as a small hosted service while keeping Ollama available for local development or privacy-sensitive processing.

## Runtime envelope

| Dimension          | Decision                                                                                        |
| ------------------ | ----------------------------------------------------------------------------------------------- |
| Language of record | TypeScript end-to-end                                                                           |
| Runtime            | Browser UI plus Node-capable server runtime for document processing and provider calls          |
| Persistence        | Supabase Postgres with object storage and row-level security                                    |
| AI runtime         | Gemini API initially; Ollama through the same provider boundary                                 |
| Deploy target      | Managed web host plus managed Supabase project; local development must remain supported         |
| Edge vs origin     | Origin/server-first for document and AI operations; CDN/edge delivery only for static UI assets |

## Build / buy / borrow

| Capability                      | Decision                                                                                                                                    |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth                            | Buy/borrow - use Supabase Auth for the single-user protected workspace; keep a local development mode behind an explicit configuration flag |
| Database and file storage       | Buy - Supabase Postgres and Storage with row-level security and private buckets                                                             |
| AI generation                   | Buy/borrow - Gemini API as the hosted provider; Ollama as the local provider; build only the normalized provider interface                  |
| PDF/DOCX parsing and generation | Borrow - established open-source document libraries; build the format-specific orchestration and fidelity warnings                          |
| Application history             | Build on Supabase tables; no separate CRM or workflow product                                                                               |
| Analytics                       | Defer product analytics; use structured operational logs without sending resume contents to third parties                                   |
| Email delivery                  | Empty by design - the MVP generates copyable email text and does not send mail                                                              |
| LinkedIn integration            | Empty by design - the MVP generates copyable text and does not call LinkedIn APIs                                                           |

## Non-negotiables

1. Resume, recruiter, and application data must remain in private storage protected by authenticated access and row-level security.
2. The base resume is immutable during generation; failed or partial AI/document operations must never overwrite it.
3. AI output must be traceable to source resume evidence or an explicit user decision; unsupported claims cannot silently become facts.
4. Export and deletion operations must report their real outcome and never show success when the operation failed.
5. Provider credentials and secrets must stay outside source control, and the domain logic must not depend directly on one AI vendor.

## Deferred with triggers

- **Google Docs integration:** revisit when the PDF/DOCX workflow is validated and repeated user demand makes editable cloud documents more valuable than local files.
- **Multiple templates or template recommendation:** revisit when source-format preservation is stable and the user has a measurable need for role-specific visual variants.
- **Automatic sending:** revisit only if the product scope explicitly accepts provider permissions, delivery auditing, and additional privacy/security review.
- **Dedicated background job queue:** revisit when document generation exceeds interactive request limits or concurrent applications become a real workload.
- **Local-only deployment:** revisit if hosted processing cannot meet the user's privacy expectations or Gemini usage limits.

## Constraints that drove this

- The product is personal-use first, so managed services should minimize operational overhead.
- The source document must be preserved, making Node/server processing more appropriate than an edge-only design.
- Resume and recruiter data is sensitive, ruling out public object storage and content-bearing third-party analytics.
- Gemini and Ollama must be interchangeable because hosted free-tier availability and privacy requirements may change.
