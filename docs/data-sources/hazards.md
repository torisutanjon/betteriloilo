# Flood, landslide and storm surge hazards

`/hazards/` maps modelled hazard from Project NOAH. It is not a forecast or a warning, it is not for judging a single site, and it holds no evacuation data. A blank area does not mean safe.

## Source

- [bettergovph/project-noah-hazard-maps](https://huggingface.co/datasets/bettergovph/project-noah-hazard-maps) at `3820095a7e40b6bc852390d43a8c6d368d6fe081` (2026-04-11).
- Licence: ODbL 1.0, with attribution to Project NOAH and contributors, share-alike (`NOAH_License.pdf`).
- Files: `PMTiles/layers/flood_100yr.pmtiles`, `landslide.pmtiles` and `storm_surge_ssa4.pmtiles`. Only byte ranges are fetched, each pinned by sha256, in `pipeline/adapters/hazard.ts`.
- A new revision moves the ranges: change the revision, ranges, hashes and published date together.

## Rules

- Zoom 10, tiles x 858-862 and y 478-482, stored unzipped and otherwise unchanged, named like `flood-100yr-10-858-478`.
- Landslide zooms 7 to 9 are not used: the source drops features there.
- Level 1, 2, 3 means Low, Medium, High: property `Var` for flood, `HAZ` for the others. Another value stops the run.
- The map masks everything outside Iloilo, so Guimaras is not shown. The downloadable tiles are rectangles and are not clipped.

## Limits

- The source does not date each model; the period shown is the date of the packaging.
- Zoom 10 tiles are generalised (tippecanoe), so small patches can be merged or lost.
- The source disagrees with itself on the storm surge advisory 4 height (README: over 5 m; `metadata_stormsurge.txt`: over 4 m), so no height is stated.
