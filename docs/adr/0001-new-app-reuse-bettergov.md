# ADR 0001: New app, reuse BetterGov parts

Status: Accepted (2026-12-25)

## Decision
Build a new app; do not fork a whole portal. Port the budget client, scope, gaa, match and data rules from bettergovph/transparency-portal @15e1a750 (MIT, keep the notice). Consider @bettergov/kapwa.

## Reason
The starter covers one LGU and budget only, as a static SPA. The spec needs many modules, barangays, a 3D story and a server-rendered standard view.

## Alternatives
- Fork transparency-portal.
- Fork the iyanski/betterlocalgov template.

Confidence: 80%
