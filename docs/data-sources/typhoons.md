# Recorded typhoon and storm tracks

`/typhoons/` draws past storm tracks around Iloilo. It is not a forecast, a warning, a risk map or a damage record. For those, follow PAGASA.

## Source

- International Best Track Archive for Climate Stewardship (IBTrACS), version 04r01, western Pacific CSV, NOAA National Centers for Environmental Information. doi:10.25921/82ty-9e16.
- Downloaded by hand on 2026-12-30. Nothing in this repository requests an ncei.noaa.gov URL.
- Original file sha256: `39ab172fed56358977e8c41dcdaf15496a1941efb6c41c11064ecae9a8841571`. It is not committed.
- Committed input: `pipeline/inputs/ibtracs-iloilo.csv`, made by `node pipeline/ibtracs.ts <csv>`. Its sha256 is pinned in `pipeline/adapters/typhoons.ts`.

## Terms

The maintainer accepted these on 2026-12-30. They are not a named licence. NCEI states "full and open access" and that the data is "open for distribution to contribute to global tropical cyclone research". Commercial use falls under WMO Resolution 40.

## Rules

- Main tracks only, provisional ones included; spur tracks are dropped. An unknown track type stops the run.
- A storm is kept if it has a point 9 to 13 degrees north and 121 to 124.5 degrees east. Its points within 3 degrees of that area are kept.
- A blank wind or pressure stays unknown, never 0.
- Any change to the tracks is quarantined for review.

## Updating

Download the new file by hand, run `node pipeline/ibtracs.ts <csv>`, then update the input hash, `RETRIEVED` and `period` in the adapter and the hash above.

## Limits

- Wind is the Japan Meteorological Agency 10-minute value only, often blank.
- The strongest wind shown is within the map area, not the lifetime peak and not the wind felt in a town.
- Older tracks are incomplete; recent ones may be provisional.
- Distance is to the line of the storm centre; wind and rain reach much further.
- International names, not PAGASA local names.
