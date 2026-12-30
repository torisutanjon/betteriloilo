# Launch draft (BILO-038)

Nothing here has been done. Nothing is deployed, no message is sent, and hosting is not approved.

## Checklist

- [ ] Maintainer approves hosting, domain and any recurring cost (check the provider's current price and limits)
- [ ] Coordination message below reviewed, addressed and sent by the maintainer
- [ ] Data manifest table below reviewed
- [ ] `/about/`, `DATA_LICENSES.md`, `README.md` and `SECURITY.md` read and accepted
- [ ] Decide on the PSA population fixtures, manifest and screenshots committed to the repository ([licences](../DATA_LICENSES.md): terms NOT VERIFIED)
- [ ] Branding reviewed: no BetterGov subdomain or branding without community approval
- [ ] Data runbook owner named ([runbook](runbooks/data.md): `TBD`)
- [ ] `Data` workflow bootstrapped and one run observed
- [ ] `yarn lint && yarn typecheck && yarn test` passes on the commit to publish
- [ ] Build reproduced from a fresh clone: `yarn install --frozen-lockfile`, restore or ingest `data/`, `yarn build`
- [ ] Take-down rehearsed
- [ ] Production checked after publishing: pages, downloads, `/data/release.json`, a hazard tile
- [ ] Host sets `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` and HSTS (GitHub Pages cannot set custom headers)
- [ ] Private vulnerability reporting, Dependabot alerts and a branch ruleset are on

## Data manifest review

Release `2026-12-29.4` (published 2026-12-29), the local release when this was written; `facilities` was added in `2026-12-30.3`. No release is deployed. Rights are as the release manifest states them. Review again if the release published differs.

| dataset | records | period | rights | licence | attribution | files | reviewed |
|---|---|---|---|---|---|---|---|
| `boundaries` | 1946 | 2026-Q3 | permitted | CC BY 3.0 IGO (boundaries); MIT (matching and simplification) | Philippines - Subnational Administrative Boundaries (COD-AB), NAMRIA and PSA via OCHA, CC BY 3.0 IGO; PSGC matching and simplification by James Faeldon (MIT). Modified. | 6 | [ ] |
| `population-2024` | 1946 | 2024-07-01 | unverified: PSA population terms not verified | MIT (mirror); PSA population terms not verified | Population: Philippine Statistics Authority, 2024 Census of Population (as of 1 July 2024), via the philippines-psgc-shapefiles mirror (MIT). | 0 | [ ] |
| `budget-gaa` | 3975 | 2020/2026 | permitted | CC BY 4.0 | BetterGov.ph Budget API | 1 | [ ] |
| `budget-2027-proposed` | 1476 | 2027 | permitted | CC BY 4.0 | BetterGov.ph Budget API | 1 | [ ] |
| `irrigation` | 19 | 2026 | permitted | Public domain unless otherwise stated (statement on the NIA site) | National Irrigation Administration (NIA), NIA Flow | 2 | [ ] |
| `culture` | 168 | 2026-10 | permitted | ODbL 1.0 | © OpenStreetMap contributors; export by the Humanitarian OpenStreetMap Team (HOT), packaged by BetterGov.ph | 2 | [ ] |
| `transport` | 418 | 2026-10 | permitted | ODbL 1.0 | © OpenStreetMap contributors; export by the Humanitarian OpenStreetMap Team (HOT), packaged by BetterGov.ph | 3 | [ ] |
| `facilities` | 1556 | 2026-10 | permitted | ODbL 1.0 | © OpenStreetMap contributors; export by the Humanitarian OpenStreetMap Team (HOT), packaged by BetterGov.ph | 5 | [ ] |
| `hazards` | 420 | 2026-04 | permitted | ODbL 1.0 | Project NOAH and contributors; PMTiles packaging by BetterGov.ph | 73 | [ ] |

## Take-down

The host is not chosen: these steps assume GitHub Pages.

1. Whole site: in the repository settings, Pages, unpublish the site. Remove the custom domain's DNS records too, so the name cannot be claimed by another Pages site.
2. Bad release: run `Data` with `command: rollback` ([rollback](runbooks/data.md#rollback)), then build and publish again. The `Data` workflow does not deploy.
3. Bad code: publish a build of the previous good commit.
4. A dataset must be withdrawn: follow [rights downgraded](runbooks/data.md#a-datasets-rights-are-downgraded), then build and publish without it. The assets of the `data-state` release are public and need deleting as well.
5. Confirm the removed URL no longer answers. Copies already downloaded cannot be recalled.
6. Record what was removed and why in an issue, with no personal data.

## Hosting suggestion (pending approval)

GitHub Pages with a custom domain. The site is a static export and uses root-absolute URLs (`/data/...`), so it needs a custom domain or a Next.js `basePath` change (which must also cover hand-written URLs): a project page under `/betteriloilo/` would break links as built. No domain is chosen or bought. No deploy workflow exists.

## Draft message (UNSENT)

Recipients are not filled in. The [BetterLGU directory](https://lgu.bettergov.ph/) listed Iloilo-area sites including Miagao, Leganes, Dumangas and Sara when probed on 2026-12-25 ([registry](data-sources/registry.md)); confirm who maintains them before sending.

> To: [BetterLGU community contact] and [maintainers of existing Iloilo sites]
>
> Subject: BetterIloilo, a provincial data project: coordination before launch
>
> Hello,
>
> I am working on BetterIloilo, an independent project that makes public data about Iloilo Province and Iloilo City easier to find and check. It is not launched yet. The code is at https://github.com/torisutanjon/betteriloilo.
>
> It is not an official government website and is not endorsed by BetterGov or any government.
>
> Before launching I would like to know:
>
> - whether it overlaps with your work, and whether we should link, share data or merge effort;
> - what the community expects about names, domains and branding;
> - whether anything in how I describe the project or credit sources should change.
>
> Thank you,
> [maintainer name]
