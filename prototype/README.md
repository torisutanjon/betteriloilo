# BILO-007 3D population prototype

Scroll-driven 3D map of Iloilo Province and the City of Iloilo, with 2024 population. Prototype only.

## Run

Needs Node >=22, python3 and unzip.

```sh
yarn install && yarn data && yarn test && yarn lint && yarn start
```

Then open http://127.0.0.1:5173

Screenshots: `../docs/prototype/`

## Sources

- Boundaries: https://github.com/faeldon/philippines-json-maps (release v1.1.1, `geojson-medres.zip`), licence CC BY 3.0 IGO (boundaries); MIT (matching and simplification).
- PSGC codes and 2024 population: https://raw.githubusercontent.com/faeldon/philippines-psgc-shapefiles/958e44cf67532cc687adaab37c71a1f7d27ae153/data/psgc/2026-3q/psgc.csv, licence MIT (mirror); PSA population terms not verified.
- Licence text: https://raw.githubusercontent.com/faeldon/philippines-json-maps/c723de5be61a2445cb1494d4f8c00ec211a30601/LICENSE, MIT.
- Census date: 2024-07-01. Pinned hashes and retrieval dates are in `manifest.json`.

Credits:

- Boundaries: NAMRIA and PSA via OCHA COD-AB (CC BY 3.0 IGO); PSGC matching and simplification by James Faeldon (MIT). Modified.
- Population: Philippine Statistics Authority, 2024 Census of Population (as of 1 July 2024), via the philippines-psgc-shapefiles mirror (MIT).

## Limitations

- No terrain: no licensed DEM is available.
- No map labels.
- JavaScript is required.
- The static server is plain `python3 -m http.server`: no compression, no caching headers.
- PSGC codes are provisional (from a mirror).
- PSA terms of use are unverified.
- Population comes from the mirror, not from OpenSTAT. Agents do not query OpenSTAT (see `../docs/data-sources/boundaries.md`).
- Tested only in headless Chrome with SwiftShader. No real GPU or phone was tested.

## Rollback

Delete `prototype/` and `docs/prototype/`.
