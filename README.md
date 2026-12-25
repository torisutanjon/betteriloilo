# BetterIloilo

An independent civic project to make public data about Iloilo Province and Iloilo City easier to find and check.

This is not an official government website. It is not endorsed by BetterGov.

## Status

In development. No data is published yet. The site is one placeholder page.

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
| `yarn dev` | development server |
| `yarn lint` | lint |
| `yarn typecheck` | type check |
| `yarn test` | build, then run tests |
| `yarn build` | static export to `out/` |
| `yarn start` | serve `out/` at http://127.0.0.1:3000 (build first) |

## Layout

| path | holds |
|---|---|
| `app/` | Next.js pages |
| `test/` | tests |
| `docs/` | decisions, data source research |
| `prototype/` | 3D population prototype, with its own commands |

## Links

- [Contributing](CONTRIBUTING.md)
- [Code licence](LICENSE)
- [Data licences](DATA_LICENSES.md)
- [Security](SECURITY.md)
- [Decisions](docs/adr/)
- [Data pipeline](docs/data-pipeline.md)
- [Data source feasibility](docs/data-sources/feasibility.md)
- [Prototype](prototype/README.md)
