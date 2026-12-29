# ADR 0004: App stack and layout

Status: Accepted (2026-12-25, maintainer)

## Decision
Use Next.js with static export, in one package at the repository root. TypeScript 6.0.3. The code licence is MIT. `prototype/` stays until BILO-017.

## Reason
- A static export gives a server-rendered standard view with no server to run (ADR 0002).
- TypeScript 7.x has no JavaScript compiler API, so 6.0.3 is used.

## Alternatives
- Astro 7.5.3. Departs from the spec, uses an islands model and needs a newer Node.
- Fork the starter Vite SPA. Rejected by ADR 0001; client-only rendering fails the server-rendered view.

Confidence: 86%
