---
status: outline
owner: Tony Stark
---

# E06 - Provider Foundation

## Goal

Provide a replaceable AI-provider boundary for Gemini API and Ollama without coupling adaptation logic to one vendor.

## Stories to refine

- Define the provider interface and normalized generation result.
- Configure Gemini credentials without committing secrets.
- Configure Ollama as an optional local provider.
- Report provider availability, quota, and generation failures.

## Traceability

- PRD ACs: AC-E03-3 and AC-E03-4
- Constraint: personal credentials only; no employer-owned accounts
