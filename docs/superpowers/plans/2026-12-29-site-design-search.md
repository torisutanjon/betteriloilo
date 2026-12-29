# Plan: slices 3 and 4 (search, whole-site design, map defects)

**Goal:** search on every page, one modern design across the site, and the listed map defects fixed.
**Met when:**
- Typing "sta barbara" and pressing Enter on any page opens Santa Barbara in 3D.
- No page shows unstyled browser defaults.
- The province fills the map stage.
- The phone map has one row of tools, with the legend below the map.
- lint, typecheck and test are green, and screenshots exist.

**Confidence:** search 94%, map fit 93%, header/CSS 92%, home relief 91%, content pages 92%. (B) = proven only in the browser. Nothing blocks the start.

I looked at `/`, `/map/` and one place page on the running dev server, and measured on the live release.

## Causes and decisions
- **Small province:** `fitBounds` (`app/map/stage.ts`, `fly`) fits the corners of the bounding box and ignores tilt. The province lies on a diagonal, so those corners are empty sea.
  - I ran a fit to the real outline with perspective. Desktop zoom goes from about 8.36 to 8.90 (bearing 0). Phone goes from about 7.17 to 7.85 (bearing 20).
- **Search while on `/map/`:** `explorer.tsx` reads the URL only on mount and `popstate`, so a router push would change the URL and nothing else. Search therefore sends a cancelable `open-place` event. If nobody handles it, the link navigates normally.
- **Search is a list of real links**, not an ARIA combobox. Without JS the form goes to `/places/?q=`, which lists every town.
- **Menu:** native `popover`, which gives Escape and outside-click without JS.
- **Archivo everywhere.** The spec said system font for body text; the panel already uses Archivo throughout, and one face looks more deliberate.
- **Graphs:** one HTML/CSS `Bars` component, used wherever real counts exist. None on Hazards, Data, About or Feedback.
- **Agency chart for enacted years only:** 2027 agency names look wrong upstream (for example "OFFICE OF THE SECRETARY", 694 lines).
- **Skipped:** budget titles and culture places in search, Ctrl+K, dark mode.

## Rules for every dispatch
Worker: `hands-sonnet`, a fresh one each, strictly in order 1 to 4.
> Failing test first where there is logic; show it failing. No new dependency. `git add` named files only; never `package.json`, `yarn.lock`, `package-lock.json`, `.stack-check/`, `AGENTS.md`, `.playwright-mcp/`. Commit as `type: BILO-044 - ...` with no Co-Authored-By or Generated line. Never fetch, pull or push. UI copy goes in `lib/strings.ts`. No invented figures. Do not weaken a test; if markup must change one, say which and why. Do not stop the owner's dev server on port 3000. Finish with `yarn lint && yarn typecheck && yarn test`. Report in at most 15 lines. If the skeleton is wrong, stop and say so.

---
## Dispatch 1: header, search, tokens, favicon
**Files:** new `lib/search.ts`, `test/search.test.ts`, `app/search.json/route.ts`, `app/site-search.tsx`, `app/header.tsx`, `app/icon.svg`; edit `app/layout.tsx`, `lib/catalog.ts`, `lib/strings.ts`, `app/globals.css`, `app/map/page.tsx`, `app/map/explorer.tsx`, `app/places/search.tsx`.

```ts
// lib/catalog.ts: export fold; aliases apply to both query and text
export const fold = (s: string): string =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/\bsta\b\.?/g, 'santa').replace(/\bsto\b\.?/g, 'santo').replace(/\b(?:brgy|bgy)\b\.?/g, 'barangay');

// lib/search.ts: browser-safe; import types only from schemas.ts
export type Place = [code: string, name: string, type: Area['type']];
export type Open = { place: string | null; barangay: string | null };
export type Entry = { name: string; detail: string; href: string; open?: Open };
export const OPEN = 'open-place';
export const pages: Entry[]; // every en.nav key except home: { name, detail: en.siteSearch.page, href: `/${key}/` }
export function toEntries(places: Place[]): Entry[] {
  // town of a barangay = the place whose code is code.slice(0, 7) + '000'
  // detail: en.types[type], plus `, ${town}` for a barangay
  // open: province {null,null}; town/city {code,null}; barangay {town,code}
  // href: '/map/' + toQuery({ layers: [], year: LATEST, metric: 'money', ...open })
}
export function find(entries: Entry[], query: string): Entry[] {
  // 1. q = fold(query.trim()); '' returns []
  // 2. keep matches({ id: href, text: `${name} ${detail}`, downloadable: false }, q, 'all')
  // 3. sort: exact name, name starts with q, a word starts with q, rest;
  //    then barangays last; then name, then detail
}

// app/search.json/route.ts
export const dynamic = 'force-static';
export function GET(): Response {
  return Response.json((readPlaces(dataDir)?.areas ?? []).map((a) => [a.psgc.code, a.name, a.type]));
}
```
**Tests:** "Sta. Barbara", "sta barbara" and "santa barbara" all put the town first. "poblacion carles" finds only that one. "iloilo city" puts City of Iloilo above its barangays. "duenas" finds Dueñas. An empty query gives []. Barangay href is `/map/?place=<town>&barangay=<code>`. `.fixture-out/search.json` lists every fixture area. Every exported page has `action="/places/"` and `name="q"`. `out/index.html` has `rel="icon"`.

```tsx
// app/site-search.tsx  'use client'
const LIMIT = 8;
let loading: Promise<Entry[]> | null = null; // cleared on failure, so the next focus asks again
function load(): Promise<Entry[]>; // fetch('/search.json'), check ok, toEntries

export function SiteSearch(): ReactElement {
  // state: query, places: Entry[] | 'failed' | null, open: boolean
  // found = find([...pages, ...(Array.isArray(places) ? places : [])], query)
  // take(entry): boolean = entry.open !== undefined && !window.dispatchEvent(
  //   new CustomEvent(OPEN, { cancelable: true, detail: entry.open })); then close and clear the query
  // Input: onFocus load + open. onKeyDown Enter with found[0]: preventDefault; if (!take(found[0])) router.push(href).
  //   Enter with nothing found: let the form submit natively.
  // Wrapper: Escape closes and focuses the input; ArrowDown/ArrowUp move focus over [input, ...links];
  //   onBlur closes when relatedTarget is outside.
  // Link onClick: leave modified clicks alone; if (take(entry)) event.preventDefault().
  return (
    <search className="site-search" /* ref, onKeyDown, onBlur */>
      <form action="/places/">
        <label>
          <span className="hidden-text">{t.label}</span>
          <input type="search" name="q" autoComplete="off" placeholder={t.placeholder} /* ... */ />
        </label>
        {open && query.trim() && (
          // onMouseDown preventDefault: Safari does not focus links, and the blur would close the list first
          <div className="site-results" onMouseDown={(e) => e.preventDefault()}>
            <ul>{/* found.slice(0, LIMIT): Link prefetch={false}: <strong>name</strong> <span>detail</span> */}</ul>
            {/* none found: t.none(query); failed: t.failed with a link to /places/ */}
            {/* more than LIMIT places: <button type="submit">{t.all(n)}</button>, n = found with .open */}
          </div>
        )}
        <p role="status" className="hidden-text">{/* t.results(found.length) */}</p>
      </form>
    </search>
  );
}
```
```tsx
// app/header.tsx  'use client'
const MAIN = ['map', 'budget', 'places', 'infrastructure'] as const;
const GROUPS = {
  explore: ['map', 'places'], money: ['budget', 'infrastructure', 'agriculture'],
  ground: ['culture', 'transport', 'hazards'], project: ['data', 'about', 'feedback'],
} as const;
export function Header(): ReactElement {
  const path = usePathname();
  // link(key): <Link href={`/${key}/`} aria-current={path.startsWith(`/${key}`) ? 'page' : undefined}>
  return (
    <header className="site-header">
      <nav aria-label={en.navLabel}>
        <Link href="/" className="brand">{/* same three-spike svg as the icon, aria-hidden */}<span>BetterIloilo</span></Link>
        <ul className="nav-main">{/* MAIN */}</ul>
        <button type="button" popoverTarget="site-menu">{en.menu}</button>
        {/* key: a new page gets a new, closed menu */}
        <div id="site-menu" popover="auto" key={path}>{/* per group: <p id> label + <ul aria-labelledby> */}</div>
      </nav>
      <SiteSearch />
    </header>
  );
}
```
- **layout.tsx:** move the `Archivo` call here and put `archivo.variable` on `<html>`. Order: skip link, `<Header/>`, `#main`, `<footer className="site-footer">` with `en.aboutPage.independence[1]` and links to Data, About and Feedback. Remove the font from `map/page.tsx`.
- **icon.svg:** 32x32, `#0E1B2A` rounded square, three spikes `#C9574F` `#FFE08A` `#F2A93B`.
- **explorer.tsx:** an effect listening for `OPEN`. If `latest.current` is null, or the place is not null and not in `units`, return. Otherwise `event.preventDefault(); go(detail)`.
- **places/search.tsx:** on mount, set the query from `?q=`.
- **strings:** `menu: 'Menu'`; `navGroups`: Explore, Money, On the ground, This project; `siteSearch`: label "Search towns, barangays and pages", placeholder "Search a town or barangay", page "Page", `results(n)`, ``none(q)`` "No place or page matches ...", ``all(n)`` "See all N matching places", failed "The place list did not load.".

```css
/* globals.css. Move every token from .atlas-frame to :root, and add: */
:root { --panel: #f2ede1; --header: 4rem; scroll-padding-top: calc(var(--header) + 1rem); }
body { margin: 0; background: var(--paper); color: var(--ink); font: 400 1rem/1.55 var(--type); overflow-wrap: break-word; }
a { color: var(--link); text-underline-offset: 0.2em; }
:focus-visible { outline: 3px solid var(--link); outline-offset: 2px; } /* --teal inside dark areas */
::selection { background: var(--teal); color: var(--sea); }
h1, h2, h3 { line-height: 1.15; letter-spacing: -0.02em; text-wrap: balance; }
main {
  display: grid; padding-bottom: 5rem;
  grid-template-columns: [full-start] minmax(1rem, 1fr) [text-start] minmax(0, 68rem) [text-end] minmax(1rem, 1fr) [full-end];
}
main > * { grid-column: text; min-width: 0; margin-block: 0 1rem; }
main > :is(p, ul, ol, dl) { max-width: 70ch; }
main > h1 { margin-block: 3rem 1.25rem; font-size: clamp(2.25rem, 5vw, 3.75rem); font-weight: 800; letter-spacing: -0.035em; }
main > h2 { margin-block: 3rem 0.75rem; font-size: 1.625rem; }
main > :is(.atlas-frame, .story, .hero) { grid-column: full; margin: 0; }
.hidden-text { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.skip:focus { position: fixed; z-index: 30; }
.site-header { position: sticky; top: 0; z-index: 20; display: flex; align-items: center; gap: 1rem;
  height: var(--header); padding-inline: 1.25rem; background: var(--sea); color: var(--chalk); }
/* links chalk with no underline until hover; aria-current gets a teal underline; targets at least 2.75rem high */
.site-search { position: relative; flex: 1; max-width: 26rem; margin-left: auto; }
.site-results { position: absolute; top: calc(100% + 0.5rem); right: 0; width: 100%; max-height: 70svh; overflow: auto; }
#site-menu { position: fixed; inset: var(--header) auto auto 1rem; margin: 0; }
#site-menu:popover-open { display: grid; } /* never display on #site-menu itself: it would show when closed */
/* below 900px: hide .nav-main; --header 3.5rem. Below 480px: brand span becomes hidden text, .site-results spans the screen */
```
Delete the `calc(50% - 50vw/cqw)` margins and `:root:has(.atlas-frame) { container-type }`. Keep `.story { overflow: clip }` (tested). Set `.atlas` height to `calc(100svh - var(--header))`. Offset `.controls` and `.stage` by `var(--header)`, and reduce `.stage` height, its negative margin and `.chapter` min-height to match. Make the `.atlas .map` colours the global `.map` rules, with sea background and 0.75rem radius.

**Verify (B):** from `/budget/`, search and Enter opens the town. On `/map/`, search flies without a reload and Back returns. Check the menu by keyboard, 320px width without sideways scroll, and JS off. `du -sh out` stays under 200 MB (now 183).

---
## Dispatch 2: map defects
**Files:** `lib/shapes.ts`, `test/shapes.test.ts`, `app/map/stage.ts`, `app/map/explorer.tsx`, `app/map/panel.tsx`, `app/map/charts.tsx`, `app/map/page.tsx`, `lib/strings.ts`, `test/panel.test.ts`, `app/globals.css`.

```ts
// lib/shapes.ts
type Padding = { top: number; right: number; bottom: number; left: number };
export type View = { center: [number, number]; zoom: number; bearing: number };
// MapLibre fits the corners of a box and ignores tilt. This fits the outline itself, with perspective.
export function fitView(points: [number, number][], width: number, height: number, pad: Padding, pitch: number, bearings: number[]): View {
  // D = 1.5 * height (MapLibre's default field of view); fw, fh = the size inside pad. For each bearing b:
  // 1. Web Mercator 0..1 (y down), turned: X = x cos b + y sin b, Y = -x sin b + y cos b
  // 2. cx, cy = middle of the box; k = min(fw / W, fh / (H cos pitch))
  // 3. 30 times: u = (X-cx)k, v = (Y-cy)k, z = D / (D - v sin pitch); screen = [u z, v cos(pitch) z]; o = its box
  //    cx += ((o.x0+o.x1)/2 - (pad.left-pad.right)/2) / k
  //    cy += ((o.y0+o.y1)/2 - (pad.top-pad.bottom)/2) / (k cos pitch)
  //    k *= min(fw / (o.x1-o.x0), fh / (o.y1-o.y0))
  // 4. zoom = log2(k / 512); turn the centre back: x = cx cos b - cy sin b, y = cx sin b + cy cos b; to lng/lat
  // Return the bearing with the largest zoom.
}
```
**Tests:** at pitch 0, a square gives the zoom worked out by hand. A thin diagonal strip prefers a turned bearing in a tall frame. Uneven padding moves the centre.

- **stage.ts:** `fly(map, town: Bounds | null, outline: [number, number][])`. A town keeps `fitBounds`. The province uses `map.flyTo({ ...fitView(outline, clientWidth, clientHeight, pad, 40, [-30,-20,-10,0,10,20,30,40]), pitch: 40, duration: 1600 })`, sizes from `map.getContainer()`. Pad: desktop 88/32/40/32, below 600px wide 72/16/44/16. In explorer pass `holes.flat()`, memoised. Add `'text-padding': 8` to `units-labels`.
- **h1:** `className="hidden-text"`, text "Map of Iloilo", still `id="map-heading"`. Remove the `.atlas-frame h1` CSS.
- **Tools:** Spikes/Blocks stay words. Rotate left, rotate right, tilt and reset become 2.75rem icon buttons with `aria-label` and `title`, one 24x24 stroke-2 SVG style:
  - left `M4 4v5h5M4.6 14a8 8 0 1 0 1.7-7.6L4 9`; right is the same mirrored
  - tilt `M3 15l5-6h8l5 6zM12 2v4`
  - reset `M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5`
- **Tool, key and point backgrounds:** opaque `var(--sea)`. Swap sides: `.atlas-key` bottom right (empty sea in the province view), `.atlas-point` bottom left.
- **Change of place:** in Panel's effect use `focus({ preventScroll: true })`, then scroll `.atlas-panel` and the window to the top.

```css
@media (max-width: 899px) {
  .atlas { --stage: max(60svh, 22rem); }
  .atlas-stage { height: auto; min-height: 0; padding-top: var(--stage); }
  .atlas-stage > .atlas-map { inset: 0 0 auto; height: var(--stage); }
  .atlas-key, .atlas-point { position: static; max-width: none; border-width: 1px 0 0; border-radius: 0; box-shadow: none; }
  .atlas-tools { flex-wrap: nowrap; max-width: none; }
  .atlas-status { top: calc(var(--stage) - 2.25rem); bottom: auto; }
}
```
```ts
// strings.atlas (assert the lines version for 37 of 50, and for 1 of 1)
onMap: (a, b) => `${a} of ${b} is in lines that name one barangay, and stands on the map. The rest is counted here, not drawn.`,
onMapLines: (n: number, total: string) =>
  `${n} of ${total} ${n === 1 ? 'names one barangay and stands' : 'name one barangay and stand'} on the map. The rest is counted here, not drawn.`,
split: (pct, metric) => metric === 'money' ? `${pct}% of the money is in lines that name one barangay.` : `${pct}% of the lines name one barangay.`,
all: '2022 to 2026', metrics: { money: 'Money', lines: 'Budget lines' }, // both were cut off in the selects
```
Use `onMapLines` in both `explorer.tsx` and `panel.tsx`.

**Verify (B):** at 1440x900 and 390x844: every island is in frame, no label under the h1, tools on one row, legend below the phone map. Also Back, Reset, reduced motion, and WebGL off.

---
## Dispatch 3: home and story
**Files:** new `lib/totals.ts`, `app/relief.tsx`, `app/bars.tsx`, `test/bars.test.ts`; edit `app/page.tsx`, `app/story.tsx`, `app/story-map.tsx`, `lib/story.ts`, `app/map/page.tsx`, `lib/strings.ts`, `app/globals.css`.

```tsx
// lib/totals.ts, server only: the loop now in app/map/page.tsx, moved unchanged and used by both
export function townTotals(places: Places, lines: BudgetLine[]): Record<string, Record<string, Sum>>;

// app/bars.tsx, no 'use client'
export type Bar = { label: string; value: number; text: string; href?: string; colour?: string };
export function Bars({ caption, rows, limit = 10 }: { caption: string; rows: Bar[]; limit?: number }): ReactElement | null {
  // null without rows. Width = value / largest, linear. The caller sorts.
  // <figure className="bars"><figcaption/><ul>
  //   <li>{href ? <Link prefetch={false}>{label}</Link> : label}: {text}
  //     <span className="bar" aria-hidden="true"><span style={{ width, background }} /></span></li>
  // Past limit: <details><summary>{en.atlas.rest(n)}</summary><ul/></details>
  // Keep "label: text" together: tests match `</a>: 1 record<`. Never end with </div></section>.
}

// app/relief.tsx, server: the hero drawing
export function Relief({ places, totals }: { places: Places; totals: Record<string, Sum> /* LATEST year */ }): ReactElement {
  // 1. mapPaths(places.units); land in <g transform="scale(1 .62)">, each path in <a href={`/map/?place=${psgc}`} tabIndex={-1}><title>
  // 2. spikes sorted back to front: at = map.point(centre(polygons)) with y * .62; height = share * 300;
  //    <g transform={`translate(x y)`}><polygon points={`-7,0 7,0 0,${-height}`} fill="url(#spike)" style={{ '--i': i }} /></g>
  //    none for a town without a line; pointer-events: none
  // 3. one linearGradient "spike", userSpaceOnUse, y 0 to -300, hard stops at each quarter from RAMP
  // 4. viewBox grows upward to fit the tallest spike
  // <figure><svg aria-hidden="true"/><figcaption>{en.hero.caption(LATEST, tallest name, pesoShort)} {en.townMoney.caution}</figcaption></figure>
}
```
**Tests:** Bars gives 100% and 50% for 2 and 1, all-zero rows have no width, and row 11 is inside `<details>`. The home page has the relief caption and a spike for the fixture town with a line.

- **Hero** (`.hero`, sea, full width; two columns from 900px, relief wider): h1 `BetterIloilo` at `clamp(3rem, 8vw, 6rem)`, the existing "Making public data..." sentence larger, button-link to `/map/` with `en.homeMap`, then the existing "in development" and "not official / not endorsed" lines unchanged. Without budget data, land only and no caption.
- **Motion:** spikes rise once: `@keyframes rise { from { transform: scaleY(0) } }`, 700ms `var(--ease)`, `animation-delay: calc(var(--i) * 12ms)`, `animation-fill-mode: backwards`. None under reduced motion.
- **story-map `style()`:** background `#0E1B2A`, grid `#2B4358`, units `#1F3347`, city `#2B4A63`, unit lines `#6F8AA3`, city line `#4FB3BF`, labels `#F4F1EA` with sea halo.
- **`CLASSES` colours:** `#1F3347`, then the four RAMP colours.
- **Cards:** paper, 1rem radius, 25rem wide. Remove `max-height` and inner scrolling so the chapter grows instead. `legend` and `limits` small and muted; sources inside `<details>`.
- **Chapter bar:** sea with chalk links; one sideways-scrolling row on phones.
- **Graphs:** Money: Bars of line counts per year and stage, above the existing table. Building: Bars from `rows`, highest first, "Not placed" last, coloured by `colorOf`. Economy: Bars of projects per town. **No peso sign in any chapter** (tested).

**Verify (B):** scroll the story at 1440 and 390. The last chapter clears the map, no card scrolls inside itself, and JS off still shows everything.

---
## Dispatch 4: content pages and final browser check
**Files:** `app/{budget,infrastructure,agriculture,culture,transport,places,hazards,data,feedback}/page.tsx`, `app/budget/[year]/page.tsx`, `app/places/[psgc]/{page,money}.tsx`, `lib/strings.ts`, `app/globals.css`, the matching tests, `docs/story/*.png`.

| Page | Graph (all with `Bars`, caption says the unit) |
|---|---|
| `/budget/` | Lines per year from `lineCounts`, linked; label says enacted or proposed; "Number of lines, not pesos. Years are not comparable." |
| `/budget/[year]/` | Lines per area; for enacted years also lines per agency, top 6 |
| `/infrastructure/` | Replace the list with Bars, highest first, "Not placed" last; fill map paths with `style={{ fill: colorOf(n) }}`; show the CLASSES legend |
| `/agriculture/` | Accomplishment % of projects that report one, highest first; then "N projects report no figure" |
| `/culture/`, `/transport/` | Mapped places or terminals per area, above the list; "Coverage is uneven: a low count may mean unmapped." |
| `/places/[psgc]/`, towns only | Pesos per year from `byYear(lines)`; top 10 barangays with their own line; button-link "See it in 3D" to `/map/?place=` |

- Add one failing assertion per graph to that page's test. Expect `₱` only on town pages and the existing tables. On town pages keep the `<div><dt>` list and the table order (tested). A year without a line says "no line found", never ₱0.
- Place page total uses `.atlas-total`. `/places/` town lists use CSS columns (14rem).
- Map dots `#F2A93B` with sea stroke; roads `#D9D4C7`.

```css
.scroll { max-height: 75svh; overflow: auto; border-block: 1px solid var(--rule); }
.scroll table { width: 100%; border-collapse: collapse; font-size: 0.875rem; font-variant-numeric: tabular-nums; }
.scroll th, .scroll td { padding: 0.7rem 0.75rem; border: 0; border-bottom: 1px solid var(--rule); text-align: left; vertical-align: top; }
.scroll thead th { position: sticky; top: 0; z-index: 1; background: var(--paper); color: var(--muted); }
.scroll tbody tr:hover { background: var(--panel); }
main search { display: flex; flex-wrap: wrap; gap: 0.75rem; margin-block: 1.5rem 0.5rem; }
main search label { display: grid; gap: 0.25rem; flex: 1 1 14rem; color: var(--muted); font-size: 0.8125rem; font-weight: 600; }
main :is(input[type='search'], select) { min-height: 2.75rem; padding: 0.5rem 0.75rem; border: 1px solid var(--line); border-radius: 0.6rem; background: #fff; color: var(--ink); font: inherit; font-size: 1rem; }
main dl { display: grid; gap: 0.25rem 1.5rem; } /* dt muted, dd margin 0; two columns from 700px, but not where dl holds <div>s */
.hazard-buttons button { min-height: 2.75rem; padding: 0.5rem 0.9rem; border: 1px solid var(--rule); border-radius: 0.6rem; background: #fff; }
.hazard-buttons button[aria-pressed='true'] { background: var(--ink); color: var(--paper); outline: 0; }
```
Data datasets are separated by rules, not nested boxes. Hazard map gets a radius and `var(--rule)` border. Do not change hazard colours or wording. Scope form rules so they do not restyle `.atlas` controls.

**Final check (B):** after `yarn test`, run `python3 -m http.server 3100 --bind 127.0.0.1 -d out`, stop only that server afterwards. With Playwright at 1440x900 and 390x844:
1. Every page above plus `/`, `/map/`, a town, a barangay link, `/about/`, `/404.html`: no sideways scroll, no console error, focus visible.
2. Search by keyboard from `/`, `/budget/` and `/map/`; Back; menu; JS off; WebGL off; reduced motion.
3. Save `docs/story/{home,search,province,town-view,budget,infrastructure,place}.png` and `-phone.png` for home, search, province and town view. Look at each image and fix what is wrong before committing.

---
## Review must check
- **Search:** a barangay result shows the right town; no hydration warning from `aria-current`; the closed menu is truly hidden.
- **Honesty:** no provincial peso sum, no enacted plus proposed, no "₱0" for "no line found". The caution text sits beside the hero relief and town graphs.
- **CSS scope:** the new global `main` rules must not leak into the map panel. Highest-risk part of the plan.
- **Sticky header:** story anchors and focused elements are not hidden under it.
- **Map protocol:** `showHazard()` still inserts below `mask`.
- **`fitView`:** I checked the maths numerically, not against MapLibre's own projection. If the outline is off-frame, check the field-of-view constant first.

## Needs the owner (nothing blocks)
1. A real mid-range Android phone; 30 FPS is still unmeasured.
2. A look at the home and map screenshots after dispatch 4; taste is his call.
3. The dev site works at `http://localhost:3000`. At `http://127.0.0.1:3000` its scripts did not start (the dev WebSocket failed), so the page stays flat. That may explain "where are my graphs" (60%, a guess).

My browser check left screenshots and logs in `.playwright-mcp/` in the repo. Git status does not list the folder, and it is safe to delete.
