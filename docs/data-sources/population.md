# Population, 2024 census

Dataset `population-2024`: one count per area of the [boundaries](boundaries.md) dataset. Rights are `unverified`, so no data file is released.

## Source

- Population: Philippine Statistics Authority, 2024 Census of Population (as of 1 July 2024), via the [philippines-psgc-shapefiles](https://github.com/faeldon/philippines-psgc-shapefiles) mirror (MIT).
- Pin: `data/psgc/2026-3q/psgc.csv` at `958e44cf67532cc687adaab37c71a1f7d27ae153`, sha256 `83cbac96063b9227994b5fd17f791a3ac9ddac76427b3b01c3fe5a2a9f2f796b`.
- Terms: PSA population terms NOT VERIFIED.

## Rules

- Rows are matched by 10-digit PSGC code. Every registry area needs exactly one row.
- A blank or `#N/A` value is `unavailable`. Anything else that is not a whole number stops the run.
- Each area with areas under it is compared with their sum. A difference stops the run. If any of them is unavailable, the parent is flagged `total-not-reconciled` instead.
- The City of Iloilo is reported separately and is not part of the province total.

## Evidence

Live run of the pipeline on 2026-12-25:

| check | result |
|---|---|
| area codes matched | 1946 |
| blank or `#N/A` values | 0 |
| totals of the 43 province units and the City of Iloilo equal to their barangay sums | 44 of 44 |
| sum of the 43 province units, equal to the province total | 2,082,616 |
| City of Iloilo | 473,728 |
| `0603006029`, listed as `Fuentes*` (Banate) | 0; the mark is not explained |

## Open

- Values are not yet checked against the PSA publication.
- PSA terms of reuse.
