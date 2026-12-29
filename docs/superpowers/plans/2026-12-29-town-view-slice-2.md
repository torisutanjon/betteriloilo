# Plan: slice 2, town view in 3D

**Goal:** on `/map/`, clicking a town flies the camera in, its barangays stand up in 3D by money, and a right-hand panel shows the total, explanation, four kinds of graph and every line.

**Met when:**
- Click Santa Barbara: flight, spikes, 2026 panel. Year, metric and barangay change the map and panel together.
- Back returns to the province.
- With WebGL off, the panel still works.
- `yarn dev` shows the same thing as `yarn build`.
- lint, typecheck and test are green.

I read source and measured release `2026-12-29.4`. I ran no build and no browser. Lines marked (B) are proven only in dispatch 6.

## Where this departs from the spec, because of Tristan's words

| # | Spec | Plan | Why | Conf. |
|---|---|---|---|---|
| 1 | All years together first | Opens on 2026; "2022-2026" is one click away | "budget of this year" | 93% |
| 2 | Height scale fixed per town from the all-years maximum | Tallest spike = largest barangay in the **current** view. Still linear. Legend prints that amount and says heights are not comparable between years or towns; the year columns do that job | Santa Barbara's 2026 maximum is ₱10 M against ₱105 M for all years, so the spec's rule makes the opening view nearly flat | 90% |
| 3 | Spikes in slice 5 | Spikes now, as default, with a Blocks switch. Each is 12 stacked, narrowing tiers whose colour changes every quarter of the tallest | He attached spike maps | 93% |
| 4 | One metric | Two: money and number of lines. Both drive map, panel and graphs | "another metric" | 92% |
| 5 | Province view unspecified | Towns stand as spikes by their own total. No provincial sum shown | "not interactable as much as I want" | 91% |
| 6 | Three charts | Four: split bar, year columns (click a year), ranked bars (click a barangay), dot plot of every line | "Different kinds of graphs" | 92% |

- **Kept:** `/map/?place=` as the town homepage. A real `/town/` route adds router risk and shows the same screen. 90%
- **Not done:** a smooth 3D surface. It would invent values between barangays. 96%
- **Must stay visible:** most money has no single barangay. The map prints how much of the total is standing on it. In 2026, San Joaquin, Igbaras and Tubungan have no one-barangay line, so they need the empty message and an all-years button.

## Design facts

- **Animation:** use `feature-state` for height, not per-frame `setPaintProperty`, which forces a relayout for data-driven values. Height, base, colour and opacity all accept it in 6.23.1, and one id can drive many tiers (`feature_position_map.ts` returns every match). Year and metric changes then morph. 93% (B)
- **Remove `hash: 'v'`** (`explorer.tsx`): on Back, its `hashchange` would fight the flight. Shared links lose the exact camera, not the place. 91%
- **Widen `maxBounds`:** the current 1.6 degrees forces a zoom that crops the province on a wide screen. 90% (B)
- **Remove the `records` layer from `/map/`:** two different counts on one map confuse. It stays on the home story and `/infrastructure/`. 90%
- **Barangay codes** share their town's first 7 digits: 1,901 of 1,901.
- **Town JSON:** 6 to 129 KB, at most 11 KB gzipped. Route handlers export to `out/<route>` unchanged (`next/dist/export/index.js:738`). 95%
- **`yarn dev` cause:** nothing serves `data/releases/<live>/public` in dev; only `pipeline/export.ts` copies it. Fix: a route named `route.dev.ts`, which is a page only when the dev-phase config adds the `dev.ts` extension, so a production build cannot see it. It serves only files in the live manifest, after a hash check. Rejected: a `public/` folder or symlink, because Next copies that into `out/` and it would leak old releases. 91% (B)
- **Dev also drops `output: 'export'`.** With it, an unlisted path gives 500, but `checkTiles` needs 404 for absent tiles.

**Uncommitted files:** they do not affect this work. Installed Next, React, MapLibre, TypeScript and oxlint match the versions in `package.json`. 95%. Never stage them: the `yarn.lock` diff also drops the macOS, Windows and musl binaries, so committing it would hurt other contributors.

---

# Dispatches

All go to `hands-sonnet`, in order, each to a fresh worker. Put these rules in every dispatch:

> Test first, and show it failing. No new dependency. `git add` named files only; never `package.json`, `yarn.lock`, `package-lock.json`, `.stack-check/`, `AGENTS.md`. Commit `type: BILO-044 - ...` with no Co-Authored-By or Generated line. Never fetch, pull or push. UI copy goes in `lib/strings.ts`. Report in at most 15 lines. If the skeleton is wrong, stop and say so.

## 1. Serve release files in dev

First: `git checkout -b BILO-044-town-view-3d`, then run `yarn lint && yarn typecheck && yarn test` once and report the baseline.

**Files:** `pipeline/export.ts`, `next.config.ts`, new `app/data/public/[...path]/route.dev.ts`, `test/catalog.test.ts`, `README.md:26`

```ts
// pipeline/export.ts
type File = Release['datasets'][number]['files'][number];
// The two checks now inside exportRelease's map(), moved here. exportRelease calls it.
function readChecked(root: string, version: string, { path, sha256 }: File): Buffer;
// One file of the live release, or null if the manifest does not list it.
export function readPublic(dir: string, path: string): { body: Buffer; mime: string } | null {
  // 1. readLive(dir); null -> null
  // 2. find the file by exact path among release.datasets.flatMap(d => d.files); none -> null
  // 3. return { body: readChecked(...), mime: file.mime }
}
```
```ts
// next.config.ts
import type { NextConfig } from 'next';
const base: NextConfig = { trailingSlash: true, agentRules: false };
// In dev only, route.dev.ts files are routes: a build never sees them, so they cannot reach the export.
export default function config(phase: string): NextConfig {
  return phase === 'phase-development-server'
    ? { ...base, pageExtensions: ['dev.ts', 'tsx', 'ts'] }
    : { ...base, output: 'export' };
}
```
```ts
// app/data/public/[...path]/route.dev.ts
import { readPublic } from '../../../../pipeline/export.ts';
import { dataDir } from '../../../../pipeline/store.ts';
export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const file = readPublic(dataDir, ['public', ...(await params).path].join('/'));
  if (!file) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(file.body), { headers: { 'content-type': file.mime, 'cache-control': 'no-store' } });
}
```

**Tests** (`test/catalog.test.ts`, reuse its `temp` and `publish` set-up):
- `readPublic` returns a listed file.
- It returns null for `public/../private/set.json`, for an unlisted file placed in `public/`, for a dataset with `files: []`, and for a file only in an older release.
- It throws on a tampered file.
- The set of files under `.fixture-out/data/public/` equals the manifest's paths exactly.
- `config('phase-production-build')` has `output: 'export'` and no `pageExtensions`.

**Docs:** README row becomes "development server; serves the live release's files from `data/`".

**Verify:**
- `yarn lint && yarn typecheck && yarn test`.
- `yarn next dev -p 3100`, then curl: `/data/public/boundaries/municipalities.geojson` is 200, `/data/public/hazards/none.pbf` is 404, `/data/public/..%2f..%2fcurrent` is not 200. Stop only that server.
- If `route.dev.ts` is not picked up, stop and report.

**Commit:** `fix: BILO-044 - serve release files in dev`

## 2. State, sums and town files

**Files:** new `lib/town.ts`, `test/town.test.ts`, `app/map/towns/[file]/route.ts`; modify `lib/barangays.ts`, `lib/explorer.ts`, `test/explorer.test.ts`, `test/town-money-page.test.ts`

```ts
// lib/town.ts - safe in the browser: type-only import from barangays.ts
import type { Bucket, Sum, TownLine, TownMoney } from './barangays.ts';
export const YEARS: readonly string[] = ['2022', '2023', '2024', '2025', '2026']; // moved; barangays.ts re-exports it
export const LATEST = YEARS[YEARS.length - 1];
export const METRICS = ['money', 'lines'] as const;
export type Metric = (typeof METRICS)[number];
export type TownFile = {
  psgc: string; name: string; byTitle: boolean;
  credit: string;                             // "<attribution>, <licence>" of budget-gaa; CC BY needs it in the file
  barangays: { code: string; name: string }[]; // all of them, by name
  lines: TownLine[]; twoTowns: TownLine[];
};
export type Added = Omit<TownMoney, 'lines' | 'twoTowns'>;
// The adding-up half of townMoney, moved here so pages and map cannot differ.
export function addUp(lines: TownLine[], twoTowns: TownLine[], barangays: { code: string; name: string }[]): Added;
export function inYear(file: TownFile, year: string): TownFile;  // 'all' = unchanged; filters lines and twoTowns
export const valueOf = (sum: Sum, metric: Metric): number => (metric === 'money' ? sum.centavos : sum.lines);
// value / largest value; {} when nothing is above 0. Linear, never log.
export function shares(values: Record<string, number>): Record<string, number>;
export function byYear(lines: TownLine[]): { year: string; buckets: Record<Bucket, Sum> }[]; // always all YEARS
```
```ts
// lib/barangays.ts
// townMoney: keep the matching loop and the throw; collect rows; return { ...addUp(lines, twoTowns, own), lines, twoTowns }.
export function townFile(lines: BudgetLine[], town: Area, areas: Area[], credit: string): TownFile;
```
```ts
// lib/explorer.ts
// LAYERS: remove 'records'.
export type State = { layers: (typeof LAYERS)[number][]; year: string; place: string | null; metric: Metric; barangay: string | null };
export function parseState(query: string, places: string[]): State;
// year: one of YEARS or 'all', else LATEST. metric: one of METRICS, else 'money'.
// barangay: only with a place, /^\d{10}$/, not equal to place, and slice(0, 7) equal to the place's.
export function toQuery(state: State): string; // order layers, place, barangay, metric, year; LATEST and 'money' omitted
```
```ts
// app/map/towns/[file]/route.ts   ->  /map/towns/0603043000.json
export const dynamic = 'force-static';
export const dynamicParams = false;
export function generateStaticParams(): { file: string }[];
// one `${code}.json` per isTown area; [{ file: 'none.json' }] without places or budget-gaa (an export refuses an empty list)
export async function GET(_: Request, ctx: { params: Promise<{ file: string }> }): Promise<Response>;
// Response.json(townFile(...)), or Response.json(null) for none.json
```

**Tests:**
- Existing `barangays` and `town-money-page` tests pass unchanged.
- `addUp(...)` over `inYear` for each year sums to the all-years total, in centavos and per bucket.
- `shares({a: 50, b: 100})` is `{a: 0.5, b: 1}`; `shares({a: 0})` is `{}`.
- `parseState` and `toQuery` round-trip every field. `layers=records` is dropped. A barangay of another town is dropped.
- `.fixture-out/map/towns/0990100000.json` has 3 lines, 3 barangays and a credit containing `CC BY 4.0`. No `0990000000.json` exists.

`explorer.tsx` will not typecheck until dispatch 5. Make only the smallest edit that compiles there: drop the `records` branches and the third `parseState` argument, and map `'all'` in the year select.

**Verify:** lint, typecheck, test. **Commit:** `feat: BILO-044 - town data for the map`

## 3. The 3D stage

**Files:** new `lib/shapes.ts`, `test/shapes.test.ts`, `app/map/stage.ts`

```ts
// lib/shapes.ts - pure
type Ring = [number, number][];
export type Shape = { psgc: string; name: string; polygons: Ring[][] };
export function toShapes(features: { properties: { psgc: string; name: string }; geometry: any }[]): Shape[]; // type geometry as in lib/places.ts, not any
// A point always inside: take the polygon with the largest outer ring, cut it at its middle latitude
// (even-odd over all its rings), return the middle of the widest piece.
export function centre(polygons: Ring[][]): [number, number];
export const TIERS = 12; // 3 per colour class
// 12 stacked hexagons per shape, narrowing upward. Properties: psgc, name, foot = i/TIERS, top = (i+1)/TIERS, at = (i+0.5)/TIERS.
// Radius of tier i: radius * (1 - 0.85 * i / TIERS) metres; longitude divided by cos(latitude).
export function spikes(shapes: Shape[], radius: number): GeoJSON.FeatureCollection;
export function areas(shapes: Shape[]): GeoJSON.FeatureCollection; // properties psgc, name
export function diagonal(bounds: [number, number, number, number]): number; // metres
```
Tests: `centre` is inside a C shape and inside a shape with a hole (use `inside()` from `pipeline/match-report.ts`). `spikes` gives 12 tiers with `foot` of each equal to `top` of the one before, and a longitude radius wider than the latitude radius by 1/cos.

```ts
// app/map/stage.ts
export const COLOURS = { sea: '#0E1B2A', land: '#1F3347', outline: '#6F8AA3', selected: '#4FB3BF' };
export const RAMP = ['#C9574F', '#E07A3F', '#F2A93B', '#FFE08A']; // by quarter of the tallest
export const classOf = (share: number): string => RAMP[Math.min(3, Math.floor(share * 4))];
export type Form = 'spikes' | 'blocks';

// Same source and layer ids as style() in app/hazards/map.tsx (background, mask, unit-lines, city-line, units-labels,
// city-labels), because showHazard() inserts below 'mask'. Dark colours, labels '#F4F1EA' on a sea halo, and
// light: { anchor: 'viewport', intensity: 0.3 }. Leave the hazards page's own style alone.
export function darkStyle(holes: [number, number][][]): MapOptions['style'];

const V = ['coalesce', ['feature-state', 'v'], 0];
const ramp = (at: unknown) => ['step', at, RAMP[0], 0.25, RAMP[1], 0.5, RAMP[2], 0.75, RAMP[3]];
const colour = (at: unknown) => ['case', ['boolean', ['feature-state', 'selected'], false], COLOURS.selected, ramp(at)];
const visible = ['case', ['>', V, 0], 1, 0]; // no line: nothing stands, the flat land shows

export type Stage = {
  draw(shapes: Shape[], size: number): void;
  raise(to: Record<string, number>): void;
  select(psgc: string | null): void;
  form(form: Form): void;
  dim(place: string | null): void;
  stop(): void;
};
export function createStage(map: MapLibreMap): Stage {
  // 1. Sources 'areas' and 'spikes': empty geojson, promoteId 'psgc', tolerance 0.
  // 2. Layers in order: 'dim-units' and 'dim-city' (fill, sea, opacity 0.6, filter set by dim(): psgc != place; hidden when null);
  //    'areas-hit' (fill, opacity 0); 'areas-line' (outline, width 0.6, 2.5 on feature-state hover);
  //    'units-hit' and 'city-hit' (fill, opacity 0) BELOW 'areas-hit';
  //    'blocks' (areas):  height ['*', V, size], base 0, colour(V), opacity visible, hidden at first;
  //    'spikes' (spikes): height ['*', V, ['get','top'], size], base ['*', V, ['get','foot'], size],
  //                       colour(['*', V, ['get','at']]), opacity visible;
  //    'areas-labels' (symbol, 11px, hidden when dim(null)); then move units-labels and city-labels to the top.
  // 3. draw: cancel the frame; set v 0 and selected false on every code of the last draw; setData on both sources;
  //    set the height paint once with the new size. Codes come from shapes.
  // 4. raise: from = current values, to = target (missing = 0). Per frame, eased 1 - (1 - t) ** 3 over 700 ms, each code
  //    delayed by up to 400 ms, largest last; setFeatureState({ source, id }, { v }) on both sources.
  //    With matchMedia('(prefers-reduced-motion: reduce)').matches, set the targets at once. A new raise starts from
  //    the values on screen.
  // 5. select: clear the last code, set the new one.
}
export function fly(map: MapLibreMap, bounds: Bounds, town: boolean): void;
// fitBounds(bounds, { pitch: town ? 50 : 40, bearing: town ? -15 : 0, duration: 1600,
//   padding: { top: 96, right: 32, bottom: 48, left: 32 } }) - MapLibre itself skips the flight under reduced motion.
export const HEIGHT = { town: 0.35, province: 0.25 };   // tallest spike / diagonal: tuned by eye
export const RADIUS = { town: 0.014, province: 0.012 }; // spike base / diagonal: tuned by eye
```

**Verify:** `node --test test/shapes.test.ts`, lint, typecheck. **Commit:** `feat: BILO-044 - 3D stage for the map`

## 4. Panel and graphs

**Files:** new `app/map/charts.tsx`, `app/map/panel.tsx`, `test/render.ts`, `test/panel.test.ts`; modify `lib/strings.ts`, `lib/format.ts`, `test/town-money-page.test.ts` (use the shared helper)

`test/render.ts`: move the `registerHooks` TSX loader out of `town-money-page.test.ts` as `load(path): Promise<Module>`. Register it once.

```ts
// lib/format.ts
export const pesoShort = (centavos: number): string; // Intl compact, 1 decimal: ₱696.4M
```
```tsx
// app/map/charts.tsx - no library. Each is <figure><figcaption>takeaway</figcaption>...</figure> with visible numbers.
export function Split(p: { buckets: Record<Bucket, Sum>; metric: Metric }): ReactElement;
// one bar, three segments, legend with amount and line count; an empty bucket shows its count only, never ₱0
export function Years(p: { rows: ReturnType<typeof byYear>; metric: Metric; year: string; onYear: (year: string) => void }): ReactElement;
// stacked columns; each column is a <button aria-pressed>; plus an "All years" button
export function Ranking(p: { rows: { code: string; name: string; sum: Sum; note?: string }[]; metric: Metric;
  selected: string | null; onPick: (code: string) => void }): ReactElement;
// <button> rows, bar width = share, colour = classOf(share) so it matches the map; top 10, then <details> for the rest
export function Dots(p: { lines: TownLine[] }): ReactElement;
// SVG role="img": x = pesos from 0 (linear), one row per year, one half-clear circle per line coloured by bucket, <title> per dot
```
Bucket colours on paper: one `#C9574F`, several `#0B5C6B`, town `#6F8AA3`. Always label them in words too.

```tsx
// app/map/panel.tsx - must not import maplibre
type Props = {
  state: State; go: (next: Partial<State>) => void;
  units: { psgc: string; name: string }[];
  totals: Record<string, Record<string /* year or 'all' */, Sum>>;
  town: TownFile | 'loading' | 'failed' | null;
  children?: ReactNode; // the "More layers" block
};
export function Panel(props: Props): ReactElement {
  // Controls (always): Metric and Year <select>, each inside a <label>.
  // Province (place null): h2 "Iloilo", "Choose a town...", Ranking of towns -> go({ place, barangay: null }), caution,
  //   the "no total for all of Iloilo" note. Never print a sum.
  // Town:
  //  1. "All Iloilo" button; h2 name, tabIndex -1, focused when place changes but not on first load.
  //  2. Large pesoShort(total) (or the line count), then the exact peso().
  //  3. addedUp(n, period); caution; en.townMoney.mix.
  //  4. onMap(one, total): how much is standing on the map.
  //  5. Selected barangay card: amount or en.townMoney.noOwn, shared count, link to /places/<code>/, "Show the whole town".
  //     Ignore a barangay code that is not in the file.
  //  6. Split, Years (always from all years), Ranking of barangays, Dots.
  //  7. en.townMoney.unnamed, matching, neighbour, notCounted when byTitle.
  //  8. Every line in <details open>: year, title, agency, bucket, amount linked to its source; filtered to the selected
  //     barangay; "covers N lines" for merged ones; then twoTowns under its own label.
  //  9. Link to /places/<psgc>/.
  // No line this year: noneYear(name, year) and an "All years" button, no ₱. 'loading' and 'failed' have their own text;
  // 'failed' links to /places/<psgc>/.
}
```

Strings, `en.atlas`:

| key | text |
|---|---|
| `choose` | Choose a town on the map or in this list. |
| `noSum` | Each town is added up alone. No total for all of Iloilo is given. |
| `metric`, `metrics` | Show; Money (`money`), Number of budget lines (`lines`) |
| `year`, `all` | Budget year; 2022 to 2026 together |
| `addedUp(n, period)` | Added up by BetterIloilo from {n} budget line(s), enacted budget(s) {period}. |
| `onMap(a, b)` | {a} of {b} names one barangay and stands on the map. The rest is counted here, not drawn. |
| `noneOnMap` | No line in this view names one barangay, so nothing stands on the map. |
| `noneYear(name, year)` | No enacted line naming {name} was found for {year}. That does not mean it received nothing. |
| `scale(v)` | Tallest: {v}. Each colour is a quarter of it. Heights are not comparable between years or towns. |
| `flat` | Flat: no line found |
| `split(pct)` | {pct}% names one barangay. |
| `years(year, v)` | Largest year: {year}, {v}. Coverage differs by year. |
| `top(name, v)` | {name} has the most: {v}. |
| `dots(v, year)` | Each dot is one budget line. The largest is {v}, in {year}. |
| `back`, `whole`, `spikes`, `blocks`, `left`, `right`, `tilt`, `reset`, `more` | All Iloilo; Show the whole town; Spikes; Blocks; Rotate left; Rotate right; Tilt; Reset view; More layers |
| `loading`, `failed` | Loading this town's budget lines.; This town's budget lines did not load. |

Also change `explorer.notOnMap` to "Irrigation projects are not on the map: their records have no coordinates. See", and delete the unused `records` strings of the explorer.

**Tests** (render `Panel` with a small `TownFile`):
- The total, all three buckets and every line's `href` appear.
- An empty year shows `noneYear` and no `₱`.
- `lines` shows counts as the main figure.
- The province view has no summed figure.
- Selecting a barangay filters the line table; an unknown code changes nothing.
- No text matches `/town's budget/i` once the caution is removed.
- `failed` links to the place page.

**Verify:** lint, typecheck, `node --test test/panel.test.ts test/town-money-page.test.ts`. **Commit:** `feat: BILO-044 - town panel and graphs`

## 5. Join them, fallback and look

**Files:** `app/map/explorer.tsx`, `app/map/page.tsx`, `app/globals.css`, `app/story-map.tsx` (un-export `recordLayers`), `test/explorer.test.ts`, `docs/data-sources/budget.md`, `DATA_LICENSES.md`, the spec

```tsx
// page.tsx
import { Archivo } from 'next/font/google'; // downloaded at build, served by us; only here, tests cannot load it
const archivo = Archivo({ subsets: ['latin', 'latin-ext'], variable: '--display' });
// totals[psgc][year | 'all'] from townMoney + addUp for each isTown area; remove `counts` and enactedCounts.
// Put archivo.variable on <main>. Add <Provenance> for budget-gaa, as app/places/[psgc]/page.tsx does.

// explorer.tsx - Props { units, holes, totals, tiles, children }
const latest = useRef<State | null>(null);
const go = useCallback((next: Partial<State>): void => {
  const from = latest.current;
  if (!from) return;
  const to = { ...from, ...next };
  latest.current = to;
  // With the current history.state, Next leaves the URL alone.
  const write = to.place === from.place ? 'replaceState' : 'pushState';
  window.history[write](window.history.state, '', window.location.pathname + toQuery(to));
  setState(to);
}, []);
// Effect 1 (mount): parse the URL into latest and state, with or without WebGL. On popstate, parse again, no write.
// Effect 2 (state.place): fetch `/map/towns/${place}.json` with an AbortController -> town | 'failed'. null place -> null.
// Effect 3 (mount): the map, as today, with: darkStyle(holes); no hash; dragRotate, pitchWithRotate and touch rotation on;
//   maxPitch 65; maxBounds [[120.4, 9.6], [125, 12.6]]; cooperativeGestures kept. On load: createStage, setMode('live').
//   webglcontextrestored: setMode('live') and setEpoch(e => e + 1), because restoring drops feature state.
// Effect 4 (live, place, epoch): fly(); load shapes; if still current: stage.draw, dim, then setDrawn(place ?? 'all'),
//   after 'moveend' if map.isMoving().
//   loadShapes(place): null = municipalities + iloilo-city; else barangays.geojson filtered by psgc.slice(0, 7).
//   Cache the promise in a module Map; delete it on failure. On failure set broken.other; the panel still works.
// Effect 5 (drawn, values): stage.raise(values) only when drawn matches the place.
//   values = hazard on ? {} : shares(...) of the towns, or of addUp(inYear(town, year)).barangays, by metric.
// Effect 6: stage.select(barangay); stage.form(form); overlays through apply() (records code removed).
// Click: point layers first, as today. Else the first hit of ['spikes','blocks','areas-hit','units-hit','city-hit']:
//   a unit's psgc -> go({ place, barangay: null }); otherwise -> go({ barangay }).
// Hover (mousemove, mouse only): pointer cursor, hover state, and one maplibre Popup with setText (never setHTML):
//   "name: amount, n budget lines", or "name: no line found".
// Fallback: wrap `children` in a div whose onClick finds closest('a[href^="/places/"]'), prevents default for a plain
//   left click on a known unit, and calls go({ place }). Without JavaScript the links still work.
```
```
Layout
<div className="atlas">
  <section className="atlas-stage">  fallback or map; buttons: Spikes|Blocks, rotate left/right, tilt, reset;
                                     legend (RAMP swatches, scale(tallest), flat); onMap / noneOnMap line
  <div className="atlas-panel">      <Panel>; "More layers" <details> holds today's fieldset, legends and downloads
</div>
<output>                             place + metric + year on change, loading, failures, en.story.lost
```
CSS, scoped to `.atlas`:
- Full-bleed like `.story`; grid `minmax(0, 1fr) 27rem`; height `100svh`; stage in the dark colours, panel scrolls.
- Panel `#FBF8F2`, text `#16202B`, muted `#51606E`, links `#0B5C6B`.
- Headings and numbers `var(--display), system-ui` with `tabular-nums`; the total at `clamp(2.5rem, 5vw, 4rem)`.
- Below 900px: one column, stage `55svh`, panel under it.
- Buttons at least 44px on touch. Bars grow with a 400 ms width transition, off under reduced motion.
- No idle motion and no glow. Restyle the MapLibre popup dark.

**Docs:**
- `budget.md` exception: the map and `/map/towns/*.json` use the same sums; the province view shows each town's own total and no sum.
- `DATA_LICENSES.md`: Archivo, SIL OFL 1.1, downloaded at build (confirm from its Google Fonts page).
- Spec: a dated "Changed in slice 2" list with the six departures above.

**Tests:** the fixture `/map/` page still has a place link for every unit and all credits, now including `BetterGov.ph Budget API`; it has no `₱` total for the province; its `<h1>` count is 1.

**Verify:** `yarn lint && yarn typecheck && yarn test`. **Commit:** `feat: BILO-044 - click a town and see its money in 3D`

## 6. See it in a browser and tune

May change only `HEIGHT`, `RADIUS`, pitch, bearing, padding, light and `.atlas` CSS. Anything else: report it. Use Playwright on both `yarn next dev -p 3100` and the built `out/`.

1. At 1440x900: the whole province fits, spikes stand, hover names a town.
2. Click Santa Barbara: it flies, then rises. 2026 shows 8 lines. Choose all years: `₱696,387,000.00`, 50 lines.
3. Change metric, year and form: heights morph, nothing flashes, map and panel agree.
4. Click a barangay on the map, then one in the ranking: same result.
5. Back, Forward, and reload on `?place=0603043000&barangay=...&metric=lines&year=all`. Then leave by a link and press Back.
6. San Joaquin 2026: the empty message and the all-years button. City of Iloilo: smooth with 180 barangays.
7. A hazard layer flattens the money. Culture dots still open their card.
8. WebGL disabled: the flat map opens the panel. JavaScript disabled: links work. Reduced motion: no flight or growth.
9. 390x844: the panel sits under the map, with no sideways scroll. Keyboard only: reach a town, a barangay and a year.
10. Console is clean. `₱` renders in the large total; if Archivo lacks it, say so.

Save `docs/story/town-view.png`, `town-view-phone.png` and `town-view-no-webgl.png`, and credit them in `DATA_LICENSES.md` like the other story screenshots. **Commit:** `docs: BILO-044 - town view screenshots and tuning`

---

# What review must check

- Heights use only the `one` bucket, and stay linear.
- No provincial sum, no "town's budget", no ₱0 for "no line found".
- `townMoney` results are unchanged after `addUp` moves.
- `out/` has no `route.dev` output, and `out/data/public` matches the manifest.
- Popups use `setText` only.
- Fast town switching: late shapes or JSON from the previous town must not draw.
- Next must not rewrite the URL after `pushState` or Back. This is the least certain part, 88% until step 5 of dispatch 6 passes.
- The font makes every build need the network, including both builds in `yarn test`. If that proves flaky, commit the font file and use `next/font/local`.

# Needs Tristan

None of these blocks the start.
1. **Which Android phone can he test on?** Phone speed is still unmeasured. If it stays under 30 FPS, open flat with a "Show 3D" button.
2. **Veto if he disagrees:** the per-view height scale (departure 2), and removing the "Infrastructure records" checkbox from `/map/`.
3. **Ticket number:** I assumed BILO-044, as slice 1 used.

**Reuse later:** slice 3 (search) should open results with `/map/?place=&barangay=` through `parseState`/`toQuery` and `go()`; slice 4 (visual pass) should lift the `.atlas` colours, `--display` font and `charts.tsx` to the whole site.
