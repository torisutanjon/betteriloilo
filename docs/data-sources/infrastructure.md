# Infrastructure records

`/infrastructure/` and its place pages group released [budget lines](budget.md) by place. No new data is fetched. They are budget records: they do not show whether work started or finished, or who the contractor is.

## What is shown

- DPWH lines, except FY2027 lines that carry an expense class (office costs).
- Department of Agriculture lines that name farm-to-market roads. This is budget data, not BAFE data.
- Irrigation lines of government corporations, mostly the National Irrigation Administration.

Records with one upstream id are one record across years; enacted and proposed records are never merged. No amounts are summed. Town totals are on the place pages: see the exception in [budget lines](budget.md).

## Places

A record is placed on each municipality or component city named before ", Iloilo" in its title, and City of Iloilo records on the City. The place is approximate: it is the whole municipality or city, not the project site. A record naming two places is one project with one cost. Records naming none are under `/infrastructure/not-placed/`.

## Sources

| source | gives | used |
|---|---|---|
| BetterGov.ph Budget API | enacted and proposed budget lines, CC BY 4.0 | yes |
| DPWH mirror, data.bettergov.ph dataset #19 | DPWH project records | no: DPWH terms are unread and the credited scraper bypasses blocks |
| transparency.bettergov.ph | DPWH project JSON | no: its terms are CC BY-NC-ND 4.0, effective 2026-10-07, so it is not reshaped |
| api.dpwh.bettergov.ph | a proxy to the DPWH API | no |
| Flood control, data.bettergov.ph dataset #2 | flood control projects | no: a candidate after the upstream terms are read |
| BAFE FMR Watch | farm-to-market road monitoring | no: blocked |

`robots.txt` on data.bettergov.ph and transparency.bettergov.ph returned the app's HTML, not rules.
