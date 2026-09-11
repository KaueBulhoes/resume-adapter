---
type: design-system
owner: Mantis
created: "2026-09-11"
status: baseline
---

# Design System Baseline — resume-adapter

## Intent

The product helps people prepare job applications: store a base resume, adapt it to a
job, track applications. The emotional job is **confidence and trust** — the user is
putting their career in the tool's hands. The visual language must feel professional,
calm, and legible, not playful or loud.

The current UI is pure grayscale (every token at 0% saturation), which reads as "all
black" and gives no hierarchy. This baseline introduces a restrained color identity while
keeping full light + dark support.

## Palette

Primary: **Indigo** — trust, competence, a "career/professional" signal without the
cliché corporate navy. Accent kept minimal; color is used for meaning (primary actions,
status), not decoration.

Tokens are HSL triplets to match the existing shadcn/Tailwind setup in `globals.css`.

### Light

| Token | HSL | Role |
|-------|-----|------|
| background | `0 0% 100%` | app background |
| foreground | `222 47% 11%` | primary text (slate-950-ish, not pure black) |
| card | `0 0% 100%` | surfaces |
| card-foreground | `222 47% 11%` | text on surfaces |
| primary | `243 75% 59%` | indigo-600 — primary actions |
| primary-foreground | `0 0% 100%` | text on primary |
| secondary | `240 5% 96%` | subtle fills |
| secondary-foreground | `222 47% 11%` | text on secondary |
| muted | `240 5% 96%` | muted fills |
| muted-foreground | `240 4% 46%` | secondary text |
| accent | `243 75% 96%` | hover/active tint (indigo wash) |
| accent-foreground | `243 75% 30%` | text on accent |
| border | `240 6% 90%` | borders/inputs |
| ring | `243 75% 59%` | focus ring (indigo) |

### Dark

Not pure black — a slate base (`222 47% 8%`) so surfaces have depth and the indigo pops.

| Token | HSL | Role |
|-------|-----|------|
| background | `222 47% 8%` | app background (slate, not #000) |
| foreground | `210 40% 98%` | primary text |
| card | `222 40% 11%` | surfaces (one step lighter than bg) |
| card-foreground | `210 40% 98%` | text on surfaces |
| primary | `239 84% 67%` | indigo-500 — brighter for dark |
| primary-foreground | `222 47% 11%` | text on primary |
| secondary | `217 33% 17%` | subtle fills |
| secondary-foreground | `210 40% 98%` | text on secondary |
| muted | `217 33% 17%` | muted fills |
| muted-foreground | `215 20% 65%` | secondary text |
| accent | `217 33% 20%` | hover/active |
| accent-foreground | `210 40% 98%` | text on accent |
| border | `217 33% 20%` | borders/inputs |
| ring | `239 84% 67%` | focus ring |

Status colors (used by application status tags) stay as the semantic hues already in
`applications-view.tsx` (blue/amber/red/orange/muted) — they read well on both themes and
are meaning-bearing, so they are intentionally outside the neutral+indigo core.

## Typography

- Keep the existing `Geist` sans (already wired in the root layout).
- Scale: page title `text-3xl font-semibold tracking-tight`; section `text-xl font-semibold`;
  body `text-sm`/`text-base`; supporting `text-sm text-muted-foreground`.

## Brand

- Product name: **Resume Adapter**.
- One-line value: "Adapte seu currículo para cada vaga, sem inventar nada."
- Wordmark: text lockup `Resume` (foreground) + `Adapter` (primary/indigo), preceded by a
  small `FileText`/sparkle lucide glyph in a rounded indigo tile. No image asset required.

## Components introduced / changed

- **Auth split layout**: left marketing panel (indigo gradient, brand, 3 value bullets),
  right the existing `LoginForm` card. Collapses to single column on mobile.
- **App header**: brand lockup on the left; on the right a **UserMenu** dropdown replacing
  the inline "Hey {email} + Logout". Drops the starter's DeployButton.
- **UserMenu**: dropdown (Radix, already installed) showing the email, then items
  Configurações, Idioma, Tema (light/dark/system inline), and Sair. Only "Sair" is wired;
  the rest are placeholders for future settings — the logout is intentionally tucked inside.
- **Footer**: brand + short product line + theme hint, replacing the "Powered by Supabase".

## Accessibility

- Indigo-600 on white and indigo-500 on slate both clear WCAG AA for large/interactive text.
- Focus ring uses the indigo `ring` token; never remove focus outlines.
- Theme toggle keeps a `system` option; default remains `system`.

## Non-goals (this pass)

- No icon/font asset pipeline, no logo image, no new charting.
- Settings and Idioma are visual placeholders only — no functionality yet.
