# Recorded earthquakes

`/earthquakes/` lists recorded earthquakes around Iloilo. It is not a forecast, a warning, a risk map or a damage record. For those, follow PHIVOLCS.

## Source

- [ANSS Comprehensive Earthquake Catalog (ComCat)](https://earthquake.usgs.gov/data/comcat/), U.S. Geological Survey, through `fdsnws/event/1/query.csv`. `robots.txt` was 404 on 2026-12-30.
- Terms: [USGS copyrights and credits](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits). USGS data is in the U.S. public domain. Events marked ISC-GEM come from the ISC-GEM Global Instrumental Earthquake Catalogue (International Seismological Centre and GEM Foundation), CC BY-SA 3.0.

## Rules

- Magnitude 4.5 or more, 9 to 13 degrees north, 121 to 124.5 degrees east, from 1900-01-01 to before the `END` date (UTC) in `pipeline/adapters/earthquakes.ts`. Newer events need `END` moved forward.
- A blank magnitude error stays unknown, never 0.
- The source's `updated` time is not kept, so an edit that changes nothing else does not change the release.
- Any change to the events is quarantined for review.

## Limits

- Old records are incomplete. More events in later decades mostly means more instruments.
- Magnitude types are not strictly comparable.
- Many depths are assumed values.
- Locations can be off by many kilometres. The distance to a town is from one point of the town to the epicentre, not to the fault, and says nothing about shaking.
