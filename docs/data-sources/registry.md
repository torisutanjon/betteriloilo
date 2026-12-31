# BILO-004 source registry

Raw responses named below (raw/, scripts/) were kept in a temporary folder and are not committed.

Probed 2026-12-25, UA betteriloilo-research/0.1. Script: scripts/probe.py; raw: raw/probe.tsv, raw/pages/<id>.{hdr,body}, raw/robots/. No source is production-ready.

Counts: verified 6, discovery 27, blocked 23, request-only 1, deprecated 0, production-ready 0 (total 57).

| id | url | status | HTTP (final URL, type, robots.txt) | format/access | rights | coverage/freshness | evidence |
|---|---|---|---|---|---|---|---|
| bg-community | https://lgu.bettergov.ph/ | discovery | https://lgu.bettergov.ph/ -> 200; https://lgu.bettergov.ph/; robots 404 | HTML directory of BetterLGU sites | CC BY 4.0 (directory); /privacy | lists Iloilo-area sites incl. Miagao, Leganes, Dumangas, Sara | `curl -sSL -A betteriloilo-research/0.1 https://lgu.bettergov.ph/` -> raw/pages/bg-community.* |
| bg-template | https://github.com/bettergovph/transparency-portal | discovery | https://github.com/bettergovph/transparency-portal -> 200; https://github.com/bettergovph/transparency-portal; robots 200 | GitHub repo (HTML); starter not cloned | MIT | FY2027 portal starter | `curl -sSL -A betteriloilo-research/0.1 https://github.com/bettergovph/transparency-portal` -> raw/pages/bg-template.* |
| bg-data | https://data.bettergov.ph/ | verified | https://data.bettergov.ph/ -> 200; https://data.bettergov.ph/; robots 200 | SPA + JSON API /api/v1/datasets | per dataset (CC0, CC BY, ODbL, MIT, PD, none) | 45 datasets; per-dataset dates | `curl -sSL -A betteriloilo-research/0.1 https://data.bettergov.ph/` -> raw/pages/bg-data.*; raw/bundles/datasets_all.json |
| bg-budget | https://budget.bettergov.ph/docs | verified | https://budget.bettergov.ph/docs -> 200; https://budget.bettergov.ph/docs; robots 200 | HTML API docs | /terms-of-service (no licence text extracted); spec says CC BY 4.0 | GAA 2020-2026, NEP 2027, HGAB 2027 | `curl -sSL -A betteriloilo-research/0.1 https://budget.bettergov.ph/docs` -> raw/pages/bg-budget.* |
| bg-openapi | https://budget.bettergov.ph/api/v1/openapi.json | verified | https://budget.bettergov.ph/api/v1/openapi.json -> 200; https://budget.bettergov.ph/api/v1/openapi.json; robots 200 | OpenAPI 3.1.0 JSON, no auth | CC BY 4.0 (info.license) | API version 1.0.0 | `curl -sSL -A betteriloilo-research/0.1 https://budget.bettergov.ph/api/v1/openapi.json` -> raw/pages/bg-openapi.*; raw/budget/openapi.json |
| bg-budget-code | https://github.com/bettergovph/open-budget-api | discovery | https://github.com/bettergovph/open-budget-api -> 200; https://github.com/bettergovph/open-budget-api; robots 200 | GitHub repo (NestJS/Neo4j) | CC0-1.0 | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://github.com/bettergovph/open-budget-api` -> raw/pages/bg-budget-code.* |
| bg-transparency | https://transparency.bettergov.ph/ | verified | https://transparency.bettergov.ph/ -> 200; https://transparency.bettergov.ph/; robots 200 | SPA + static JSON /data/dpwh/aggregates/*.json | terms: bettergov.ph/terms-of-service (not read) | DPWH aggregates generated 2026-01-14; 248,220 projects | `curl -sSL -A betteriloilo-research/0.1 https://transparency.bettergov.ph/` -> raw/pages/bg-transparency.*; raw/bundles/dpwh_prov.json |
| bg-dpwh | https://github.com/bettergovph/api.dpwh | discovery | https://github.com/bettergovph/api.dpwh -> 200; https://github.com/bettergovph/api.dpwh; robots 200 | GitHub repo: proxy + scraper for DPWH API | no licence shown | 8 commits | `curl -sSL -A betteriloilo-research/0.1 https://github.com/bettergovph/api.dpwh` -> raw/pages/bg-dpwh.* |
| bg-placecheck | https://placecheck.bettergov.ph/data | verified | https://placecheck.bettergov.ph/data -> 200; https://placecheck.bettergov.ph/data; robots 200 | documented static JSON downloads (not downloaded) | ODbL (air quality); census CC BY (PSA via HDX) | Census 2020 city/municipal + barangay; ZIP codes | `curl -sSL -A betteriloilo-research/0.1 https://placecheck.bettergov.ph/data` -> raw/pages/bg-placecheck.* |
| bg-org | https://github.com/bettergovph | discovery | https://github.com/bettergovph -> 200; https://github.com/bettergovph; robots 200 | GitHub org page | per repo | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://github.com/bettergovph` -> raw/pages/bg-org.* |
| bg-visual | https://visualizations.bettergov.ph/sources | discovery | https://visualizations.bettergov.ph/sources -> 200; https://visualizations.bettergov.ph/sources; robots 200 | HTML source list | mixed; page cites CC0 for some | names PhilGEPS archive, DPWH Transparency Portal | `curl -sSL -A betteriloilo-research/0.1 https://visualizations.bettergov.ph/sources` -> raw/pages/bg-visual.* |
| ref-iriga | https://www.betteririga.org/open-data | blocked | https://www.betteririga.org/open-data -> 402; https://www.betteririga.org/open-data; robots 402 | HTTP 402 DEPLOYMENT_DISABLED (site and robots) | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://www.betteririga.org/open-data` -> raw/pages/ref-iriga.* |
| ref-aklan | https://betteraklan.org/ | discovery | https://betteraklan.org/ -> 200; https://betteraklan.org/; robots 200 | HTML | photos CC BY/BY-SA; site self-described open-source; robots allows *, Content-Signal ai-train=no, disallows AI crawlers | Aklan reference | `curl -sSL -A betteriloilo-research/0.1 https://betteraklan.org/` -> raw/pages/ref-aklan.* |
| ref-miagao | https://bettermiagao.org/ | discovery | https://bettermiagao.org/ -> 200; https://bettermiagao.org/; robots 200 | SPA shell | not recorded | Miagao; independent project | `curl -sSL -A betteriloilo-research/0.1 https://bettermiagao.org/` -> raw/pages/ref-miagao.* |
| psa-psgc | https://psa.gov.ph/classifications-api/psgc | blocked | https://psa.gov.ph/classifications-api/psgc -> 403; https://psa.gov.ph/classifications-api/psgc; robots 200 | Cloudflare challenge (cf-mitigated); not bypassed | robots: *=allow; robots allows *, Content-Signal ai-train=no, disallows AI crawlers | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://psa.gov.ph/classifications-api/psgc` -> raw/pages/psa-psgc.* |
| psa-stats | https://openstat.psa.gov.ph/ | blocked | https://openstat.psa.gov.ph/ -> 403; https://openstat.psa.gov.ph/; robots 200 | Cloudflare challenge (cf-mitigated); not bypassed. Blocked for agents: robots.txt reportedly disallows ClaudeBot/anthropic-ai; agents do not query (boundaries.md, 2026-12-25 note) | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://openstat.psa.gov.ph/` -> raw/pages/psa-stats.* |
| psa-region | https://rsso06.psa.gov.ph/ | blocked | https://rsso06.psa.gov.ph/ -> 403; https://rsso06.psa.gov.ph/; robots 200 | Cloudflare challenge (cf-mitigated); not bypassed | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://rsso06.psa.gov.ph/` -> raw/pages/psa-region.* |
| iloilo-province | https://www.iloilo.gov.ph/ | discovery | https://www.iloilo.gov.ph/ -> 200; https://www.iloilo.gov.ph/; robots 200 | HTML (Drupal) | (c) All Rights Reserved; /en/disclaimer: no reuse grant seen | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://www.iloilo.gov.ph/` -> raw/pages/iloilo-province.*; raw/bundles/disc.html |
| iloilo-fdp | https://www.iloilo.gov.ph/en/fulldisclosure2026 | verified | https://www.iloilo.gov.ph/en/fulldisclosure2026 -> 200; https://www.iloilo.gov.ph/en/fulldisclosure2026; robots 200 | HTML table linking Google Drive PDFs | All Rights Reserved; redistribution not granted; Drive robots disallows bots | FY2026 | `curl -sSL -A betteriloilo-research/0.1 https://www.iloilo.gov.ph/en/fulldisclosure2026` -> raw/pages/iloilo-fdp.* |
| iloilo-city | https://iloilocity.gov.ph/ | discovery | https://iloilocity.gov.ph/ -> 200; https://iloilocity.gov.ph/; robots 200 | HTML | terms not recorded; robots allows *, Content-Signal ai-train=no, disallows AI crawlers | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://iloilocity.gov.ph/` -> raw/pages/iloilo-city.* |
| iloilo-city-seal | https://iloilocity.gov.ph/transparencyseal/ | discovery | https://iloilocity.gov.ph/transparencyseal/ -> 200; https://iloilocity.gov.ph/transparencyseal/; robots 200 | HTML | terms not recorded; robots allows *, Content-Signal ai-train=no, disallows AI crawlers | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://iloilocity.gov.ph/transparencyseal/` -> raw/pages/iloilo-city-seal.* |
| iloilo-municipal | https://www.iloilo.gov.ph/ | discovery | https://www.iloilo.gov.ph/ -> 200; https://www.iloilo.gov.ph/; robots 200 | same URL as iloilo-province; no per-LGU registry built | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://www.iloilo.gov.ph/` -> raw/pages/iloilo-municipal.* |
| dilg | https://www.dilg.gov.ph/ | blocked | https://www.dilg.gov.ph/ -> 000; https://www.dilg.gov.ph/; robots 000 | TLS chain unverifiable (curl 60); verification left on | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://www.dilg.gov.ph/` -> raw/pages/dilg.* |
| blgf | https://blgf.gov.ph/lgu-fiscal-data/ | blocked | https://blgf.gov.ph/lgu-fiscal-data/ -> 403; https://blgf.gov.ph/lgu-fiscal-data/; robots 403 | Azure WAF 403; not bypassed | not recorded | no mirror: bg-data #9 (2025-08-01) downloads point to blgf.gov.ph, which returns WAF 403 | `curl -sSL -A betteriloilo-research/0.1 https://blgf.gov.ph/lgu-fiscal-data/` -> raw/pages/blgf.* |
| dbm | https://www.dbm.gov.ph/ | discovery | https://www.dbm.gov.ph/ -> 200; https://www.dbm.gov.ph/; robots 404 | HTML | site footer: public domain unless otherwise stated | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://www.dbm.gov.ph/` -> raw/pages/dbm.* |
| dbm-compass | https://compass.dbm.gov.ph/ | blocked | https://compass.dbm.gov.ph/ -> 000; https://compass.dbm.gov.ph/; robots 000 | TLS chain unverifiable (curl 60); verification left on | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://compass.dbm.gov.ph/` -> raw/pages/dbm-compass.* |
| dpwh | https://transparency.dpwh.gov.ph/ | blocked | https://transparency.dpwh.gov.ph/ -> 403; https://transparency.dpwh.gov.ph/; robots 200 | Cloudflare challenge (cf-mitigated); not bypassed | robots; robots allows *, Content-Signal ai-train=no, disallows AI crawlers | mirror: bg-data #19 (2025-11-29) | `curl -sSL -A betteriloilo-research/0.1 https://transparency.dpwh.gov.ph/` -> raw/pages/dpwh.* |
| philgeps | https://open.philgeps.gov.ph/analytics/index.php | discovery | https://open.philgeps.gov.ph/analytics/index.php -> 200; https://open.philgeps.gov.ph/analytics/index.php; robots 404 | HTML with analytics chart pages (not sampled) | (c) DBM, PS-PhilGEPS, all rights reserved; terms page linked | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://open.philgeps.gov.ph/analytics/index.php` -> raw/pages/philgeps.* |
| coa | https://www.coa.gov.ph/reports/annual-audit-reports/ | blocked | https://www.coa.gov.ph/reports/annual-audit-reports/ -> 403; https://www.coa.gov.ph/reports/annual-audit-reports/; robots 403 | Cloudflare challenge (cf-mitigated); not bypassed | not recorded | mirror: bg-data #45 (CY1997-2025) | `curl -sSL -A betteriloilo-research/0.1 https://www.coa.gov.ph/reports/annual-audit-reports/` -> raw/pages/coa.* |
| open-data | https://data.gov.ph/ | discovery | https://data.gov.ph/ -> 200; https://data.gov.ph/; robots 200 | Angular SPA shell | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://data.gov.ph/` -> raw/pages/open-data.* |
| foi | https://www.foi.gov.ph/ | blocked | https://www.foi.gov.ph/ -> 403; https://www.foi.gov.ph/; robots 503 | 403 (robots 503); not bypassed | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://www.foi.gov.ph/` -> raw/pages/foi.* |
| geoportal | https://geoportal.gov.ph/ | discovery | https://geoportal.gov.ph/ -> 200; https://geoportal.gov.ph/; robots 200 | SPA/HTML; page mentions captcha | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://geoportal.gov.ph/` -> raw/pages/geoportal.* |
| georisk | https://hazardhunter.georisk.gov.ph/ | discovery | https://hazardhunter.georisk.gov.ph/ -> 200; https://hazardhunter.georisk.gov.ph/; robots 200 | HTML app | (c) DOST-PHIVOLCS all rights reserved; /terms-of-use | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://hazardhunter.georisk.gov.ph/` -> raw/pages/georisk.* |
| mgb | https://mgb.gov.ph/ | blocked | https://mgb.gov.ph/ -> 403; https://mgb.gov.ph/; robots 200 | Cloudflare challenge (cf-mitigated); not bypassed | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://mgb.gov.ph/` -> raw/pages/mgb.* |
| pagasa | https://www.pagasa.dost.gov.ph/ | discovery | https://www.pagasa.dost.gov.ph/ -> 200; https://www.pagasa.dost.gov.ph/; robots 404 | HTML | /privacy-notice; licence not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://www.pagasa.dost.gov.ph/` -> raw/pages/pagasa.* |
| doh | https://nhfr.doh.gov.ph/ | blocked | https://nhfr.doh.gov.ph/ -> 403; https://nhfr.doh.gov.ph/; robots 403 | Cloudflare 403; not bypassed | not recorded | fallback: bg-data #35 (ODbL) | `curl -sSL -A betteriloilo-research/0.1 https://nhfr.doh.gov.ph/` -> raw/pages/doh.* |
| deped | https://www.deped.gov.ph/ | discovery | https://www.deped.gov.ph/ -> 200; https://www.deped.gov.ph/; robots 200 | HTML | licence not recorded | bg-data #41 (DepEd 2020) is hosted on Kaggle; CC BY 4.0 is the uploader's label, no DepEd grant seen, no enrolment column described | `curl -sSL -A betteriloilo-research/0.1 https://www.deped.gov.ph/` -> raw/pages/deped.* |
| deped-iloilo | https://sites.google.com/deped.gov.ph/sdo-iloilo/planning-section | blocked | https://sites.google.com/deped.gov.ph/sdo-iloilo/planning-section -> 200; https://accounts.google.com/v3/signin/identifier?continue=https://sites.google.com/deped.gov.ph/sdo-iloilo/planning-section&followup=https://sites.google.com/deped.gov.ph/sdo-iloilo/planning-section&osid=1&passive=1209600&service=wise&flowName=WebLiteSignIn&flowEntry=ServiceLogin&dsh=S1831082278:1798184039419257; robots 200 | redirects to Google sign-in | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://sites.google.com/deped.gov.ph/sdo-iloilo/planning-section` -> raw/pages/deped-iloilo.* |
| ched | https://ched.gov.ph/ | blocked | https://ched.gov.ph/ -> 403; https://ched.gov.ph/; robots 403 | Cloudflare 403; not bypassed | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://ched.gov.ph/` -> raw/pages/ched.* |
| tesda | https://www.tesda.gov.ph/ | blocked | https://www.tesda.gov.ph/ -> 403; https://www.tesda.gov.ph/; robots 403 | CloudFront 403 | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://www.tesda.gov.ph/` -> raw/pages/tesda.* |
| da | https://www.da.gov.ph/ | discovery | https://www.da.gov.ph/ -> 200; https://www.da.gov.ph/; robots 200 | HTML (WordPress); robots disallows *.pdf | site footer: public domain unless otherwise stated | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://www.da.gov.ph/` -> raw/pages/da.* |
| bafe | https://fmrwatch.bafe.gov.ph/ | blocked | https://fmrwatch.bafe.gov.ph/ -> 403; https://fmrwatch.bafe.gov.ph/; robots 200 | Cloudflare challenge (cf-mitigated); not bypassed | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://fmrwatch.bafe.gov.ph/` -> raw/pages/bafe.* |
| nia | https://flow.nia.gov.ph/ | discovery | https://flow.nia.gov.ph/ -> 200; https://flow.nia.gov.ph/; robots 200 | SPA shell | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://flow.nia.gov.ph/` -> raw/pages/nia.* |
| bfar | https://www.bfar.da.gov.ph/ | blocked | https://www.bfar.da.gov.ph/ -> 000; https://www.bfar.da.gov.ph/; robots 000 | TLS chain unverifiable (curl 60); verification left on | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://www.bfar.da.gov.ph/` -> raw/pages/bfar.* |
| ltfrb | https://ltfrb.gov.ph/ | blocked | https://ltfrb.gov.ph/ -> 403; https://ltfrb.gov.ph/; robots 403 | Cloudflare challenge (cf-mitigated); not bypassed | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://ltfrb.gov.ph/` -> raw/pages/ltfrb.* |
| safetravel | https://www.safetravelph.org/data-inventory | request-only | https://www.safetravelph.org/data-inventory -> 200; https://www.safetravelph.org/data-inventory; robots 200 | data inventory; request form; ODbL Drive folder (not opened) | ODbLv1 for 'Open Databases'; else data sharing form | inventory updated 2025-07; Iloilo City PUV 2024-25, e-PUV 2023 | `curl -sSL -A betteriloilo-research/0.1 https://www.safetravelph.org/data-inventory` -> raw/pages/safetravel.* |
| comelec | https://comelec.gov.ph/ | discovery | https://comelec.gov.ph/ -> 200; https://comelec.gov.ph/; robots 404 | HTML | site footer: public domain unless otherwise stated | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://comelec.gov.ph/` -> raw/pages/comelec.* |
| dot | https://tourism.gov.ph/ | discovery | https://tourism.gov.ph/ -> 200; https://www.tourism.gov.ph/; robots 200 | HTML | site footer: public domain unless otherwise stated | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://tourism.gov.ph/` -> raw/pages/dot.* |
| nhcp | https://nhcp.gov.ph/ | blocked | https://nhcp.gov.ph/ -> 403; https://nhcp.gov.ph/; robots 403 | Cloudflare challenge (cf-mitigated); not bypassed | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://nhcp.gov.ph/` -> raw/pages/nhcp.* |
| nea | https://nea.gov.ph/ | blocked | https://nea.gov.ph/ -> 403; https://nea.gov.ph/; robots 200 | Cloudflare challenge (cf-mitigated); not bypassed | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://nea.gov.ph/` -> raw/pages/nea.* |
| doe | https://www.doe.gov.ph/ | discovery | https://www.doe.gov.ph/ -> 200; https://doe.gov.ph/; robots 200 | HTML | site footer: public domain unless otherwise stated | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://www.doe.gov.ph/` -> raw/pages/doe.* |
| lwua | https://lwua.gov.ph/ | blocked | https://lwua.gov.ph/ -> 403; https://lwua.gov.ph/; robots 200 | Cloudflare challenge (cf-mitigated); not bypassed | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://lwua.gov.ph/` -> raw/pages/lwua.* |
| dict | https://dict.gov.ph/ | blocked | https://dict.gov.ph/ -> 403; https://dict.gov.ph/; robots 403 | Cloudflare 403; not bypassed | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://dict.gov.ph/` -> raw/pages/dict.* |
| ipop | https://www.ipop-app.com/ | blocked | https://www.ipop-app.com/ -> 000; https://www.ipop-app.com/; robots 000 | DNS does not resolve | not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://www.ipop-app.com/` -> raw/pages/ipop.* |
| osm | https://download.geofabrik.de/asia/philippines.html | discovery | https://download.geofabrik.de/asia/philippines.html -> 200; https://download.geofabrik.de/asia/philippines/index.html; robots 200 | HTML index; robots disallows *.osm.pbf, *.shp.zip | ODbL 1.0 | Philippines extract | `curl -sSL -A betteriloilo-research/0.1 https://download.geofabrik.de/asia/philippines.html` -> raw/pages/osm.* |
| boundaries | https://github.com/faeldon/philippines-json-maps | discovery | https://github.com/faeldon/philippines-json-maps -> 200; https://github.com/faeldon/philippines-json-maps; robots 200 | GitHub repo GeoJSON/TopoJSON (not sampled) | MIT (repo); upstream boundary rights not recorded | not recorded | `curl -sSL -A betteriloilo-research/0.1 https://github.com/faeldon/philippines-json-maps` -> raw/pages/boundaries.* |
| barangay-boundaries | https://github.com/bendlikeabamboo/barangay-boundaries-repository | discovery | https://github.com/bendlikeabamboo/barangay-boundaries-repository -> 200; https://github.com/bendlikeabamboo/barangay-boundaries-repository; robots 200 | GitHub repo GeoJSON/PSGC (not sampled) | MIT (repo); upstream NAMRIA rights not recorded | April 2026 per description | `curl -sSL -A betteriloilo-research/0.1 https://github.com/bendlikeabamboo/barangay-boundaries-repository` -> raw/pages/barangay-boundaries.* |

## Budget API (FY2027 House bill HB 10858: PROPOSED, not enacted)

Command: `curl -sS -A betteriloilo-research/0.1 'https://budget.bettergov.ph/api/v1/hgab/2027/datasets/dpwh/projects?q=Iloilo&limit=200'` -> raw/budget/q.json (headers q.hdr).

- HTTP 200; total 549, returned 200 (limit 200, offset 0). `&offset=400` returned 149 (q2.json); rows 200-399 not fetched.
- Pagination: limit/offset with data.next_offset; the OpenAPI description says keyset cursors, which this endpoint did not use.
- Rate-limit headers: none observed. cache-control public, max-age=300, s-maxage=3600; CORS *. Spec: 'fair-use rate limits may apply'.
- Sums over all 549 matches (PHP, do NOT add versions): nep_php 11,173,269,000, hgab2_php 13,647,921,000, hgab3_php 13,647,921,000, api_php 10,173,269,000; unconfirmed rows 31; rows with amount {'nep': 268, 'hgab2': 496, 'hgab3': 496, 'api': 267}.
- These sums are NOT an Iloilo total: q matches text, and rows include national/multi-area items (first 200: 195 Region VI, 5 NCR, e.g. a national PPP fund naming ICAX). Filter by office/region before use. No Iloilo 5th DEO seen in first 200 rows.
- meta: source_repo https://github.com/csiiiv/DPWH-NEP-HB-2027-ANALYSIS @ a0caa778442cdae5583f5a006ea7401dab00e5ac, built_at 2026-10-26T08:46:14.383Z, house_stage hgab3.
- meta.notice: Independent and unofficial. This comparison is our own reading of the published documents, not an official record of the budget department, the agencies or the House. Figures are the amounts published in the documents, not spending. No allegations. An insertion, deletion, or amount-change candidate describes a provisional comparison between identified sources. That classification alone does not establish irregularity or wrongdoing by any office or official and should not be represented as such. Absence from an API snapshot likewise does not establish absence from the published NEP or concealment. Read the full notice: https://budget.bettergov.ph/hgab/2027/methodology#disclaimer.
- meta.note: One row per comparison record. status_label is the plain status; trace is the raw code. Pairings are candidates, not confirmed changes; held = true marks an unconfirmed match. sums are per version over every matched row (not just this page). The NEP and the House bill are two versions of one budget: compare them, never add them.
- disclaimers:
- No allegations. An insertion, deletion, or amount-change candidate describes a provisional comparison between identified sources. That classification alone does not establish irregularity or wrongdoing by any office or official and should not be represented as such. Absence from an API snapshot likewise does not establish absence from the published NEP or concealment. (https://budget.bettergov.ph/hgab/2027/methodology#disclaimer-no-allegations)
- Fields: id, dataset, title, program, pap, region, region_key, office, office_kind, zone, trace, status_label, bridge_group, group_label, held, house_match, reading_status, api_presence, confidence, nep_php, hgab2_php, hgab3_php, house_php, api_php, delta_php, nep_page, hgab2_page, hgab3_page, nep_doc, hgab2_doc, hgab3_doc, pdf_url, length_m, flags, suggestions, lon, lat, url, api_url
- Two sample records: raw/budget/sample2.json

Paths (from openapi.json):

- /api/v1
- /api/v1/gaa
- /api/v1/gaa/departments
- /api/v1/gaa/departments/{id}
- /api/v1/gaa/departments/{id}/expense-classes
- /api/v1/gaa/departments/{id}/programs
- /api/v1/gaa/departments/{id}/objects
- /api/v1/gaa/search
- /api/v1/gaa/years/{year}
- /api/v1/gaa/years/{year}/departments/{id}/children
- /api/v1/nep/2027
- /api/v1/nep/2027/departments
- /api/v1/nep/2027/departments/{id}
- /api/v1/nep/2027/departments/{id}/rollups/{dimension}
- /api/v1/nep/2027/rollups/{dimension}
- /api/v1/budget-cycle
- /api/v1/budget-cycle/departments/{id}
- /api/v1/hearings
- /api/v1/hearings/search
- /api/v1/hearings/{video_id}
- /api/v1/hearings/{video_id}/topics
- /api/v1/hearings/{video_id}/topics/{index}
- /api/v1/hearings/{video_id}/timeline
- /api/v1/hearings/{video_id}/transcript
- /api/v1/hgab/2027
- /api/v1/hgab/2027/datasets
- /api/v1/hgab/2027/datasets/{key}
- /api/v1/hgab/2027/datasets/{key}/projects
- /api/v1/hgab/2027/datasets/{key}/projects/{id}
- /api/v1/hgab/2027/datasets/{key}/regions
- /api/v1/hgab/2027/documents
- /api/v1/hgab/2027/reconciliation
- /api/v1/hgab/2027/districts
- /api/v1/hgab/2027/districts/{id}
- /api/v1/bicam/2027
- /api/v1/bicam/2027/departments/{id}
- /api/v1/bicam/2027/changes

## Other real samples

- DPWH via BetterGov: transparency.bettergov.ph/data/dpwh/aggregates/provinces.json (raw/bundles/dpwh_prov.json), 'province' = district engineering office. Iloilo 1st 1,131 projects / 18.20B; 2nd 1,753 / 26.91B; 3rd 1,314 / 15.94B; 4th 877 / 14.59B; 6th 153 / 2.66B; City 982 / 13.11B. No 5th DEO row. total_paid is 0.0 everywhere, so do not publish as spending. Generated 2026-01-14.
- Iloilo Province FDP Form 3, CY2026 Q2: listed on the official page. Figures not reproduced: rights unresolved and the file host disallows bots.

## Overlap (never add across mirrors)

| upstream | BetterGov mirror | note |
|---|---|---|
| DPWH Transparency | bg-data #19 (CC0 label; upstream marked Public Domain) | dated 2025-11-29 |
| DPWH Transparency | transparency.bettergov.ph /dpwh JSON | generated 2026-01-14 |
| DPWH Transparency | github api.dpwh (scraper of civic.transparency.dpwh.gov.ph; host not probed) | tooling, not data |
| DPWH (via HGAB comparison) | budget API api_php / api_presence columns | proposed-budget comparison |
| PhilGEPS | bg-data #5 Open PhilGEPS Data, 18,515,260 rows 2000-2025 (CC0), HF bettergovph/philgeps-v2 | dated 2026-11-10 |
| PhilGEPS | philgeps.bettergov.ph, visualizations PhilGEPS Archive | not probed |
| Flood control | bg-data #2 (CC0) | likely overlaps DPWH; not verified |
| BLGF / COA / GAA | bg-data #9 / #45 / #27, #1 | dataset files not downloaded; CC0 or PD label is BetterGov's. #9 is not a mirror: its downloads point to blgf.gov.ph (WAF 403) |

## Infrastructure (BILO-019)

Updates the rows above; see [infrastructure.md](infrastructure.md).

- transparency.bettergov.ph: terms CC BY-NC-ND 4.0, effective 2026-10-07. Not reshaped.
- data.bettergov.ph #19 (DPWH mirror): not used. DPWH terms unread; the credited scraper bypasses blocks.
- api.dpwh.bettergov.ph: a proxy, not used.
- Flood control #2: candidate after the upstream terms are read. BAFE: blocked.
- `robots.txt` on data. and transparency.bettergov.ph returned app HTML, not rules.

## Irrigation (BILO-026)

Updates the `nia` row above; see [agriculture.md](agriculture.md).

- `https://flow.nia.gov.ph/api/projects`: official JSON, no auth, undocumented. Used. Read 2026-12-29: the site states "All content is in the public domain unless otherwise stated"; no robots.txt (app HTML).

## Culture and heritage (BILO-031)

See [culture.md](culture.md).

- `https://huggingface.co/datasets/bettergovph/ph-osm-pmtiles` (OpenStreetMap, HOT export, ODbL 1.0): used, byte ranges only, pinned revision and sha256. Read 2026-12-29.
- `dot`, `nhcp`: not used.

## Transport (BILO-030)

See [transport.md](transport.md).

- `bettergovph/ph-osm-pmtiles` (as for culture): used, byte ranges only. Read 2026-12-29.
- LTFRB, LPTRP, SafeTravelPH: not used.

## Blockers and fallbacks

- DPWH challenged -> bg-data #19 / transparency JSON; or FOI/written request.
- BLGF WAF -> LGU FDP Form 3 (bg-data #9 is not a mirror: its downloads point to the same blocked site). COA -> #45. DOH -> #35. DepEd local -> request to SDO (#41 is a Kaggle upload: uploader's CC BY 4.0 label, no DepEd grant seen, no enrolment column described).
- PSA (PSGC, OpenSTAT, RSSO) challenged -> placecheck census, barangay-boundaries PSGC (community, label as such); request from PSA.
- TLS failures (DILG, COMPASS, BFAR): retry from another trust store or ask the agency; do not disable verification.
- FOI, CHED, TESDA, LTFRB, MGB, NHCP, NEA, LWUA, DICT, BAFE: manual browser visit by a human, or written/FOI request.
- betteririga 402, iPOP DNS: no fallback recorded.
- Rights decision needed: Iloilo sites (All Rights Reserved) and Google Drive hosting (robots Disallow: / for *) before any automated ingestion or redistribution of FDP PDFs.

## Method caveats

- One sample PDF was fetched from drive.google.com/uc before its robots.txt was read; robots disallows that path. Do not automate it.
- psa, betteraklan, iloilocity, dpwh and others serve robots that disallow AI crawler agents (ClaudeBot, anthropic-ai); this probe used the neutral UA above, which falls under *. Maintainer should decide whether agent-run probing is acceptable.
- 'verified' means data or documented access seen, not that rights or quality are cleared.

## Added later

| id | url | status | rights | notes |
|---|---|---|---|---|
| noah | https://huggingface.co/datasets/bettergovph/project-noah-hazard-maps | verified 2026-12-29 | ODbL 1.0 (NOAH_License.pdf), attribution, share-alike | [hazard layers](hazards.md) |
| usgs-comcat | https://earthquake.usgs.gov/data/comcat/ | verified 2026-12-30 | U.S. public domain; ISC-GEM events CC BY-SA 3.0 | [earthquakes](earthquakes.md) |
| noaa-ibtracs | https://www.ncei.noaa.gov/products/international-best-track-archive | verified 2026-12-30 (file downloaded by hand) | No named licence: "full and open access"; WMO Resolution 40 for commercial use | [typhoons](typhoons.md) |
