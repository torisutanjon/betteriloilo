# BILO-005: boundary dataset and PSGC reconciliation (Iloilo Province, City of Iloilo)

Raw responses named below (raw/, scripts/) were kept in a temporary folder and are not committed.
Retrieved 2026-12-25. curl requests used user agent `betteriloilo-research/0.1`; git and uv used their own defaults. No repo script was executed.

## Recommendation
- Boundaries: `faeldon/philippines-json-maps` release v1.1.1, `geojson-medres.zip` (1%) for the web map. Confidence 90%.
- Population: 2024 from the pinned `faeldon/philippines-psgc-shapefiles` @958e44c mirror CSV (`data/psgc/2026-3q/psgc.csv`, MIT); PSA OpenSTAT is not queried by agents (see the 2026-12-25 note below). The earlier OpenSTAT-based figure no longer applies; confidence not restated.
- Fallback if a more established publisher is required: OCHA COD-AB from HDX, with City of Iloilo codes remapped `0603022nnn` -> `0631000nnn`. Confidence 85%.
- What would raise 90%: the PSA 3Q 2026 datafile downloaded by a person in a browser (check sha256 below), and a visual check of the map.

## Note 2026-12-25: what the pipeline fetches (BILO-013)
- `raw.githubusercontent.com/robots.txt` returned 404 on 2026-12-25, so no crawl rule applies; requests are spaced 1000 ms apart.
- Release downloads on github.com are disallowed by robots and are not requested. `pipeline/adapters/boundaries.ts` reads 45 pinned files under `latest/geojson/` (medres) at c723de5be61a2445cb1494d4f8c00ec211a30601.
- Higher resolution files are on the upstream [releases page](https://github.com/faeldon/philippines-json-maps/releases), for a person to download.
- Credit: "Philippines - Subnational Administrative Boundaries (COD-AB), NAMRIA and PSA via OCHA, CC BY 3.0 IGO; PSGC matching and simplification by James Faeldon (MIT). Modified."
- Disclaimer: "Boundaries are simplified and approximate. They are not a legal or survey reference and imply no endorsement by NAMRIA, PSA or OCHA."
- No geometry is repaired. The province outline is derived by dissolving its 43 units. PSGC codes are not yet reconciled with PSA.

## Note 2026-12-25: OpenSTAT blocked for agents
- `openstat.psa.gov.ph` robots.txt is reported to disallow ClaudeBot and anthropic-ai. Per the 0B decision, agents treat it as blocked and do not query it.
- BILO-007 takes 2024 population from the pinned `faeldon/philippines-psgc-shapefiles` @958e44cf67532cc687adaab37c71a1f7d27ae153 mirror CSV (MIT).
- Earlier 0B and BILO-007 planning requests to that host were made before this was applied.

## Blocker: psa.gov.ph
`https://psa.gov.ph/classification/psgc` and `/classifications-api/psgc` returned HTTP 403, `cf-mitigated: challenge` (Cloudflare). `rsso06.psa.gov.ph` returned 403. Not bypassed. `openstat.psa.gov.ph/PXWeb/api/v1/en/` returned 200 (official, used for population).
PSGC codes are therefore SECONDARY: CSV extract of PSA's datafile in `faeldon/philippines-psgc-shapefiles` @958e44cf67532cc687adaab37c71a1f7d27ae153, `data/psgc/2026-3q/psgc.csv` (also 2023-4q). Its manifest records the PSA file `https://psa.gov.ph/system/files/scd/PSGC-3Q-2026-Publication-Datafile.xlsx`, sha256 `8aad47f84e4f6317dc4222b9fe35d36b5d71f2b74ad8f0c7622289c131dc9a59` as written there (not verified by me). Announcement date per its changelog: 2026-10-12.
Independence caveat: that extract has the same author as the recommended maps. Independent support: OpenSTAT names and populations match it 1946/1946; `bbr` codes match 1887/1887 found; COD-AB old codes resolve to it 181/181 through its correspondence-code column.

## Sources
| Dataset | URL / version | Published | PSGC vintage | sha256 |
|---|---|---|---|---|
| faeldon maps v1.1.1 (repo HEAD c723de5be61a2445cb1494d4f8c00ec211a30601) | github.com/faeldon/philippines-json-maps/releases/download/v1.1.1/geojson-medres.zip | 2026-11-07 | 3Q 2026 | ecf499258fd0fb03660af60332a0025aec985fc71076617ea78259715517b974 |
| same, hires | .../geojson-hires.zip | 2026-11-07 | 3Q 2026 | d6aedda878af0884f112d992183639df61f5e74af380cf71a589055f9437a348 |
| bbr v2026.4.13.0 (HEAD edf53994c8f217d9e1ce3f74c3d0a78025e0812a) | github.com/bendlikeabamboo/barangay-boundaries-repository/releases/download/v2026.4.13.0/barangay-boundaries-2023-10-24-hierarchical.zip | 2026-06-16 | 2023-10-24 | cbf0a3f08c1284dd6d5ce385fd656e94e7e848c495bb5407a332d3da307a9415 |
| OCHA COD-AB | https://data.humdata.org/dataset/cod-ab-phl (phl_admin_boundaries.geojson.zip) | file dated 2026-12-18; features valid_from 2025-02-13 | late 2023 (old City of Iloilo codes) | fee29003cf44e63e0de38753126d9747ab15ab45efba396544dfa7f20faf0799 |
| PSA OpenSTAT 2024 POPCEN (as of 2024-07-01) | https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/1A/PO_2024/0061A6DTPH5.px (POST q.json) | table updated 2026-08-12 | names only, no codes | bbb77928dcaa719aa8d6e22616f8ab7208f25659a76b97735a922d98de3cf06b (CSV, cp1252) |

## Licences and attribution
- COD-AB, HDX metadata: "Creative Commons Attribution for Intergovernmental Organisations (CC BY-IGO)"; source "National Mapping and Resource Information Authority (NAMRIA), Philippines Statistics Authority (PSA)". Legal code 4(b): "You must ... keep intact all copyright notices for the Work and provide ... (i) any attributions that the Licensor indicates ... (ii) the title of the Work ... (iv) ... in the case of an Adaptation, a credit identifying the use of the Work in the Adaptation."
- faeldon maps README: "This repository's scripts and maps are released under the MIT License. The underlying boundaries are CC BY-IGO: if you republish them, credit NAMRIA and PSA, through OCHA's COD-AB." Keep the MIT notice (Copyright (c) James Faeldon).
  Suggested credit: "Boundaries: NAMRIA and PSA via OCHA COD-AB (CC BY 3.0 IGO); PSGC matching and simplification by James Faeldon (MIT). Modified."
- bbr: MIT (Copyright (c) 2026 bendlikeabamboo) stated for code; data section: "© NAMRIA, shapefile version 2023-11-06" and "redistributed for research and interoperability. Please credit PSA and NAMRIA". No explicit data licence: weaker basis.
- PSA population terms: NOT VERIFIED (terms page on the blocked host; API response carries none). Credit "Philippine Statistics Authority, 2024 Census of Population".
- ODbL: none of the sources used states any OpenStreetMap derivation, so no ODbL share-alike applies. Adding an OSM basemap or OSM geometry would add it (basemap needs OSM attribution). OSM/geoportal were not queried.

## Counts (PSGC 2026-3q; identical code set and names in 2023-4q for this scope)
| | municipalities | component city | barangays |
|---|---|---|---|
| Iloilo Province 0603000000 | 42 | 1 (Passi) | 1721 |
| City of Iloilo 0631000000 (HUC, separate) | - | (itself) | 180 |

Guimaras (06079): 0 features in every filtered set.

| Dataset | muni+city features | barangay features | invalid / unclosed | result |
|---|---|---|---|---|
| faeldon hires and medres | 44 | 1901 | 0 / 0 | 0 missing, 0 extra, 0 name differences |
| COD-AB | 44 | 1901 | 0 / 0 | City + its 180 barangays carry old codes; province features match |
| bbr | 44 | 1901 (1887 distinct codes) | 0 / 0 | 10 duplicated codes, 14 codes missing |

CRS: faeldon and bbr have no `crs` member (GeoJSON default, lon/lat; bbox 122.01..123.37 E, 10.47..11.64 N); COD-AB declares CRS84. Ring closure checked on raw coordinates, validity with shapely 2.2.0.

## Geometry notes
- bbr fuzzy matching gave La Paz, Mandurriao and other districts' barangays the codes of same-named Jaro (and similar) ones, e.g. `0631000097` on both Luna (Jaro) and Luna (La Paz), with `match_confidence` 1.0. Do not use bbr for City of Iloilo.
- faeldon puts City of Iloilo and all its barangays under `adm2_psgc=603000000`. To keep it independent, split on `adm3_psgc == 631000000`, never on `adm2_psgc`.
- faeldon codes are integers: `str(code).zfill(10)`.
- Barangay union vs its municipality polygon (hires): max symmetric difference 3.73% (San Rafael 0603042000; 1.87% each way), no overlaps between barangays. COD-AB: 0.0%. Cause is presumably per-layer simplification (not verified).
- Union of all 44 units vs COD-AB: symmetric difference 0.749% (hires), 0.779% (medres). Carles extends to 123.3728 E in faeldon vs 123.3597 in COD-AB current (cause not verified).
- Iloilo file sizes, unfiltered properties: medres 1.19 MB barangays + 0.38 MB muni; hires 2.43 MB + 2.87 MB.
- Not verified: positional accuracy against ground truth, legal boundary status, visual rendering, RFC 7946 ring winding.

## Commands
```
curl -A betteriloilo-research/0.1 <URLs above>; curl -H 'Content-Type: application/json' -d @q.json <OpenSTAT URL>
git clone --depth 1 --filter=blob:none --no-checkout <repos>; git show HEAD:<file>
sha256sum -c --ignore-missing SHA256SUMS   # both faeldon zips OK
uv venv venv && uv pip install -p venv/bin/python shapely
venv/bin/python -I scripts/check.py > check.out; venv/bin/python -I scripts/extra.py
```
(Extraction of the zips into x/ was an inline Python zipfile step, basenames only.)

## Population check
OpenSTAT vs PSGC extract 2024 column: 1946/1946 matched, 0 differences. Iloilo 2,082,616 (excludes City of Iloilo); City of Iloilo 473,728; barangay sums equal both. All 1946 values by PSGC code are in `pop2024_by_psgc.json`.

`openstat.psa.gov.ph` root returned a challenge in the registry probe; its PXWeb API path returned 200.

## Mismatch summary
faeldon: 0 missing, extra or name differences. COD-AB: City of Iloilo and its 180 barangays use old `0603022nnn` codes (180 + 1 map to `0631000nnn`), plus 115 name-suffix differences. bbr: 14 codes missing, 10 duplicated, and wrong fuzzy matches.
