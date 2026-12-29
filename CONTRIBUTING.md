# Contributing

You do not need an AI tool or Hive to contribute.

## Setup

See [README.md](README.md) for requirements.

```sh
yarn install
yarn lint && yarn typecheck && yarn test
```

Next.js collects telemetry by default. To turn it off, set `NEXT_TELEMETRY_DISABLED=1`.

## Changes

1. Open an issue that states the problem. A maintainer gives it a `BILO-###` number.
2. Write a failing test first, then the change.
3. Branch `BILO-###-slug`. Commit `type: BILO-### - description`.
4. Open a pull request that links the issue. CI must pass.

## CI gates

| Gate | Covered by |
| --- | --- |
| Lint | `yarn lint` |
| Typecheck | `yarn typecheck` |
| Build | `yarn test` (its `pretest` builds twice: synthetic data into `.fixture-out/`, then the normal build into `out/`) |
| Schema validation | `test/schemas.test.ts` |
| Data quality | `test/run.test.ts` (drift, quarantine, rights), `test/store.test.ts` (hashes, rollback); these exercise the pipeline on fixtures |
| Accessibility smoke | `test/a11y.test.ts` (static checks on the exported home and catalog pages, not a full audit) |
| Catalog and export | `test/catalog.test.ts` (page content, hashes, unverified data stays out of the site) |
| Workflow hardening | `test/ci.test.ts` |
| Prototype | `yarn install --frozen-lockfile && yarn test && yarn lint` in `prototype/` |
| Dependency review | the `dependencies` job, pull requests only, fails on high severity or above |

### Branch protection for `main` (maintainer)

- Require a pull request before merging, with 1 approval.
- Require the status checks `verify` and `dependencies`.
- Do not allow force pushes.

GitHub does not let authors approve their own pull requests, so a solo maintainer cannot meet the approval rule alone. Add a second reviewer, or set required approvals to 0 until there is one.

## Hive (optional)

The maintainers track tickets with [Hive](https://github.com/torisutanjon/hive) 1.2.0. The shared context repository is private; a maintainer grants access.

## Sample ticket

> **BILO-000: show a "last updated" date on the homepage**
>
> - Goal: a reader can see when the page was last changed.
> - Non-goals: automatic dates, per-dataset dates.
> - Acceptance: the exported homepage shows the date without JavaScript.
> - Verify: `yarn lint && yarn typecheck && yarn test`
> - Rollback: revert the commit.

## Data submissions and corrections

Use an [issue form](https://github.com/torisutanjon/betteriloilo/issues/new/choose): data correction, broken link or missing dataset. Give the source URL, what it shows, and what is wrong or missing. A claim without a source is not published. Issues are public: include no personal data.

A maintainer checks the report against its source and edits or deletes any that holds personal data. An accepted correction ships in a new release and is added to the top of `corrections` in `lib/corrections.ts` (append-only, shown at `/feedback/`).

## Data rules

- Never fabricate data. Every value traces to a source.
- Store money as integer centavos.
- Store PSGC codes as strings.
- Check redistribution rights before committing data, and record them in [DATA_LICENSES.md](DATA_LICENSES.md).
- No personal data.

## AI agents

Agents never request `psa.gov.ph` hosts, or any host whose `robots.txt` bars AI crawlers.

## Secrets and questions

Do not commit secrets. When unsure about rights, data or scope, ask a maintainer before going on. Report vulnerabilities as described in [SECURITY.md](SECURITY.md).
