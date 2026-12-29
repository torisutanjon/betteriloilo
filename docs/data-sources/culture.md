# Attractions and heritage sites

`/culture/` shows places mapped by OpenStreetMap volunteers. It is not an official list.

## Source

- [bettergovph/ph-osm-pmtiles](https://huggingface.co/datasets/bettergovph/ph-osm-pmtiles), revision `9877f819bcc719f9160e7e09bf4a9ca5ddbebf5e`, file `ph_osm.pmtiles` (about 946 MB). The dataset card names the HOT export of 2026-10-13 and ODbL (read 2026-12-29).
- Credit "OpenStreetMap contributors" and the Humanitarian OpenStreetMap Team (HOT). Licence [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- Only five byte ranges are fetched (about 8 MB): the header with its directories, then the zoom 12 tiles around Iloilo. Each range is pinned by sha256. A server that answers with the whole file is refused.
- A new export moves the ranges: change the revision, ranges and hashes together in `pipeline/adapters/osm.ts`.

## Rules

- Layer `cultural_places`, `adm2_pcode` `PH06030` (no Guimaras).
- Kept: named features tagged `historic`, `tourism` museum, attraction or gallery, or `amenity` library or theatre.
- One entry per OSM id and one point each. A mapped area becomes the mean of its outer ring in the first tile holding it, marked `approximate` on the geometry.
- `adm3_pcode` `PH0603022` is Iloilo City; others become the municipality's PSGC id, which must be in the [boundaries](boundaries.md) dataset.
- Kept fields: OSM id, name, kind, area. No description, operator, website or address.
- One layer, `culture-places`, with the licence and credit inside the file. It is not merged with the CC BY datasets.

## Limits

- Volunteer-mapped: nothing is verified by this project. DOT and NHCP lists are not used.
- A missing place is not evidence that there is none.
