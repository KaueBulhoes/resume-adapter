---
adr: 0003
title: Auth routing, root redirect, and session storage model
status: accepted
owner: Tony Stark
security_review: Natasha Romanoff
created: "2026-09-11"
---

# ADR-0003 — Auth routing, root redirect, and session storage model

## Status

Accepted.

## Context

Three coupled issues were raised:

1. The primary app area lived at `/protected`. The product wanted it at `/home`.
2. The root `/` served the Next.js/Supabase **starter landing page** (Hero, tutorial
   steps). Unauthenticated and authenticated users both landed there.
3. A security concern: are auth tokens exposed in `localStorage`, and are cookies
   `httpOnly`?

Investigation findings (verified, not assumed):
- `updateSession` existed in `lib/supabase/proxy.ts` but **was never wired** — there was no
  `middleware.ts`. Route protection relied solely on `redirect()` inside each server page.
- Installed `@supabase/ssr@0.12.7`. With the cookie adapter used by `server.ts` and
  `proxy.ts`, the session is stored in **cookies**, not `localStorage`. The app code never
  writes tokens to `localStorage` (grep confirmed: only React `setItems` false positives).

## Decision

### Routing

- Rename `app/protected/` → `app/home/`; update all 14 references (links, `router.push`,
  `revalidatePath`, `emailRedirectTo`).
- Activate `middleware.ts` at the repo root, delegating to `updateSession`.
- `updateSession` now:
  - `/` → redirect to `/home` if authenticated, else `/auth/login`.
  - authenticated user on `/auth/*` → redirect to `/home`.
  - unauthenticated user outside `/auth/*` → redirect to `/auth/login`.
- `app/page.tsx` becomes a server redirect (defense in depth if middleware is bypassed).
- No public landing page for now — the login screen is the landing. A marketing landing is
  a deliberate future consideration, not in scope.

### Session storage

- Keep the `@supabase/ssr` cookie-based model. No change to where the session lives.

## Security note (Natasha Romanoff)

**Claim tested:** "tokens in localStorage / cookies should be httpOnly."

- **localStorage:** With `@supabase/ssr` (cookie adapter), the session is NOT stored in
  `localStorage` by the app. This differs from bare `supabase-js` `createClient`, which
  defaults to `localStorage`. Current setup is the safer one. Verified by grep + version.
- **httpOnly caveat (honest limitation):** cookies written by the **browser** client
  (`createBrowserClient`) cannot be `httpOnly` — only server-set cookies can. This is an
  inherent property of the Supabase SSR model, not a bug we can simply toggle off. The
  middleware/server refreshes cookies server-side on navigation, which is the mitigation
  the library offers. Fully eliminating client-side cookie access would require dropping
  the browser client entirely (auth only via server actions), which is a larger change and
  out of scope here.
- **XSS remains the real threat model:** since the session is reachable by client JS
  regardless, the priority defense is preventing XSS (React escaping by default; no
  `dangerouslySetInnerHTML` with untrusted input; CSP as a future hardening step).
- **Route guard:** middleware now enforces auth centrally instead of per-page only —
  removes the risk of a new protected page forgetting its `redirect()` guard.

### Residual risk / follow-ups

- Consider a Content-Security-Policy header as future hardening.
- RLS remains the true authorization boundary; the middleware redirect is UX/defense, not
  the security boundary. Data access stays protected by Supabase RLS regardless of routing.

## Consequences

- Central, consistent auth routing; no dead starter landing.
- Session model documented and verified rather than assumed.
- The httpOnly limitation is now written down so it isn't rediscovered as a "bug" later.
