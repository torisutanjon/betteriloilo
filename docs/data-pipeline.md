# Data pipeline

Downloads a pinned source, validates it and writes a versioned release under `data/`. `yarn build` puts the live release on the site.

## Commands

| command | does |
|---|---|
| `yarn data:ingest` | run every adapter and print the report. Exits 1 if any dataset is `failed` or `quarantined` |
| `yarn data:ingest --scheduled` | run only the permitted sources that are due, as the [scheduled workflow](runbooks/data.md) does |
| `yarn data:ingest --accept <sha256>` | publish the quarantined bundle with that fingerprint |
| `yarn data:rollback` | point `current` back at the previous release and print its version |

A dataset ends as `published`, `unchanged`, `quarantined` (the data was refused) or `failed` (it could not be fetched, or the run broke). A dataset that is refused or fails keeps its previous release.

## Layout

| path under `data/` | holds |
|---|---|
| `raw/<source>/<sha256>/` | downloaded bytes and how they were retrieved |
| `releases/<version>/public/` | `release.json`, plus data files for datasets whose rights are `permitted` |
| `releases/<version>/private/` | every bundle, whatever its rights |
| `current` | the live version |
| `quarantine/<dataset>/<fingerprint>.json` | refused bundles and the reasons |
| `report.json` | the last run, and when each dataset was last checked |

Publish only `public/`. `data/` is not committed. Set `BILO_DATA_DIR` to use another directory.

## Site export

`yarn build` reads the live release from `data/`, or from the directory in `BILO_DATA_DIR`.

- `/data/` lists each dataset of the release with its source, period, retrieval date, coverage, rights, known gaps and download links.
- After `next build`, `pipeline/export.ts` checks every file in the manifest against its hash and copies the files to `out/data/public/`, and the manifest to `out/data/release.json`. A mismatch fails the build. `private/` is never read.
- Without a release the page says so and nothing is copied.

`yarn test` builds twice: first with a synthetic release into `.fixture-out/`, then normally, so `out/` holds no synthetic data.

## Datasets

| dataset | rights | released files |
|---|---|---|
| `boundaries` | permitted | `boundaries.json`, layers `iloilo-province`, `iloilo-city`, `municipalities`, `barangays`, and `areas.csv` |
| `population-2024` | unverified | none |
| `budget-gaa` | permitted | `budget-gaa.json` |
| `budget-2027-proposed` | permitted | `budget-2027-proposed.json` |

`areas.csv` is derived from the areas of a permitted dataset. It carries no credit: that is on the `/data/` page and in the manifest.

See [boundaries](data-sources/boundaries.md), [population](data-sources/population.md) and [budget](data-sources/budget.md) for credits and limits.

### Area registry

A dataset with `areasFrom` carries no areas of its own: its observations and budget lines refer to the areas of the named dataset. `population-2024` and both budget datasets take them from `boundaries`.

- The named dataset runs first; `pipeline/sources.ts` lists it first. If it has no release, the dependent dataset is `failed` at `discover`.
- Publishing throws, and `current` stays as it was, if any observation or budget line names an area the registry does not have. This includes a registry update that removes an area: `--accept` takes one fingerprint, so the registry and its dependent cannot be accepted together.

### Paged sources

A target may name the URL of its next page. A run stops with `failed` past 50 files for one dataset.

## Adding a source

1. Read the host's `robots.txt` and terms. Record what you found and the date.
2. Check the rights. Leave `rights.status` as `unverified` unless reuse is clearly allowed; then no data file is released.
3. Write an adapter in `pipeline/adapters/`, with a test that uses a small fixture. List the fixture in [DATA_LICENSES.md](../DATA_LICENSES.md).
4. Add the adapter and its URL prefix to `pipeline/sources.ts`. Only listed `https` prefixes are requested.

## Reviewing quarantine

1. Read the reasons in the report, then the file under `quarantine/`. Compare it with the current bundle in `releases/<version>/private/`.
2. If the change is correct, run `yarn data:ingest --accept <fingerprint>`.

`--accept` overrides drift, a missing area, an unreadable previous bundle and a rolled-back bundle. It never overrides a pinned-hash mismatch, a schema error or an empty result. A new upstream file needs its pin updated in the adapter first.

## Rollback

`yarn data:rollback` returns to the previous release. The bundle you left is quarantined if a later run produces it again.

## Known limits

- A rights downgrade is withdrawn by the next run, even if that run is refused or fails. Older releases still hold their files, and a rollback can point `current` back at one until the next run.
- Snapshot provenance records the first retrieval of identical bytes, so a re-pin to a new URL with the same content keeps the old URL.
- The only copies of `data/` are yours and the [workflow's saved state](runbooks/data.md).
- One run at a time: there is no lock. The workflow's concurrency group covers CI runs only.
