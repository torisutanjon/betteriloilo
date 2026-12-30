# Schools, health facilities, police and fire stations

`/facilities/` shows facilities mapped by OpenStreetMap volunteers. It is not an official list.

## Source

- The same export, byte ranges, revision, licence and credit as [culture and heritage](culture.md): [bettergovph/ph-osm-pmtiles](https://huggingface.co/datasets/bettergovph/ph-osm-pmtiles) at `9877f819bcc719f9160e7e09bf4a9ca5ddbebf5e`, ODbL 1.0. Nothing more is downloaded.
- A new export moves the ranges: change the revision, ranges and hashes together in `pipeline/adapters/osm.ts`.

## Rules

- `adm2_pcode` `PH06030` (no Guimaras), zoom 12.
- Layer `points_of_interest`, by `amenity`:

| layer | `amenity` |
|---|---|
| `schools` | `school`, `kindergarten`, `college`, `university` |
| `health` | `hospital`, `clinic`, `doctors`, `health_post` |
| `police` | `police` |
| `fire` | `fire_station` |

- Also layer `health_facilities`, only rows with no `amenity` and `healthcare` of `hospital`, `clinic`, `health_post`, `birthing_centre`, `midwife` or `yes` (kind `health_facility`), in `health`.
- `education_facilities` is not used.
- Police entries named with "tanod" or "battalion" are dropped.
- One entry per OSM id and one point each; a mapped area becomes an approximate centre. A missing name becomes "Unnamed".
- Kept fields: OSM id, name, kind, area.

## Limits

- Volunteer-mapped: nothing is verified by this project. Public and private facilities are mixed.
- A missing place is not evidence that there is none, and a low count may mean unmapped. One facility can appear twice.
- Day care centres are sometimes tagged as schools. Pharmacies, dentists, laboratories, tanod outposts and evacuation centres are left out.
- Not for emergencies.
