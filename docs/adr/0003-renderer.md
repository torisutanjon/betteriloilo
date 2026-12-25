# ADR 0003: MapLibre GL JS as the renderer

Status: Accepted (2026-12-25, maintainer)

## Decision
Use MapLibre GL JS 6.23.1 for the map and the 3D story, unless device benchmarks miss the targets below.

## Reason
- The story needs flat polygons, extrusions by population and camera moves. The BILO-007 prototype does these with MapLibre.
- CesiumJS is strongest at globe and terrain. No licensed DEM has been checked, so terrain is not used.
- No tiles and no paid service are used.
- Package facts from the npm registry, 2026-12-25 (unpacked size is the whole package, not what a browser downloads):

| package | version | licence | unpacked bytes |
|---|---|---|---|
| maplibre-gl | 6.23.1 | BSD-3-Clause | 28,612,393 |
| cesium | 1.148.1 | Apache-2.0 | 81,147,352 |

## Alternatives
- CesiumJS. Not prototyped and not benchmarked, so this ADR makes no performance comparison.

## Costs
Static hosting only. No host has been chosen.

## Rights
Boundaries need attribution: NAMRIA and PSA via OCHA COD-AB (CC BY 3.0 IGO), PSGC matching and simplification by James Faeldon (MIT). Modified.

## Known limitations
- No terrain.
- The benchmark does not cover the globe projection.
- Map labels use the visitor's local fonts.
- Labels can repeat on units with several parts.
- Needs WebGL2; without it only the flat map and table are shown.
- PSGC codes are provisional and PSA population terms are not verified.

## Benchmarks
Targets from the spec (provisional): 60 FPS on desktop, 30 FPS on a lower-tier device. Method: "Benchmarks" in `../../prototype/README.md`.

| device | hardware / renderer | browser | viewport @ DPR | flight p95 ms (0, 1, 2) | sustained FPS | sustained p95 ms | long frames | JS heap | network |
|---|---|---|---|---|---|---|---|---|---|
| desktop | Intel Core i7-13700HX, 31.7 GB RAM, 165 Hz display; ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028E0) Direct3D11 vs_5_0 ps_5_0, D3D11) | Chrome 159.0.8154.113, Windows, headed | 1426x806 @ 1.5 | 10.0, 12.1, 12.3 | 100.6 | 16.3 | 0 | 22,928,711 bytes | 1,961,518 bytes transferred, 10 resources (local server, no compression) |
| lower-tier device | deferred by maintainer, not measured | deferred by maintainer, not measured | deferred by maintainer, not measured | deferred by maintainer, not measured | deferred by maintainer, not measured | deferred by maintainer, not measured | deferred by maintainer, not measured | deferred by maintainer, not measured | deferred by maintainer, not measured |

Desktop: 2026-12-25, median of 3 runs by sustained FPS (100.6, 99.3, 110.6), cache disabled, no warnings; JSON in `../benchmarks/desktop.json`. The display's refresh rate (165 Hz) caps FPS.

Dataset: `areas.geojson`, 149,508 bytes, 44 areas, plus 4 region features. The desktop run included those 4 neighbouring-province polygons, since removed from the map; it was not re-run.

Confidence: 75%. Accepted without a lower-tier measurement, so the 30 FPS target is unverified; the desktop figures are from the earlier data.
