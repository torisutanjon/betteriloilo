# Town view: clickable 3D map, metric panel and universal search

Status: draft for Tristan's review, 2026-12-29. Code read at `origin/develop` (`c269800`); local `develop` has no app code. Data measured on release `2026-12-29.4`.

## 1. Intent and why
Tristan's words, condensed: the map is not interactive enough, there is "no design", and he wants a search bar. Click a town, the camera flies in, and its data stands up in 3D. Pick a metric and get the detail on the right and on the map. Words and numbers must remove confusion; graphs serve visual people.

Today `/map/` is a page of checkboxes. A click only outlines a town, and the jump is not animated (`fit()` uses `animate: false`).

**Met when:** a first-time visitor finds a town by click or search, sees which barangays are named in national budget lines and for how much, and can say what the figure does *not* cover.

## 2. Goals, non-goals, anti-goals
**Goals**
- A town view for all 43 province towns/cities and Iloilo City.
- First metric: enacted national budget lines, 2022-2026 together, with a year filter.
- A right-hand panel with total, explanation, charts and every line with its source.
- One search bar on every page.
- A real visual design, starting with the map.

**Non-goals (now)**
- Town hall (LGU) budgets: BILO-021 is blocked.
- Population or per-person figures: PSA terms are unverified and no population file is released.
- deck.gl, Three.js, terrain, basemap tiles, arcs, or a real surface heat chart.
- The oxlint/TypeScript update.

**Anti-goals**
- Never call this "the town's budget". Label: "National budget lines naming this town".
- Never add enacted and proposed money, or the FY2027 stages to each other.
- Never show "no line found" as "PHP 0 received".
- Never hide money that could not be placed, or spread it evenly over barangays.
- Never make 3D the only way to read a number.

## 3. Constraints
- **Existing rule in conflict.** `BILO-018-design` says "No totals: lines can be merged or nested". The site prints "No totals are given" (`lib/strings.ts:112`), and BILO-022 repeats "no pesos summed". A money map needs sums, so Tristan must approve an exception (Q1). Approved by Tristan, 2026-12-29.
- Static export only: no server. GET route handlers marked `force-static` export to files (installed Next docs, 95%).
- `out/` is 171 MB and 8,171 files; `places/` is 82 MB of that. Do not add content to all 1,946 place pages.
- Data comes from `public/`, never `private/`. Money is integer centavos; PSGC codes are strings.
- Without WebGL or JavaScript, the flat map, links and text must still work.
- The 30 FPS lower-tier target was **never measured** (ADR 0003). Desktop: 100.6 FPS with 44 extruded areas.
- Throttled LCP on `/map/` was 3.0 s uncompressed and 1.4 s with gzip.

## 4. What the data supports
Read-only prototype matcher over enacted 2022-2026 lines. Counts are exact for that prototype; expect the final matcher to move them a few points (85%).

| | lines | PHP |
|---|---|---|
| All enacted lines naming Iloilo | 2,861 | 81.8 bn |
| Placed on a town by the existing `placesIn()` rule, or City | 2,239 (78%) | 46.0 bn (56%) |
| of those, naming exactly one barangay | 1,207 (54%) | 14.0 bn (30%) |
| of those, naming several barangays | 108 | 2.6 bn |
| name appears only in a school, road or river name | 144 | 3.7 bn |
| of those, no barangay found | 779 | 25.7 bn |
| of those, naming two towns | 1 | under 0.1 bn |

**Most placed money (about 70%) has no single barangay.** The unplaced share is a main figure, not a footnote.

- 831 of 1,901 barangays have at least one single-barangay line.
- Match rate by town, share of lines: Carles 90%, San Rafael 88%, Bingawan 87%, Santa Barbara 76%, Oton 25%, Guimbal 24%, San Joaquin 23%, **Iloilo City 22%**, Miagao 19%.
- Santa Barbara: 50 lines, PHP 696 M; 38 name one barangay (49% of pesos), 3 name several. The earlier "41 of 55" used a looser text search. It included lines for Zarraga, Miagao's Barangay Sta. Barbara, and an Iloilo City canal.
- The 35.7 bn placed on no town includes national expressway funds (over 1 bn a year) and the 5.76 bn Jalaur project (2026).
- 129 lines are upstream merges (`mergedLines` above 1), 98 of them placed on a town. 94 project ids recur across years. Three pairs share a normalised title and year but differ in amount: keep both, list them in the build report.
- 95% of lines are DPWH, 4% Department of Agriculture. This is mostly public works, and the page must say so.

**Coordinates in titles** exist only in 2026 (200 lines) and 2027 (238). Where one barangay was also named, the point fell inside it 326 times and outside 47 times.

| Other metric | Level | Verdict |
|---|---|---|
| Number of enacted lines | town, barangay | yes, same data |
| FY2027 proposed, one chosen stage | town, barangay | later, separate metric |
| Culture places (168; 106 in the City) | point | yes, as dots; coverage uneven |
| Terminals (53) | point | yes, as dots |
| NIA irrigation (19, 17 towns, no coordinates) | town | panel only |
| Flood, landslide, storm surge | area | existing overlay; per-barangay share needs a new pipeline step |
| Population | any | not publishable |

## 5. Approaches
- **A. Extend MapLibre (chosen).** `fill-extrusion` is built in, already prototyped, and reuses the click, URL and fallback code.
- B. deck.gl: better spikes and arcs, but a second renderer and more JavaScript.
- C. Three.js: most freedom, but we rebuild picking, camera and labels.

A also covers the spike look: a spike is a small equal-base polygon at a barangay's centre, extruded. deck.gl is only needed for arcs or a smooth surface.

## 6. Decided how
**Route and state.** Stay on `/map/`; `?place=<psgc>` already exists. Add `metric` and `barangay` to `State`, `parseState` and `toQuery` in `lib/explorer.ts`. Unknown values are dropped, as now. Opening a town uses `pushState` so Back returns to the province; filters keep `replaceState`.

**Matching: `lib/barangays.ts`, server only, run at build.**
1. Get the town from `placesIn()`, or the City from `areaId`. Do not write a second town matcher.
2. Search only that town's barangays, which removes cross-town collisions ("Poblacion" exists in 16 towns).
3. Normalise both sides: accents, `Brgy/Bgy/Bga`, `Sta./Sto.`, `Pob.`, hyphens, and Roman/Arabic numerals after Zone or Barangay ("Zone II" = "Zone 2"). Keep `Sta. 2+942` as a road station, not "Santa".
4. Longest name wins ("Cadagmayan Norte" before "Cadagmayan").
5. Accept a name only after a barangay marker, or as a whole comma-separated part. "Tinigban Integrated School" does not count.
6. If the title marks more barangays than were matched, or names another town, do not treat it as one barangay.
7. Iloilo City repeats five names across districts (San Isidro, San Jose, San Pedro, Luna, Tabuc Suba). Require the district; otherwise leave unplaced.
8. Coordinates never place a line: they cover only recent years and disagree 13% of the time. Disagreements go in the build report.

**Buckets.** Each line lands in exactly one per town, whole:
`one barangay` | `several barangays (shared)` | `town-wide / barangay not stated`.
Only the first gives height. The panel always shows all three. A line naming two towns appears in both, marked shared, and is excluded from both totals. Test: buckets sum to the town total in centavos, and no line id repeats.

**Labels.** Total: "Added up by BetterIloilo from N budget lines". Always beside it: "Money set aside in the national budget. Not the town's own budget, not proof it was spent or built. Only lines naming Iloilo are included." Merged lines keep "covers N lines".

**Data delivery.** One static JSON per town from a `force-static` route handler with `generateStaticParams`, fetched when a town opens: every barangay (code, name, amounts by year) and every line (title, agency, year, centavos, bucket, source URL). Geometry reuses the published `barangays.geojson` (875 KB, 143 KB gzipped), loaded on first town open and filtered to that town's codes.

**3D.**
- Height is linear in pesos, with no log or square root. The scale is set per town from its all-years maximum, so changing year does not rescale. The legend says heights are not comparable between towns.
- Colour repeats the same value in printed classes. Barangays with no line stay flat and are labelled "no line found".
- Two forms: **Blocks** (extruded barangays) and **Spikes** (equal bases). Large barangays look bigger as blocks, so spikes become the default once they ship.
- MapLibre does not interpolate data-driven values (checked in 6.23.1 source). Growth animates by multiplying height by a 0-to-1 factor per frame, about 600 ms.
- Camera: `fitBounds` at pitch 50, about 1.6 s, with padding for the panel. MapLibre skips the flight under reduced motion; our height animation must check it too.
- Enable rotate and pitch in the town view, with visible buttons for rotate, tilt, reset and "Back to all Iloilo". Keep `cooperativeGestures`.

**Charts.** SVG and CSS, no library: a split bar for the three buckets, columns by year, ranked bars by barangay. Each has a one-sentence takeaway and visible numbers. Year columns say coverage differs by year.

**Search.** In `app/layout.tsx`, so on every page. The index is one static JSON (1,946 places, about 75 KB raw, plus site pages), fetched on first focus. Reuse `matches()` from `lib/catalog.ts` and add `Sta./Sto.` aliases. Results always show the town ("Poblacion, Carles"). A town opens the town view; a barangay opens its town with that barangay selected. Without JavaScript, show a link to `/places/`. Budget-title search comes later.

**Fallback and accessibility.** The panel must not depend on WebGL (today all controls disappear without it). The same summary and table are server-rendered on the 44 town pages under `/places/<psgc>/`, linked from the flat map. Barangays are selectable from the ranked list, so the canvas is never the only control. Announce town and metric changes and context loss; `/map/` does not announce loss today.

**Mobile.** Below 700 px the panel is a sheet under the map, not over it. Blocks only, one town at a time, no antialiasing change. If the test phone stays under 30 FPS, open flat with a "Show 3D" button.

**Reused:** `explorer.tsx` (map, click, URL), `style()` and `showHazard()`, `loadMapLibre()`, `placesIn()`, `readBudget()`, `unitShapes()` bounds, `peso()`, `matches()`, `Provenance`. Split the town panel into its own file; `explorer.tsx` is already 14 KB.

## 7. Visual direction: "Relief table at night"
The map is a dark stage where money is the only bright thing. The reading panel is light paper.

| Role | Colour |
|---|---|
| Sea / land / outline | `#0E1B2A` / `#1F3347` / `#6F8AA3` |
| Value, low to high | `#C9574F` `#E07A3F` `#F2A93B` `#FFE08A` |
| Selected | `#4FB3BF` |
| Panel / text / muted / link | `#FBF8F2` / `#16202B` / `#51606E` / `#0B5C6B` |

Computed contrast: the lowest value colour is 3.06:1 on land; panel text is 6.1:1 or better. Hazard colours clash with this ramp, so a hazard overlay flattens the money layer.

**Type.** Archivo (variable, open licence; builder confirms licence and tabular figures) for headings and numbers, self-hosted. System font for body text. The town total is the largest thing in the panel.

```
Desktop                                      Phone
+--------------------------------------+     +----------------+
| BetterIloilo  [ Search a place... ]  |     | [ Search ]     |
+-------------------------+------------+     +----------------+
| < All Iloilo            | SANTA      |     |   3D map       |
|                         | BARBARA    |     |   (55% high)   |
|     3D town,            | PHP 696 M  |     | [rotate][tilt] |
|     neighbours dim      | 50 lines   |     +----------------+
|                         | [split bar]|     | SANTA BARBARA  |
| [Blocks|Spikes]         | [by year]  |     | PHP 696 M      |
| [rotate][tilt][reset]   | [ranking]  |     | [split bar]    |
| legend + scale          | [lines]    |     | [ranking] ...  |
+-------------------------+------------+     +----------------+
  Metric [Money v]   Year [2022-2026 v]
```

Motion: one flight, one rise, then stillness. No idle spin or looping glow. The rest of the site gets the type, header and panel colours, not the dark stage.

## 8. Slices
1. **Town money, no 3D.** `lib/barangays.ts` with tests, build report, buckets, summary and table on the 44 town pages, corrected labels. Useful alone and proves the numbers.
2. **Town view in 3D.** Click, flight, blocks, panel, year filter, fallback, map palette. This is the first visible "wow"; ship it right after 1.
3. **Universal search** in the header.
4. **Visual pass:** fonts, header, other pages.
5. **Spikes and more metrics:** line count, culture and terminal dots, irrigation panel.
6. **Later, separate decisions:** FY2027 proposed, hazard share per barangay, deck.gl arcs, budget-title search.

Each slice starts with a failing test and passes `yarn lint`, `yarn typecheck`, `yarn test`. Slice 2 also needs a run on a real mid-range Android phone.

## 9. Left to the builder
File split inside `app/map/`, JSON field names, class breaks, height factor, easing, exact copy, and how the build report is stored. **Not** left open: bucket rules, enacted/proposed separation, the labels' meaning, linear height, the no-WebGL path, no new library.

---

# Calls I made
- **Slice 1 has no 3D.** The matcher decides whether the 3D is true. Slices 1 and 2 can be reviewed together. 90%
- **Names place money, coordinates do not.** 92%
- **Shared lines stay whole and unsplit**, with no height. 92%
- **Linear height, scaled per town.** 90%
- **Town view stays on `/map/?place=`**; `/places/<psgc>/` is the readable twin. 93%
- **Spikes are possible in MapLibre**, so deck.gl can wait. 92%
- **Dark map, light panel** is a taste call, not a finding.

Not verified: phone performance, Archivo's licence and figures, and the final matcher's precision. I read about 50 sample matches by eye; there was no labelled check.

# Questions only Tristan can answer
1. **May the site add up pesos?** This reverses the recorded "No totals" rule (BILO-018, BILO-022). I recommend yes, for enacted lines per town and barangay only, with the label in section 6. Without a yes, the map can only show line counts. Approved by Tristan, 2026-12-29.
2. **Is "dark map, light panel" the look you want?** I would show one static mock-up before slice 2. Approved by Tristan, 2026-12-29.
3. **Which Android phone can you test on?** The 30 FPS target has never been measured.

## Changed in slice 2 (2026-12-29)

- The town view opens on 2026. "2022 to 2026 together" is one choice away.
- The tallest spike is the largest area in the current view, still linear. The legend gives that amount and says heights are not comparable between years or towns.
- Spikes are built now and are the default, with a Blocks switch.
- There are two metrics: money and number of budget lines.
- In the province view, towns stand by their own total. No provincial sum is shown.
- There are four graphs: split bar, year columns, ranked bars and a dot plot of every line.
