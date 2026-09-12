# ADR-0004: PDF export via third-party conversion API (CloudConvert)

- Status: accepted
- Date: 2026-09-11
- Deciders: kaueb (owner), Tony Stark (architect), Wizer

## Context

Users need a PDF output of the adapted resume because many companies accept PDF
only. The source of truth is a DOCX; export today produces only DOCX and requires
a DOCX base resume.

Two constraints collided:

1. **Layout fidelity matters.** The PDF must resemble the user's resume template.
2. **Deploy target is Vercel serverless.** No system binary (`soffice`/LibreOffice)
   can be installed or invoked; a JS-only renderer (`@react-pdf/renderer`) was
   prototyped and rejected by the owner — it flattens all formatting ("ficou sem
   formatação nenhuma").

Faithful DOCX→PDF conversion in this environment therefore requires either
self-hosted infrastructure (Gotenberg/Docker — new operational overhead, rejected
for now) or a third-party conversion API.

## Decision

Use the **CloudConvert API** to convert the adapted DOCX to PDF on the server.
The adapted DOCX is uploaded to CloudConvert, converted, and the resulting PDF is
downloaded and stored in the user's private bucket.

The API key lives in an environment variable (`CLOUDCONVERT_API_KEY`), never in
source (tech-vision non-negotiable #5 preserved).

## Consequences — accepted trade-off

This **knowingly overrides tech-vision non-negotiable #1** ("resume data must
remain in private storage protected by authenticated access") for the PDF path:
the resume content is transmitted to CloudConvert (a third party) during
conversion. The owner accepts this explicitly because:

- The product is **personal-use only** at this stage.
- Fidelity is worth more than strict data locality for a single known user.

**Revisit trigger:** if the product is ever opened to other users / scaled, this
decision must be re-evaluated (self-hosted Gotenberg, or an enterprise conversion
agreement with a data-processing addendum). This trigger is recorded here and in
tech-vision "Deferred with triggers".

- DOCX path is unchanged and remains fully local (no third party).
- PDF path depends on CloudConvert availability; if the API fails or the key is
  absent, the PDF button reports the real error and DOCX still works
  (non-negotiable #4 preserved).
