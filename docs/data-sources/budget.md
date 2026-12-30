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
- Years are not comparable. Do not sum the lines, with one exception below.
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

`/budget/` lists the years and `/budget/<year>/` shows every line of one year. The budget pages give no total. A reported amount with no page citation is shown without a link.

## Exception: totals by town and barangay

BILO-018 and BILO-022 set a rule of no totals, because lines can be merged or nested. On 2026-12-29 Tristan approved one exception (BILO-044): enacted lines, 2022 to 2026, may be added up per town and per barangay, labelled as added up by BetterIloilo. Everything else keeps the rule: no provincial total, no proposed amounts, no FY2027 stages, no infrastructure or irrigation totals.

The map at `/map/` and the files `/map/towns/<code>.json` use the same sums. The province view shows each town's own total and no sum across towns.

A line is placed by the barangay names in its title, in one of three buckets:

- **One barangay:** the title names one of the town's barangays and no other place. Only these add to a barangay's amount.
- **More than one place:** several barangays, or one and a place that could not be matched. The line is shared, and gives no barangay money.
- **Not stated:** no barangay, or a name that could not be settled. It counts for the town only.

A word after a hyphen that is not a known barangay, station number, school or town leaves the line out of one barangay.

Coordinates in a title are not used to place a line.

A town in the province gets only the lines whose title gives it as "<town>, Iloilo" (for a city, also "<town> City, Iloilo"); other lines naming it are not counted. The City's lines are placed by area. A line that gives two towns in full is listed in both and added to neither. A line that names a second town without ", Iloilo" after it is counted whole in one town, so a town's total may include work that also covers a neighbour. What could not be settled, and a check of precision, are in the [matching report](../verification/barangay-matching.md), made by `node pipeline/match-report.ts > docs/verification/barangay-matching.md`.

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
- GAA lines carry no page citation. A sample was compared later: see [GAA reconciliation](#gaa-reconciliation-2026-12-29).
- `budget-assets.bettergov.ph/robots.txt` returned 404 (no rules).

## GAA reconciliation, 2026-12-29

Twelve enacted lines from `budget-gaa`, release `2026-12-25.2`, compared with DBM's published GAA documents. Amounts in pesos.

### Sample rule

Fixed before comparing. Per year, among lines with `mergedLines` 1: the largest amount under State Universities and Colleges (SUCs), and the largest amount under any other agency. No line was swapped afterwards. 2020 and 2023 have no SUC line with `mergedLines` 1, so there are 12 lines, not 14.

### Lines

| line | app amount | DBM document, PDF page | document amount | result |
|---|---|---|---|---|
| 2020 `gaa-2020-146f95d4e0df5511` Aganan Flyover, Pavia | 480,000,000 | D20, 824 | 480,000,000 | match |
| 2020 SUC | | | | no line to sample |
| 2021 `gaa-2021-146f95d4e0df5511` Aganan Flyover, Pavia | 408,000,000 | D21, 1550 | 408,000,000 | match |
| 2021 `gaa-2021-6f6fae5d690996bd` UP Visayas masterplan | 2,500,000 | S21, 4 | 2,500,000 | match |
| 2022 `gaa-2022-bacb8dd5617ce685` PPP expressways, incl. Iloilo-Capiz-Aklan | 1,000,000,000 | D22, 130 | 1,000,000,000 | match |
| 2022 `gaa-2022-889a19669db9f535` UP Visayas building repair | 25,000,000 | S22, 4 | 25,000,000 | match |
| 2023 `gaa-2023-f59ebe62c929ab9a` PPP expressways | 1,393,437,000 | D23, 181 | 1,393,437,000 | match |
| 2023 SUC | | | | no line to sample |
| 2024 `gaa-2024-c92b25fbedbc4b09` PPP expressways | 1,357,891,000 | D24, 167 | 1,357,891,000 | match |
| 2024 `gaa-2024-5972271f1b4645f1` UP Visayas College of Law building | 100,000,000 | S24, 3 | 100,000,000 | match |
| 2025 `gaa-2025-c92b25fbedbc4b09` PPP expressways | 1,398,496,000 | D25, 150 | 1,398,496,000 | match |
| 2025 `gaa-2025-2b5ae3308c61b30e` UP Visayas Administrative Services Building | 15,000,000 | S25, 4 | 15,000,000 | match |
| 2026 `gaa-2026-72d5a84873e9ac2e` Jalaur River project, stage II | 5,755,564,000 | B26, 6 | 5,755,564,000 | match |
| 2026 `gaa-2026-ad8c9ed8d4e29ca3` K-Building, Iloilo City Campus | 40,000,000 | S26, 2 | 40,000,000 | match |

- 12 match, 0 mismatch, 0 not found.
- The compared pages give amounts in whole pesos. Summary tables headed "In Thousand Pesos" were not used.
- 2022 to 2025 PPP lines: the app title is a list of projects. The list is in the Public-Private Partnership special provision on PDF page 2 of the same DPWH file. The amount is on the "Public-Private Partnership Strategic Support Fund" line. It is one national fund, not an amount for Iloilo.
- D21 also has "Aganan Flyover, Iloilo" (50,000,000) and "Aganan Flyover, Iloilo ( Phase 2 )" (72,365,000) on page 418. Their names differ from the sampled line, and the sampled amount matches without them.

### Documents

All under `https://www.dbm.gov.ph/wp-content/uploads/GAA/`.

| key | path | SHA-256 |
|---|---|---|
| D20 | `GAA2020/VolumeI/DPWH/DPWHPROG.pdf` | `0d0482cb1b32328d3495d71be62545abdc8482c6089b3327250b3dad617cdcf4` |
| D21 | `GAA2021/TechGAA2021/DPWH/DPWH.pdf` | `de63b30f6767fe425c4aab9d5fcf8acbab022e2df6250aa18b3e1bfcbf7e796e` |
| S21 | `GAA2021/TechGAA2021/SUCS/A.pdf` | `fab34f2a33e61d131017618fe32d18c7a1b2ea614b16f5107e7246f9f47a7815` |
| D22 | `GAA2022/VolumeI/DPWH/DPWH.pdf` | `2912011a5f0e89902138977610d8a33c49d22a800434d1931e89be88ee23d07f` |
| S22 | `GAA2022/VolumeI/SUCS/A.pdf` | `6e1873ee23f235523b5d6add61992f4e848a760f7f97922b28f31477605da420` |
| D23 | `GAA2023/VolumeI/DPWH/DPWH.pdf` | `3f759907afcb9efa39f035a00407696e3ba437ec4a8a83cf288c937cb214baa2` |
| D24 | `GAA2024/VolumeI/DPWH/DPWH.pdf` | `fc14ecc9e338d2a4516aec1f776fd7d5646ed5149163f437e2dfdc615c5375df` |
| S24 | `GAA2024/VolumeI/SUCS/A.pdf` | `7afb2f4e4d87be665524d8b3b18c965c4c6c4247d57a93e3c85586fa462936ee` |
| D25 | `GAA2025/VolumeIB/DPWH/DPWH.pdf` | `52ac9791f29d65b493f5e863198ed1426fc29ae31e0bfaf11cc4781c51a6cec3` |
| S25 | `GAA2025/VolumeIA/SUCS/A.pdf` | `6476d60c49d90002f0f8d582acad1a3ed540f11cbfe584065f02624d1eafb726` |
| B26 | `GAA2026/VolumeIB/BSGC/L5.pdf` | `64562c42d78a9950e721e31234effbf4b60784db57484122b0426180173642db` |
| S26 | `GAA2026/VolumeIA/SUCS/J4.pdf` | `c85186cf6e5e0147a24e8efdb683366297e5b38c65e63770c4ab65cb6dba4d7e` |

### Access

- Links came from DBM's GAA pages for FY 2020 to 2026, `https://www.dbm.gov.ph/index.php/<year>/general-appropriations-act-gaa-fy-<year>` (2022 and 2023: `.../general-appropriations-act-fy-<year>`).
- PDFs were fetched with user agent `betteriloilo-research/0.1`, one request per second. The download script stops on any status other than 200.
- `https://www.dbm.gov.ph/robots.txt` returned 404.
- A later `HEAD` request for each of the two 2020 DPWH files returned 403. It was not retried or worked around, and nothing more was requested from DBM.
- `psa.gov.ph` was not requested.

### Rights

The footer of the saved DBM GAA pages reads: "All content is in the public domain unless otherwise stated." No PDF is stored in this repository.

### Limits

- A sample of 12 lines. It does not show that other lines match.
- Only lines with `mergedLines` 1 were sampled, so the source's merging by name was not tested.
- The check runs from the app to the document. It does not look for GAA lines the app is missing.
- Some pages are scanned images. Their text was read by OCR. The 2020, 2025, 2022 SUC and 2026 SUC amounts were also checked by eye on the rendered page.
- File completeness was checked by opening each PDF, not against `Content-Length`.
