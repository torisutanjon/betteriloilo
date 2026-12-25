# BILO-006 feasibility report

Status: Approved 2026-12-25

Based on [registry.md](registry.md) and [boundaries.md](boundaries.md), probed 2026-12-25. Anything not in them is "not verified".

## Recommendation
Proceed to 0C. No source is production-ready: rights and quality are not cleared.
Registry counts: verified 6, discovery 27, blocked 23, request-only 1, production-ready 0 (total 57).

## Verified sources
"Verified" means data or documented access was seen. Commands use `curl -sSL -A betteriloilo-research/0.1 <URL>`.

| id | command |
|---|---|
| bg-data | `curl -sSL -A betteriloilo-research/0.1 https://data.bettergov.ph/` |
| bg-budget | `curl -sSL -A betteriloilo-research/0.1 https://budget.bettergov.ph/docs` |
| bg-openapi | `curl -sSL -A betteriloilo-research/0.1 https://budget.bettergov.ph/api/v1/openapi.json` |
| bg-transparency | `curl -sSL -A betteriloilo-research/0.1 https://transparency.bettergov.ph/` |
| bg-placecheck | `curl -sSL -A betteriloilo-research/0.1 https://placecheck.bettergov.ph/data` |
| iloilo-fdp | `curl -sSL -A betteriloilo-research/0.1 https://www.iloilo.gov.ph/en/fulldisclosure2026` |

## Samples and counts
Budget: [samples/budget-hgab2027-sample.json](samples/budget-hgab2027-sample.json), two records.
`curl -sS -A betteriloilo-research/0.1 'https://budget.bettergov.ph/api/v1/hgab/2027/datasets/dpwh/projects?q=Iloilo&limit=200'`

PROPOSED (FY2027 House bill HB 10858, not enacted), and NOT an Iloilo total: the query matches text and includes national and multi-area items. 549 matches; do not add versions together.

| version | sum (PHP, proposed) |
|---|---|
| nep_php | 11,173,269,000 |
| hgab2_php | 13,647,921,000 |
| hgab3_php | 13,647,921,000 |
| api_php | 10,173,269,000 |

Boundaries (PSGC 2026-3q):

| area | municipalities | component city | barangays |
|---|---|---|---|
| Iloilo Province 0603000000 | 42 | 1 (Passi) | 1721 |
| City of Iloilo 0631000000 (HUC, separate) | - | (itself) | 180 |

Population (2024 POPCEN): Iloilo 2,082,616 (excludes City of Iloilo); City of Iloilo 473,728.

## Licence matrix
| source | licence or terms | redistribution |
|---|---|---|
| BetterGov Budget API | CC BY 4.0 (OpenAPI info.license) | with attribution |
| data.bettergov.ph datasets | per dataset (CC0, CC BY, ODbL, MIT, PD, none) | check each dataset |
| transparency.bettergov.ph | CC BY-NC-ND 4.0, effective 2026-10-07 | non-commercial, no derivatives |
| placecheck.bettergov.ph | ODbL (air quality); census CC BY (PSA via HDX) | with attribution; ODbL share-alike |
| Iloilo Province FDP | All Rights Reserved; Drive robots disallows bots | not granted |
| faeldon maps v1.1.1 | MIT; boundaries CC BY-IGO | credit NAMRIA and PSA via OCHA COD-AB; keep MIT notice |
| OCHA COD-AB | CC BY-IGO | with attribution |
| bbr boundaries | MIT for code; no explicit data licence | weak basis |
| PSA population | terms not verified | not verified |

## Coverage matrix (spec section 2)
| module | status | note |
|---|---|---|
| Geographic explorer | sample available | boundaries and population; PSGC from a secondary mirror |
| Data catalog | sample available | BetterGov catalog, 45 datasets |
| Infrastructure | budget records only | from the Budget API ([infrastructure.md](infrastructure.md)); DPWH project data challenged, mirrors not used |
| National budget | sample available | proposed FY2027 sample; enacted data not sampled |
| Local budget | blocked | FDP rights unresolved; BLGF blocked |
| Procurement | mirror only | bg-data #5, not downloaded; official site not sampled |
| Government services | discovery | |
| Public facilities | mirror only | bg-data #35, #41, not downloaded |
| Demographics | sample available | population only; other indicators not verified |
| Economy | discovery | GDP and sector tables not verified |
| Legislation | discovery | no source probed |
| Audit | mirror only | COA blocked; bg-data #45, not downloaded |
| Disaster/environment | discovery | MGB blocked |
| Transport | discovery | SafeTravelPH request-only; LTFRB blocked |
| Elections | discovery | |
| Utilities/connectivity | discovery | LWUA, NEA, DICT blocked |
| Education | mirror only | bg-data #41 (DepEd 2020): hosted on Kaggle; CC BY 4.0 is the uploader's label, no DepEd grant seen, no enrolment column described |
| Health | mirror only | bg-data #35; NHFR blocked |
| Agriculture | discovery | BAFE, BFAR blocked |
| Tourism/culture | discovery | NHCP blocked |
| Public feedback | discovery | no source probed |
| Developer access | discovery | no source probed |
| Civic assistant | discovery | no source probed |

## Blockers and fallbacks
- DPWH challenged: bg-data #19 or BetterGov transparency JSON; or FOI/written request.
- BLGF blocked: LGU FDP Form 3 (bg-data #9 is not a mirror: its downloads point to blgf.gov.ph, WAF 403). COA: #45. DOH: #35. DepEd local: request to the SDO (#41 is a Kaggle upload with no DepEd grant seen).
- PSA pages challenged: OpenSTAT PXWeb API path works for population; PSGC from a secondary mirror, or request from PSA.
- TLS failures (DILG, COMPASS, BFAR): retry from another trust store or ask the agency; keep verification on.
- FOI, CHED, TESDA, LTFRB, MGB, NHCP, NEA, LWUA, DICT, BAFE: manual browser visit by a person, or written request.
- betteririga (402) and iPOP (DNS): no fallback recorded.

## Maintainer decisions (2026-12-25)
- (a) Iloilo disclosure PDFs: ask permission or file FOI. Do not ingest until answered.
- (b) Hosts whose robots.txt disallows AI crawlers: agents treat them as blocked.
- (c) A person downloads the PSA 3Q 2026 datafile. Mirror PSGC codes are provisional until then.
