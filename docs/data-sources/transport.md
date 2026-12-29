# Transport terminals and main roads

`/transport/` shows terminals and main roads mapped by OpenStreetMap volunteers. It is not an official list, and it holds no routes, schedules or fares.

## Source

- The same export, revision, licence and credit as [culture and heritage](culture.md): [bettergovph/ph-osm-pmtiles](https://huggingface.co/datasets/bettergovph/ph-osm-pmtiles) at `9877f819bcc719f9160e7e09bf4a9ca5ddbebf5e`, ODbL 1.0.
- Ten byte ranges: the header and zoom 12 ranges used for culture (terminals), and five zoom 13 ranges (main roads). Each is pinned by sha256.
- A new export moves the ranges: change the revision, ranges and hashes together in `pipeline/adapters/osm.ts`.

## Rules

- `adm2_pcode` `PH06030` in every layer read: Iloilo Province and Iloilo City, no Guimaras.
- Layer `terminals` (zoom 12): `points_of_interest` with `amenity=bus_station`, all of `sea_ports`, and `airports` with `aeroway=aerodrome`. A missing name is shown as "Unnamed". Kept fields: OSM id, name, kind, area.
- Layer `main-roads` (zoom 13): `roads` lines tagged trunk, primary, secondary or tertiary. Kept fields: `highway` and `name`. All lines with the same two values form one feature.
- Coordinates of the road lines have 5 decimals (about 1 m, the precision of a zoom 13 tile), to keep the file small.

## Limits

- Volunteer-mapped: nothing is verified by this project.
- Iloilo International Airport (Cabatuan) is missing from the export: checked on 2026-12-29 in the zoom 12 tiles above, where the only aerodrome in the Province is Sicogon Airport.
- One facility can appear more than once, for example as a port area and as a ferry terminal.
- Road lines are cut at tile edges and overlap there: never count or measure them.
- LTFRB data, Local Public Transport Route Plans (LPTRP) and SafeTravelPH are not used.
