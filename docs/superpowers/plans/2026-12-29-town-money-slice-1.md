# Town Money (Town View, Slice 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each of the 44 town and city pages under `/places/<psgc>/` shows the enacted 2022-2026 national budget lines naming it, added up by town and by barangay, with every line and its source.

**Architecture:** `lib/barangays.ts` matches a line title to barangays of a town already found by `placesIn()`, then puts each line in one bucket and adds up. A server component renders the result at build time. A report script lists what the matcher could not settle. No client code, no map change.

**Tech Stack:** Next 16 static export, React 19 server components, TypeScript run directly by Node (`.ts` import suffixes), Zod, `node:test`. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-29-town-view-design.md` (slice 1 of section 8; rules in sections 2, 3 and 6)

## Global Constraints

- Commit messages: `type: BILO-044 - ...`. **No `Co-Authored-By` line and no "Generated with" line.** Never fetch, pull or push.
- `git add` named files only, never `-A`, `.` or `commit -a`. Do not touch, stage or revert `package.json`, `yarn.lock`, `package-lock.json`, `.stack-check/`, `AGENTS.md`: they are Tristan's uncommitted work. So no new `package.json` script.
- Only enacted (`gaa`) lines of 2022, 2023, 2024, 2025 and 2026 are added up. Never add enacted and proposed money, or the FY2027 stages.
- Money is integer centavos, PSGC codes are strings. Read `public/` data only, through `readBudget()` and `readPlaces()`.
- Never call this "the town's budget". Never show "no line found" as PHP 0. Never hide or split money that could not be placed.
- Each line sits whole in exactly one bucket: one barangay, several barangays, or town-wide / not stated. A line naming two towns appears in both, marked shared, and is in neither total.
- Coordinates never place a line. No second town matcher.
- Do not add content to barangay or province pages. No 3D, search, charts, year filter or per-town JSON: those are later slices.
- UI copy lives in `lib/strings.ts`. `data/` is git-ignored and absent in CI, so a test on real data must skip without it.

**Running tests**
- Pure tests need no build: `node --test test/barangays.test.ts`.
- Page tests read `.fixture-out/`, built by `node test/fixture-site.ts`. That script moves `out/` away, so run `yarn build` afterwards if you need `out/`.
- `yarn test` runs `pretest` first: fixture build, then a real build into `out/`, then every test. Allow 10 minutes.
- Before Task 1, run `yarn lint && yarn typecheck && yarn test` once and note existing failures. The uncommitted dependency update could cause some; report them, do not fix them.

## Review Focus

1. A spelling the matcher does not know ("Brgy. Bairan") must go to "not stated", never to a similar barangay. (Task 2)
2. A list where only the first name has a marker ("Brgy. Balabag and Jibao - an") must not count as one barangay. (Task 2)
3. A barangay that shares a name with another town (Dingle, in Miagao) must still match. (Task 2)
4. A town with no enacted line must say none was found, not show PHP 0.00. (Task 4)
5. An amount that is not `reported` must stop the build, not count as zero. (Task 3)

## Files

| file | change |
|---|---|
| `lib/infrastructure.ts` | export `fold`; extract and export `placeIds` |
| `lib/barangays.ts` | new: matching and adding up |
| `app/places/[psgc]/money.tsx` | new: the section |
| `app/places/[psgc]/page.tsx`, `lib/strings.ts` | show it; copy |
| `pipeline/match-report.ts` | new: build report |
| `test/barangays.test.ts`, `test/town-money-page.test.ts`, `test/match-report.test.ts` | new |
| `test/budget-page.test.ts`, `test/fixture-site.ts` | copy test; fixture lines |
| `docs/data-sources/budget.md`, `docs/data-sources/infrastructure.md`, the spec | the exception |

---

### Task 1: Record the "no totals" exception

**Files:** Modify `lib/strings.ts:112`, `docs/data-sources/budget.md` (Limits, Pages), `docs/data-sources/infrastructure.md:11`, the spec. Test: `test/budget-page.test.ts`

- [ ] **Step 1: Failing test**, appended to `test/budget-page.test.ts`

```ts
test('a year page gives no total and says where lines are added up', () => {
  const html = page('budget/2026/index.html');
  assert.ok(html.includes('No total is given on this page. The lines are not a sum of what Iloilo receives.'));
  assert.ok(html.includes('Town and city pages add up enacted lines, 2022 to 2026.'));
});
```

- [ ] **Step 2:** Run `node test/fixture-site.ts && node --test test/budget-page.test.ts`. Expected: only the new test fails.
- [ ] **Step 3: Copy.** Replace the first `limitList` entry with the two sentences above, as two entries. Leave the "Do not add them" strings: they are still true.
- [ ] **Step 4: Docs**
  - `budget.md`, Limits: replace "Years are not comparable. Do not sum the lines." with "Years are not comparable. Do not sum the lines, with one exception below."
  - `budget.md`, Pages: replace "No page gives a total." with "The budget pages give no total."
  - `budget.md`, new section after Pages: `## Exception: totals by town and barangay`. Text: "BILO-018 and BILO-022 set a rule of no totals, because lines can be merged or nested. On 2026-12-29 Tristan approved one exception (BILO-044): enacted lines, 2022 to 2026, may be added up per town and per barangay, labelled as added up by BetterIloilo. Everything else keeps the rule: no provincial total, no proposed amounts, no FY2027 stages, no infrastructure or irrigation totals."
  - `infrastructure.md:11`: after "No amounts are summed." add "Town totals are on the place pages: see the exception in [budget lines](budget.md)."
  - Spec: in section 3 and Questions 1 and 2, add "Approved by Tristan, 2026-12-29". Leave question 3 open.
- [ ] **Step 5:** Run the Step 2 command. Expected: all pass.
- [ ] **Step 6:** `git add lib/strings.ts test/budget-page.test.ts docs/data-sources/budget.md docs/data-sources/infrastructure.md docs/superpowers/specs/2026-12-29-town-view-design.md && git commit -m "docs: BILO-044 - allow totals by town and barangay"`

---

### Task 2: Match a title to barangays

**Files:** Modify `lib/infrastructure.ts`. Create `lib/barangays.ts`, `test/barangays.test.ts`

**Interfaces (produces):**
```ts
// lib/infrastructure.ts
export const fold: (text: string) => string;                    // existing body, now exported
export function placeIds(line: BudgetLine, areas: Area[]): string[]; // the expression now inside toProjects; toProjects calls it
// lib/barangays.ts
export type Bucket = 'one' | 'several' | 'town';
export type Match = { bucket: Bucket; codes: string[] };        // PSGC codes; [] for 'town'
export function matchBarangays(title: string, town: Area, areas: Area[]): Match;
```

- [ ] **Step 1: Failing tests.** Build `areas` with a helper like the one in `test/infrastructure.test.ts`, with a unique code per area and the barangays each row needs. Put every town named in the table in `areas`. Assert bucket and matched names, one `test()` per group. Append ", <town>, Iloilo" to each title unless the row shows its ending.

| group (test name) | town | title | expected |
|---|---|---|---|
| a marked name is one barangay | Santa Barbara | `Building, Barangay Cadagmayan Norte` (list also has Cadagmayan Sur) | one: Cadagmayan Norte |
| | Santa Barbara | `Building, Barangay Café` (listed as Cafe) | one: Cafe |
| | Alimodian | `Access Road to Brgy.Cabunsaan Road Section` | one: Cabunsaan |
| | Banate | `Building, Brgy, Poblacion` | one: Poblacion |
| | Miagao | `Road, Barangay Dingle` (Dingle is also a town) | one: Dingle |
| | Cabatuan | `Building, Barangay Tigbauan Road` (Tigbauan is a town) | one: Tigbauan Road |
| a whole comma part is one barangay | Santa Barbara | `Building, Duyan - Duyan` | one: Duyanduyan |
| | Carles | `Building, Barangay Sitio Camendes, Bancal` | one: Bancal |
| numerals and Pob. are the same name | Santa Barbara | `Building, Barangay Zone 2` (listed as Barangay Zone II) | one: Barangay Zone II |
| | Cabatuan | `Building, Brgy. Zone XI` (also Zone I Pob., Zone X Pob.) | one: Zone XI Pob. |
| | San Miguel | `Building, Brgy. 1` (also Bgy. 10, Bgy. 11 Pob.) | one: Bgy. 1 Pob. |
| two names are several | Santa Barbara | `Flood Control, Brgy. Balabag and Jibao - an` | several: both |
| | Santa Barbara | `Road, Barangay Pungsod to Buayahon` | several: both |
| | Santa Barbara | `Road, Brgy. Café to Brgy. Bitaog-Taytay` | several: both |
| | Miagao | `Road, Barangay Durog - Barangay Baraklayan` (listed as Baraclayan) | several: Durog |
| | Maasin | `Concreting of Brgy. Tubang FMR, Brgy. Tubang` | one: Tubang |
| other text is not a barangay | Carles | `Building, Tinigban Integrated School` | town |
| | Santa Barbara | `Circumferential Road, Santa Barbara, Iloilo - Sta. 2+942` | town |
| | Santa Barbara | `Building, Brgy. Poblacion` (not in its list) | town |
| | Ajuy | `Concreting of Brgy. Bairan FMR, Brgy. Bairan` (listed as Barrido) | town |
| | Leganes | `Road leading to Roro Port, Zarraga - Sitio Kaingin, Barangay Nabitasan` | town |
| the City needs a district for a repeated name | City of Iloilo | `Wall, Brgy. San Isidro, Jaro, Iloilo City` | one: San Isidro (Jaro) |
| | City of Iloilo | `Wall, Brgy. San Isidro, Lapaz, Iloilo City` | one: San Isidro (La Paz) |
| | City of Iloilo | `Wall, Brgy. San Isidro, Iloilo City` | town |
| | City of Iloilo | `Office, Brgy. Sooc, Mandurriao, Iloilo City` (listed as So-oc) | one: So-oc |

Also test `placeIds`: an `iloilo-city` line gives `['iloilo-city']` whatever its title.

- [ ] **Step 2:** Run `node --test test/barangays.test.ts`. Expected: FAIL, cannot find module `../lib/barangays.ts`.
- [ ] **Step 3: Implement.** The tests do not fix the method, so use this one, which was prototyped on the live release:
  1. Normalise title and names: `fold()`; dashes to `-`; `Sta.` to `santa` unless a digit follows; `Sto.` to `santo`; `Pob.` to `poblacion`; `Brgy/Brgys/Bgy/Bga/Barangays` to `barangay ` with a trailing space; standalone Roman numerals to digits.
  2. A name's key drops a leading `barangay`, a bracketed district, a trailing `poblacion` (unless it is the whole name), then everything except letters and digits. Match a key with optional spaces, dots or hyphens between characters, longest key first, with no letter or digit right after it.
  3. **Marks:** read a name after each `barangay`, allowing `.` or `,` between. Ignore a marker followed by sitio, hall, road(s), multi, health, services, social, center or captain. After a match, keep reading names joined by `to`, `and`, `&`, `/` or `-`. A marker, `to`, `and`, `&` or `/` with no known name after it is **unresolved**.
  4. **Comma parts:** a part (split on `,` or `;`, brackets removed) counts only if all of it is one or more known names. A part that is only digits does not count.
  5. If several barangays share a key, choose the one whose district is in the title ("Lapaz" equals "La Paz"). If none or more than one fits, it is unresolved.
  6. `one`: exactly one distinct barangay, nothing unresolved, no other town named outside the matched text. `several`: at least one matched, and matched plus unresolved is 2 or more. Otherwise `town`.
- [ ] **Step 4:** Run `node --test test/barangays.test.ts test/infrastructure.test.ts && yarn typecheck && yarn lint`. Expected: all pass, existing infrastructure tests unchanged.
- [ ] **Step 5:** `git add lib/infrastructure.ts lib/barangays.ts test/barangays.test.ts && git commit -m "feat: BILO-044 - match budget lines to barangays"`

---

### Task 3: Add up a town

**Files:** Modify `lib/barangays.ts`, `test/barangays.test.ts`

**Interfaces**
- Consumes: `matchBarangays`, `placeIds`.
- Produces:
```ts
export const YEARS: readonly string[]; // '2022' to '2026'
export type Sum = { centavos: number; lines: number };
export type TownLine = { id: string; title: string; agency: string; year: string; centavos: number;
  mergedLines: number; url: string; bucket: Bucket; barangays: { code: string; name: string }[] };
export type TownMoney = {
  total: Sum;
  buckets: Record<Bucket, Sum>;
  // 'one' lines only in centavos/lines; `shared` counts 'several' lines naming it. Largest first, then name.
  barangays: (Sum & { code: string; name: string; shared: number })[]; // only barangays with a line
  unnamed: number;     // barangays of the town with no line
  lines: TownLine[];   // newest year first, then largest
  twoTowns: TownLine[]; // in neither total nor buckets nor barangays
};
export function townMoney(lines: BudgetLine[], town: Area, areas: Area[]): TownMoney;
```
`url` is the amount's `url`, else the line's `url`, as in `app/budget/[year]/page.tsx`.

- [ ] **Step 1: Failing tests**
  - `each line is in one bucket and the buckets add up to the total`: lines of 100 (one), 200 (several), 400 (town) centavos. Buckets are `{100,1}`, `{200,1}`, `{400,1}`; total is `{700,3}`; line ids are unique.
  - `only enacted lines of 2022 to 2026 are added`: a 2021 `gaa`, a 2027 `nep`, and a line of another town change nothing.
  - `a shared line gives a barangay no money`: a barangay named only in a several line has `centavos: 0, lines: 0, shared: 1`.
  - `a line naming two towns is listed in both and added to neither`: use the `DIVERSION` title from `test/infrastructure.test.ts`. For Dumangas and for Barotac Nuevo: `twoTowns.length` is 1, `total` is `{0,0}`, `lines` is `[]`.
  - `an enacted amount that is not reported is an error`: `measure.state: 'unavailable'` throws `/not reported/`.
  - `the live release adds up`, skipped unless `readLive(dataDir)?.version === '2026-12-29.4'`:

```ts
// Santa Barbara: all 50 titles were read by hand.
assert.deepEqual(santaBarbara.buckets, {
  one: { centavos: 26_400_000_000, lines: 37 },
  several: { centavos: 25_458_700_000, lines: 5 },
  town: { centavos: 17_780_000_000, lines: 8 },
});
assert.deepEqual(santaBarbara.total, { centavos: 69_638_700_000, lines: 50 });
// All 44 units (43 in the province, and the City).
assert.equal(sumOf((m) => m.total.lines), 2238);
assert.equal(sumOf((m) => m.twoTowns.length), 2); // one line, seen from two towns
assert.ok(ones >= 1150 && ones <= 1230, String(ones)); // the prototype gave 1,192
```
- [ ] **Step 2:** Run `node --test test/barangays.test.ts`. Expected: FAIL, `townMoney` is not exported.
- [ ] **Step 3:** Implement `townMoney`. If the live test fails, find the title responsible. Do not change the expected numbers without reporting why.
- [ ] **Step 4:** Run `node --test test/barangays.test.ts && yarn typecheck && yarn lint`. Expected: pass, and locally the live test is not skipped.
- [ ] **Step 5:** `git add lib/barangays.ts test/barangays.test.ts && git commit -m "feat: BILO-044 - add up enacted lines by town and barangay"`

---

### Task 4: Show it on the 44 town pages

**Files:** Create `app/places/[psgc]/money.tsx`, `test/town-money-page.test.ts`. Modify `app/places/[psgc]/page.tsx`, `lib/strings.ts`, `test/fixture-site.ts`

**Interfaces**
- Consumes: `townMoney`, `TownMoney`, `YEARS`, `readBudget`, `peso`, `Provenance`.
- Produces: `export function Money({ name, money }: { name: string; money: TownMoney }): ReactElement`, a server component.

- [ ] **Step 1: Fixture.** In `test/fixture-site.ts` add barangays `0990100002` "Second Village" and `0990100003` "Third Village" under `psgc-0990100000`. Add to `enacted` (plain `line()`, so the infrastructure pages stay at one record each):
  - `line('2025', 4, 'Synthetic hall, Barangay Second Village, Synthetic Municipality, Iloilo', 'iloilo-province', [['gaa', 100000]], 2)`
  - `line('2025', 5, 'Synthetic path, Brgy. Second Village to Brgy. Third Village, Synthetic Municipality, Iloilo', 'iloilo-province', [['gaa', 200000]])`

- [ ] **Step 2: Failing tests** in `test/town-money-page.test.ts`, with the `page()` helper used in `test/budget-page.test.ts`
  - `a town page adds up its enacted lines and says who added them`: `places/0990100000/index.html` includes `National budget lines naming Synthetic Municipality`, `₱7,000.00`, `Added up by BetterIloilo from 3 budget lines`, `2022 to 2026`, and the full `caution` string.
  - `all three buckets are shown with their amounts`: each bucket label, with `₱1,000.00`, `₱2,000.00` and `₱4,000.00`.
  - `barangays are ranked, and one without its own line shows no amount`: the Second Village row has `₱1,000.00`. The Third Village row has `named in 1 shared line` and no `₱`. The page includes `No line was found for the other 1 barangay. That does not mean it received nothing.`
  - `every line has its year, bucket and source link`: the lines table has 3 body rows, each with an `href="https://example.org/`; the Second Village hall row has `covers 2 lines`.
  - `the City page is separate`: `places/0991000000/index.html` has `₱6,000.00` and `from 2 budget lines`.
  - `province and barangay pages have no money`: `0990000000`, `0990100001` and `0990100002` contain no `₱` and no `Added up by`.
  - `no page calls this the budget of the town`: the town page does not match `/town's budget|municipal budget/i` or `/Proposed/`.
  - `a town with no line does not show zero pesos`: `renderToStaticMarkup` (from `react-dom/server`) of `createElement(Money, ...)` with an empty `TownMoney` includes the `none` string and no `₱`. Node cannot import `.tsx` directly. If this import fails, export `summary(money: TownMoney): string` from `lib/barangays.ts`, use it in `Money`, and test that instead.
- [ ] **Step 3:** Run `node test/fixture-site.ts && node --test test/town-money-page.test.ts`. Expected: the money tests fail; the "no money" test passes.
- [ ] **Step 4: Copy**, as `en.townMoney` in `lib/strings.ts`

| key | text |
|---|---|
| `title(name)` | National budget lines naming {name} |
| `addedUp(n)` | Added up by BetterIloilo from {n} budget line(s), enacted budgets 2022 to 2026. |
| `caution` | Money set aside in the national budget. Not the town's own budget, not proof it was spent or built. Only lines naming Iloilo are included. |
| `mix` | Most enacted lines naming Iloilo are public works. Coverage differs by year. |
| `none(name)` | No enacted line naming {name} was found, 2022 to 2026. That does not mean it received nothing. |
| `buckets.one` | Names one barangay |
| `buckets.several` | Names several barangays (shared, not split) |
| `buckets.town` | Town-wide, or barangay not clearly stated |
| `ranking` | Barangays named in budget lines |
| `shared(n)` | named in {n} shared line(s) |
| `noOwn` | No line of its own |
| `unnamed(n)` | No line was found for the other {n} barangay(s). That does not mean it/they received nothing. |
| `matching` | Barangays are read from the line's title by a program. A name it does not recognise is counted as not clearly stated. |
| `twoTowns` | Lines that also name another town. They are not in the total above. |
| `table` | Every budget line in this total |

- [ ] **Step 5: Implement.** In `page.tsx`, call `readBudget()` and `townMoney()` only when `area.type` is `municipality`, `component_city` or `highly_urbanized_city`. Put `<Money>` after the `<dl>`, before "Places within". Add a second `<Provenance>` for the `budget-gaa` dataset, as `app/budget/page.tsx` does. Without a budget dataset, omit the section.
  - Order: total, `caution`, buckets (amount and line count), ranked barangays, `unnamed`, `matching`, lines table, `twoTowns` list if any.
  - Tables follow `app/infrastructure/[place]/filter.tsx`: `<section className="scroll" aria-label tabIndex={0}>` with `th scope`. Barangay names link with `prefetch={false}`. Merged lines use `en.budget.covers`.
  - No new CSS: the visual pass is slice 4.
- [ ] **Step 6:** Run `yarn lint && yarn typecheck && yarn test`. Expected: no failure beyond the baseline. Compare `yarn build` time with the baseline; if it grew by more than 30 seconds, report it.
- [ ] **Step 7:** Check `out/places/0603043000/index.html` includes `₱696,387,000.00` and `from 50 budget lines`.
- [ ] **Step 8:** `git add "app/places/[psgc]/money.tsx" "app/places/[psgc]/page.tsx" lib/strings.ts test/fixture-site.ts test/town-money-page.test.ts && git commit -m "feat: BILO-044 - show budget lines on town pages"` (add `lib/barangays.ts` if Step 2 needed `summary`)

---

### Task 5: Report what the matcher could not settle

**Files:** Create `pipeline/match-report.ts`, `test/match-report.test.ts`, `docs/verification/barangay-matching.md` (generated). Modify `docs/data-sources/budget.md`

**Interfaces**
- Consumes: `townMoney`, `readBudget`, `readPlaces`, and `boundaries/barangays.geojson` of the live release.
- Produces:
```ts
export function pointIn(title: string): [number, number] | null;   // [lon, lat]
export function inside(point: [number, number], polygons: Polygons): boolean; // Polygons from ./geo.ts
export function nearDuplicates(lines: BudgetLine[]): BudgetLine[][]; // same year and normalised title, different amount
export function report(dir: string): string | null;                // Markdown; null without a release
```

- [ ] **Step 1: Failing tests**
  - `coordinates are read from a title`: `'..., Iloilo, 10.827642, 122.531192'` and `'... (10.827642, 122.531192)'` give `[122.531192, 10.827642]`; `'Sta. 2+942'` gives null.
  - `a point is inside its polygon`: inside true, outside false, and a point in the second part of a multipolygon true.
  - `near duplicates are paired, not merged`: `A  ( B )` and `A (B)` in one year with different amounts are a pair; the same titles in two years are not.
  - `nothing is reported without a release`: an empty temp directory gives null.
- [ ] **Step 2:** Run `node --test test/match-report.test.ts`. Expected: FAIL, cannot find module.
- [ ] **Step 3: Implement.** Run directly, it prints to stdout (the pattern at the end of `pipeline/export.ts`). Sections: release version; totals per bucket; a table per town (lines, share matched to one barangay, pesos per bucket); `one` lines whose coordinates fall outside the matched barangay; near duplicates; lines naming two towns; lines in `town` whose title has a barangay marker (unknown spellings); `one` lines matched without a marker.
- [ ] **Step 4:** Run `node --test test/match-report.test.ts && yarn typecheck && yarn lint`. Expected: pass.
- [ ] **Step 5:** Run `node pipeline/match-report.ts > docs/verification/barangay-matching.md`. Expected: release `2026-12-29.4`, 2,238 lines in buckets, one line naming two towns, about three near-duplicate pairs.
- [ ] **Step 6: Check precision by hand.** Read every `one` line matched without a marker, every coordinate disagreement, and every 20th other `one` line. Record the number read and wrong at the top of the report. For a wrong match, add its title to the Task 2 table as a failing test, then fix the rule. Leave unknown spellings unplaced; do not add aliases in this slice.
- [ ] **Step 7:** In the `budget.md` exception section, add: how a line is placed (three buckets), that coordinates are not used, and a link to the report with its command.
- [ ] **Step 8:** Run `yarn lint && yarn typecheck && yarn test`. Expected: no failure beyond the baseline.
- [ ] **Step 9:** `git add pipeline/match-report.ts test/match-report.test.ts docs/verification/barangay-matching.md docs/data-sources/budget.md` plus any matcher fix, then `git commit -m "feat: BILO-044 - report how lines were matched to barangays"`

**Done when:** all 44 pages show a labelled total whose buckets add up to it, the report is committed with its hand-check count, and `git status` still shows Tristan's five files as they were.
