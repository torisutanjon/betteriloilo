# Data licences

The [MIT licence](LICENSE) covers the code. It does not cover data. Each item of committed data is listed here.

| data | source | licence or terms | notes |
|---|---|---|---|
| [Budget sample](docs/data-sources/samples/budget-hgab2027-sample.json), two records | BetterGov.ph Budget API, retrieved 2026-12-25 | CC BY 4.0, with attribution | FY2027 House bill HB 10858: proposed, not enacted. See the [samples note](docs/data-sources/samples/README.md). |
| Boundaries in the [prototype screenshots](docs/prototype/) | [philippines-json-maps v1.1.1](https://github.com/faeldon/philippines-json-maps/releases/tag/v1.1.1) | CC BY 3.0 IGO (boundaries); MIT (matching and simplification) | Boundaries: NAMRIA and PSA via OCHA COD-AB (CC BY 3.0 IGO); PSGC matching and simplification by James Faeldon (MIT). Modified. |
| Boundaries and budget record counts in the [story screenshots](docs/story/) | [philippines-json-maps](https://github.com/faeldon/philippines-json-maps) at c723de5; BetterGov.ph Budget API (record counts) | CC BY 3.0 IGO (boundaries); MIT (matching and simplification); CC BY 4.0 (record counts) | Boundaries: NAMRIA and PSA via OCHA COD-AB (CC BY 3.0 IGO); PSGC matching and simplification by James Faeldon (MIT). Modified. Record counts: BetterGov.ph Budget API, CC BY 4.0. |
| Boundaries and budget lines in the town view screenshots: [town view](docs/story/town-view.png), [phone](docs/story/town-view-phone.png), [without WebGL](docs/story/town-view-no-webgl.png) | [philippines-json-maps](https://github.com/faeldon/philippines-json-maps) at c723de5; BetterGov.ph Budget API (amounts, counts and titles) | CC BY 3.0 IGO (boundaries); MIT (matching and simplification); CC BY 4.0 (budget lines) | Boundaries: NAMRIA and PSA via OCHA COD-AB (CC BY 3.0 IGO); PSGC matching and simplification by James Faeldon (MIT). Modified. Budget lines: BetterGov.ph Budget API, CC BY 4.0, added up by BetterIloilo. |
| Population counts in the [prototype screenshots](docs/prototype/) and [manifest](prototype/manifest.json) | Philippine Statistics Authority, 2024 Census of Population (as of 1 July 2024), via the philippines-psgc-shapefiles mirror (MIT) | PSA population terms NOT VERIFIED | Do not treat as cleared for reuse. |
| Population fixture [population-2024.json](test/fixtures/population-2024.json), two areas | Philippine Statistics Authority, 2024 Census of Population (as of 1 July 2024), via the philippines-psgc-shapefiles mirror (MIT) | PSA population terms NOT VERIFIED | Do not treat as cleared for reuse. |
| Population fixture [psgc-mirror.csv](test/fixtures/psgc-mirror.csv), header and two rows | Philippine Statistics Authority, 2024 Census of Population (as of 1 July 2024), via the philippines-psgc-shapefiles mirror (MIT) | PSA population terms NOT VERIFIED | Do not treat as cleared for reuse. |
| Budget fixtures [budget-gaa.json](test/fixtures/budget-gaa.json) and [budget-2027.json](test/fixtures/budget-2027.json), a few rows | BetterGov.ph Budget API, retrieved 2026-12-25 | CC BY 4.0, with attribution | Trimmed: see [budget](docs/data-sources/budget.md). |
| Typhoon tracks [ibtracs-iloilo.csv](pipeline/inputs/ibtracs-iloilo.csv) and the `typhoons` dataset made from it: [recorded tracks](docs/data-sources/typhoons.md) | IBTrACS v04r01, NOAA National Centers for Environmental Information, downloaded 2026-12-30 | Not a named licence: "full and open access", "open for distribution to contribute to global tropical cyclone research"; commercial use under WMO Resolution 40 | International Best Track Archive for Climate Stewardship (IBTrACS), version 04r01, NOAA NCEI, doi:10.25921/82ty-9e16. Selected and reshaped. |

## Downloaded at build, not committed

| item | source | licence | notes |
|---|---|---|---|
| Archivo typeface, used on `/map/` | [Omnibus-Type/Archivo](https://github.com/Omnibus-Type/Archivo), through [Google Fonts](https://fonts.google.com/specimen/Archivo) by `next/font` | SIL Open Font License 1.1 | Copyright 2020 The Archivo Project Authors. Served from this site. |

## Downloaded by the pipeline, not committed

| data | source | licence | credit and disclaimer |
|---|---|---|---|
| `boundaries` dataset: four GeoJSON layers | [philippines-json-maps](https://github.com/faeldon/philippines-json-maps) at c723de5 | CC BY 3.0 IGO (boundaries); MIT (matching and simplification), Copyright (c) James Faeldon | Philippines - Subnational Administrative Boundaries (COD-AB), NAMRIA and PSA via OCHA, CC BY 3.0 IGO; PSGC matching and simplification by James Faeldon (MIT). Modified. Boundaries are simplified and approximate. They are not a legal or survey reference and imply no endorsement by NAMRIA, PSA or OCHA. |
| `population-2024` dataset: [population by area](docs/data-sources/population.md) | Philippine Statistics Authority, 2024 Census of Population (as of 1 July 2024), via the philippines-psgc-shapefiles mirror (MIT) | PSA population terms NOT VERIFIED | Do not treat as cleared for reuse. No data file is released. |
| `budget-gaa` and `budget-2027-proposed` datasets: [budget lines](docs/data-sources/budget.md) | BetterGov.ph Budget API | CC BY 4.0 | BetterGov.ph Budget API. Selected and reshaped, with amounts in centavos and an area read from the text. |
| `irrigation` dataset: [irrigation projects](docs/data-sources/agriculture.md) | National Irrigation Administration, NIA Flow | Public domain unless otherwise stated (statement on the NIA site) | National Irrigation Administration (NIA), NIA Flow. Selected and reshaped, with amounts in centavos. |
| `culture` dataset: [attractions and heritage sites](docs/data-sources/culture.md) | [ph-osm-pmtiles](https://huggingface.co/datasets/bettergovph/ph-osm-pmtiles) at 9877f81 (OpenStreetMap, HOT export) | ODbL 1.0 | © OpenStreetMap contributors; export by the Humanitarian OpenStreetMap Team (HOT), packaged by BetterGov.ph. Filtered to Iloilo and reduced to points. |
| `transport` dataset: [terminals and main roads](docs/data-sources/transport.md) | [ph-osm-pmtiles](https://huggingface.co/datasets/bettergovph/ph-osm-pmtiles) at 9877f81 (OpenStreetMap, HOT export) | ODbL 1.0 | © OpenStreetMap contributors; export by the Humanitarian OpenStreetMap Team (HOT), packaged by BetterGov.ph. Filtered to Iloilo; terminals reduced to points, road tags to class and name. |
| `facilities` dataset: [schools, health facilities, police and fire stations](docs/data-sources/facilities.md) | [ph-osm-pmtiles](https://huggingface.co/datasets/bettergovph/ph-osm-pmtiles) at 9877f81 (OpenStreetMap, HOT export) | ODbL 1.0 | © OpenStreetMap contributors; export by the Humanitarian OpenStreetMap Team (HOT), packaged by BetterGov.ph. Filtered to Iloilo and reduced to points. |
| `hazards` dataset: [flood, landslide and storm surge tiles](docs/data-sources/hazards.md) | [project-noah-hazard-maps](https://huggingface.co/datasets/bettergovph/project-noah-hazard-maps) at 3820095 (Project NOAH) | ODbL 1.0 | Project NOAH and contributors; PMTiles packaging by BetterGov.ph. Zoom 10 tiles around Iloilo, unzipped, otherwise unchanged. Modelled hazard: not a forecast or warning. |
| `earthquakes` dataset: [recorded earthquakes](docs/data-sources/earthquakes.md) | [USGS ComCat](https://earthquake.usgs.gov/data/comcat/) | U.S. public domain (USGS); events marked ISC-GEM: CC BY-SA 3.0 | U.S. Geological Survey, ANSS Comprehensive Earthquake Catalog (ComCat); ISC-GEM Global Instrumental Earthquake Catalogue, International Seismological Centre and GEM Foundation. Selected and reshaped. |

The `culture`, `transport` and `facilities` datasets are databases under the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/): each is kept in its own files, apart from the CC BY datasets. A public database made from them must be offered under the ODbL too, with the attribution kept.

The `hazards` dataset is also under the ODbL 1.0, with the same share-alike duty. Its tiles hold no credit inside: it is in the release manifest and on `/data/` and `/hazards/`; keep it with the files.

Each layer file carries the credit, licence, MIT notice and disclaimer. Keep them when reusing a file.

The areas CSV (`areas.csv`) has no credit inside the file. Its credit and licence are on the `/data/` page and in the release manifest (`/data/release.json`); keep them with the file when reusing it.

Research on other sources: [feasibility report](docs/data-sources/feasibility.md).
