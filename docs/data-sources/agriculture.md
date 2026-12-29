# Irrigation projects

`/agriculture/` lists National Irrigation Administration (NIA) projects in Iloilo. This is irrigation only, not a picture of agriculture.

## Source

- `https://flow.nia.gov.ph/api/projects?province=ILOILO&limit=200`, the API behind [NIA Flow](https://flow.nia.gov.ph/). JSON, no auth, undocumented: it may change without notice.
- The site states "All content is in the public domain unless otherwise stated" (read 2026-12-29). Credit "National Irrigation Administration (NIA), NIA Flow".
- No robots.txt: the path returns the app's HTML. One request per run; a 403 stops the run.

## Rules

- The rows must equal `total`, be in province ILOILO and fiscal year 2026.
- Each municipality must match exactly one municipality or component city of the [boundaries](boundaries.md) dataset, ignoring case.
- Pesos become integer centavos.
- One layer, `irrigation-projects`, sorted by id, with no geometry: the source's coordinates are not used.
- Kept: title, description, municipality, year, status, remarks, allotment, contract cost, obligation, disbursement, accomplishment. No contractor, photo or other field is published. Description and remarks named no person on 2026-12-29: check them when accepting a changed layer.
- Any changed layer is quarantined until accepted.

## Limits

- Fiscal year 2026 only.
- Irrigation only. Provincial accounts, crops and fisheries are not available.
- Do not add these to the budget lines: they are the same money. No totals are given.
- A project is placed on the municipality the source names, even if its works reach others.
- "Accomplishment" is the field NIA labels so. Its physical and financial figures differ and are not included. A missing value is unavailable, not 0.

## Live run, 2026-12-29

19 projects.
