# Data runbook

The `Data` workflow (`.github/workflows/data.yml`) runs `ingest --scheduled` every Sunday at 19:17 UTC (Monday 03:17 Manila). Owner: `TBD: maintainer`.

It does not deploy the site.

## Cadence

A scheduled run checks a source when it was never checked, its last check failed, or its interval (less one day) has passed. Set in `pipeline/sources.ts`.

| dataset | days |
|---|---|
| `budget-2027-proposed`, `irrigation` | 7 |
| `budget-gaa`, `culture`, `transport`, `facilities` | 28 |
| `boundaries`, `hazards`, `earthquakes`, `typhoons` | 90 |
| `population-2024` | 90, but never run: its rights are `unverified` |

A run with `accept` checks every permitted dataset.

`boundaries`, `culture`, `transport`, `facilities` and `hazards` are pinned to one revision: a check only proves the pinned file is still there, not that no newer one exists.

The site says "Last checked" with the date, and says so when the last check failed or a change is under review.

## State

State is the whole `data/` directory, saved as one `data-<run>-<attempt>.tar.gz` asset on the prerelease tagged `data-state`. The newest 10 are kept.

**The repository is public, so every asset is public.** Never upload a local `data/`: it holds population data whose reuse rights are not verified. The workflow refuses to save if it finds that data.

## First run (bootstrap)

1. Review any quarantine first. With no saved state there is no previous release, so **nothing is compared for drift** and the current source data is published as it is, including a change quarantined on your machine.
2. In Actions, run `Data` by hand with `bootstrap` on. Do not create the asset any other way.

A run without saved state and without `bootstrap` stops. `bootstrap` with saved state stops too.

## A run is red

The run is saved first, then exits 1. Read the report in the log.

- `failed`: the source could not be fetched, or the run broke. The previous version stays. It is retried at the next run.
- `quarantined`: the data was refused. The previous version stays. It is checked again when its interval has passed.
- Red at `Restore state`: there is no saved state, or GitHub could not be read. Nothing was changed.
- Red at `Save state`: if it names population data, **do not** upload anything by hand. Find how the data got there. Nothing was saved.

## Quarantine and accept

1. Take the fingerprint from the run's report. Fingerprints from your machine differ from those in the workflow.
2. Download the newest asset and read `data/quarantine/<dataset>/<fingerprint>.json` against `data/releases/<version>/private/<dataset>.json` ([how to review](../data-pipeline.md#reviewing-quarantine)).
3. If the change is correct, run `Data` by hand with `accept` set to the fingerprint.

## Rollback

Run `Data` by hand with `command: rollback`. It points `current` at the previous release and saves. The release you left is quarantined if a later run produces it again.

## Restore from an asset

Use this when the saved state itself is wrong. A run always restores the newest asset.

```sh
gh release view data-state --json assets --jq '.assets[].name'
gh release download data-state --pattern <name> --dir <empty directory>
gh release delete-asset data-state <newer name>
```

Download the newer assets before you delete them, then delete every asset newer than the good one.

## A dataset's rights are downgraded

The next run, scheduled or not, publishes a release without its public files. That does not remove everything: older releases and the private copy stay in `data/`, so they are still in the public `data-state` assets. To remove them, disable the schedule, delete the `data-state` release and its assets, then bootstrap again. Rebuild and publish the site as well. `Save state` then refuses to upload until the `data-state` release is deleted and bootstrapped again.

## Disable the schedule

`gh workflow disable data.yml`, or Actions, `Data`, "Disable workflow". Enable it again the same way.

GitHub also disables scheduled workflows in a public repository after 60 days without repository activity. Enable it again if that happens.

## Limits and cost

- One release asset is limited to 2 GiB. The state keeps every release, so it only grows. The local state on 2026-12-29 was 94 MiB compressed, population data included.
- Standard GitHub-hosted runners and release assets are free for public repositories, to be confirmed against GitHub's current pricing.

## Local rehearsal, 2026-12-29

A rehearsal on a copy of the local `data/` with `BILO_DATA_DIR`. It is **not** the live criterion: the workflow has not run on GitHub. `flow.nia.gov.ph` was blocked by a preload script, and the `irrigation` check in the copy was dated back 8 days so it was due. The `budget-2027-proposed` quarantine was not accepted.

```text
start     current 2026-12-29.4
run 1     ingest --scheduled, exit 1, current 2026-12-29.4
          boundaries, budget-gaa, irrigation, culture, transport, hazards: unchanged
          budget-2027-proposed: quarantined
          population-2024: not run
run 2     ingest --scheduled with flow.nia.gov.ph unreachable, exit 1, current 2026-12-29.4
          irrigation: failed (network error); no other dataset was due
rollback  exit 0, current 2026-12-29.3
```
