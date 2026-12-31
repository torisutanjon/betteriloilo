# BetterIloilo

An independent civic project to make public data about Iloilo Province and Iloilo City easier to find and check.

This is not an official government website. It is not endorsed by BetterGov.

## Status

In development. The site has a home page that tells the story of Iloilo on a 3D map ([screenshots](docs/story/)), in ten chapters, ending with irrigation project counts, a link to the [hazard maps](docs/data-sources/hazards.md) and links to explore further, with record counts and no amounts (there are no contract awards yet), [schools, health facilities, police and fire stations](docs/data-sources/facilities.md) mapped by OpenStreetMap volunteers at `/facilities/`, place pages at `/places/` (with search over every area), a map explorer at `/map/` (layers for records, barangays, culture, transport and hazards, with a shareable link; a flat map without WebGL), [infrastructure budget records](docs/data-sources/infrastructure.md) by place at `/infrastructure/`, [recorded earthquakes](docs/data-sources/earthquakes.md) at `/earthquakes/`, [past typhoon tracks](docs/data-sources/typhoons.md) at `/typhoons/`, and a data catalog at `/data/` with search and downloads for a release built into it. Population figures are not published. An about page at `/about/` states scope, method and attribution. A build without `data/` says no release is included.

## Scope

Iloilo Province and the City of Iloilo, reported separately. Guimaras is not included.

## Requirements

- Node 22.18 or newer (CI uses Node 26)
- Yarn 1.22.22
- python3, for `yarn start`

## Commands

| command | does |
|---|---|
| `yarn install` | install dependencies |
| `yarn dev` | development server; serves the live release's files from `data/` |
| `yarn lint` | lint |
| `yarn typecheck` | type check |
| `yarn test` | build twice (synthetic data into `.fixture-out/`, then the normal `out/`), then run tests |
| `yarn build` | static export to `out/`, then copy the release files to `out/data/` |
| `yarn data:ingest` | build a data release under `data/` ([pipeline](docs/data-pipeline.md)) |
| `yarn start` | serve `out/` at http://127.0.0.1:3000 (build first) |

## Layout

| path | holds |
|---|---|
| `app/` | Next.js pages |
| `lib/` | schemas, search, place data and UI strings |
| `pipeline/` | data pipeline and release export |
| `test/` | tests |
| `docs/` | decisions, data source research, screenshots |
| `prototype/` | 3D population prototype, with its own commands |

## Links

- [Contributing](CONTRIBUTING.md)
- [Code licence](LICENSE)
- [Data licences](DATA_LICENSES.md)
- [Security](SECURITY.md)
- [Decisions](docs/adr/)
- [Data pipeline](docs/data-pipeline.md)
- [Data runbook](docs/runbooks/data.md)
- [Launch checklist](docs/launch.md)
- [Data source feasibility](docs/data-sources/feasibility.md)
- [Prototype](prototype/README.md)
