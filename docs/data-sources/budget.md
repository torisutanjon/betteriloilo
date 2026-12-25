# National budget lines

National budget lines naming Iloilo, from the [BetterGov.ph Budget API](https://budget.bettergov.ph/api/v1/). Areas come from the [boundaries](boundaries.md) dataset. Money is integer centavos.

| dataset | period | holds |
|---|---|---|
| `budget-gaa` | 2020 to 2026 | enacted (GAA) lines, one per line and nonzero year |
| `budget-2027-proposed` | 2027 | one line per record, with the NEP, House, Senate and bicameral report amounts |

## Source

- Licence CC BY 4.0, credit "BetterGov.ph Budget API". `robots.txt` was `Allow: /` on 2026-12-25.
- One request per second. No personal data is requested.
- GAA: `/gaa/departments/{id}/programs?q=Iloilo&limit=500&year=2026`, departments 05 08 14 17 18 26 35 38, following `next_cursor`.
- FY2027: `/bicam/2027/departments/{slug}?q=Iloilo&limit=5000`, eleven departments and groups.
- On 2026-12-25 the bicameral report was ratified and not yet signed into law.

## Rules

- A GAA department's unique rows must equal `meta.matched`, and their 2026 amounts `meta.matched_amount`.
- FY2027 is refused unless `meta` says PHP pesos, fiscal year 2027, final, with the expected source, and `next_cursor` is null.
- A 0 with no page link for that version means the line is not in it (`not_applicable`). A 0 with a page link is a real 0.
- Any changed or missing line, or a changed line count, is quarantined.

## Area of a line

Read from the text. A project takes it from its title, never from its implementing office. Other FY2027 lines take it from a division or district engineering office heading, else from the last heading; PARO, PENRO and customs offices have none. A name hyphenated onto another place is a road, not an area. Text naming only a place outside Iloilo is dropped; text naming more than one area, or none, gets no area.

## Limits

- Only records naming "Iloilo".
- GAA lines have no page citation, and the source merges them by name.
- A GAA year with a zero amount is not listed.
- Years are not comparable. Do not sum the lines.
- The FY2027 stages are versions of one budget: compare them, never add them.
- Some characters are garbled upstream.

## Live run, 2026-12-25

| | lines | province | city | no area |
|---|---|---|---|---|
| `budget-gaa` | 3975 | 2848 | 431 | 696 |
| `budget-2027-proposed` | 1476 | 1176 | 107 | 193 |

GAA lines by year: 2020 493, 2021 621, 2022 478, 2023 663, 2024 669, 2025 625, 2026 426. FY2027 reported amounts by stage: NEP 1127, House 1370, Senate 1391, bicameral 1377.

## Test fixtures

Real rows recorded from the URLs above on 2026-12-25, trimmed.

- `test/fixtures/budget-gaa.json`: department 08, the first 3 of 8 rows. `meta.matched` changed from 8 to 3; `meta.matched_amount` is unchanged (40000000).
- `test/fixtures/budget-2027.json`: three Department of Health rows and one Department of Agriculture row in one Health response. `meta` and the department totals and item counts are unchanged, so they do not describe the four rows.

## Pages

`/budget/` lists the years and `/budget/<year>/` shows every line of one year. No page gives a total. A reported amount with no page citation is shown without a link.

## Reconciliation, 2026-12-25

Six FY2027 lines compared by hand with the cited PDF pages. Only the stages that cite a page were compared. Amounts in pesos.

| line | area | NEP | House | Senate | bicameral |
|---|---|---|---|---|---|
| `fy2027-f1dac82ac8d53551` DOH DATRC, Pototan | province | 30,000,000 match | 15,000,000 match | no citation | 15,000,000 match |
| `fy2027-b4caca562a103a00` Badiangan National High School, PS | province | 23,980,000 match | 23,980,000 match | no citation | 23,980,000 match |
| `fy2027-29359f742a90e1ce` road and drainage, San Isidro, Jaro | City | 10,000,000 match | 10,000,000 match | 10,000,000 match | 10,000,000 match |
| `fy2027-08ee4e619b8170ea` Iloilo City District Engineering Office, PS | City | 36,225,000 match | 36,225,000 match | no citation | 36,225,000 match |
| `fy2027-9fc8b04a3d76fc78` Aglalana bridge | not assigned | 8,650,000 match | 8,650,000 match | no citation | 8,650,000 match |
| `fy2027-54ecac3aeb89d14b` Miagao shoreline protection, Sta. 27+512 | province | not in this version | 92,330,000 match | 0 match | 92,330,000 match |

- No amount mismatched.
- The Senate citation is Annex A5, whose column header reads "Committee Report, FY 2027 Senate Version", not third reading. For the Miagao line its Senate version column is blank.
- SHA-256 matches `/api/v1/hgab/2027/documents` for `nep2027-hfep.pdf`, `nep2027-vol-iib.pdf`, `hb10858-3r-vol-ib.pdf` and `hb10858-3r-vol-ic.pdf`. `nep2027-vol-i.pdf` and `hb10858-3r-vol-ia.pdf` are not listed there, so their files were not verified. Senate and bicameral files are not listed either.
- GAA lines: not reconciled, no page citation.
- `budget-assets.bettergov.ph/robots.txt` returned 404 (no rules).
