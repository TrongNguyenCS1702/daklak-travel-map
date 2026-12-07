# Đắk Lắk Travel Map Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. If those skills are not installed, execute tasks in order yourself, one commit per task.

**Goal:** A static, mobile-first Vietnamese web app showing a 3D terrain map of the Buôn Ma Thuột area where 2 visitors browse curated places, read a short culture guide, and build a shareable 2 / 2.5 / 3-day itinerary.

**Architecture:** Vite + React + TypeScript single-page app, no backend. Pure logic (data validation, drive times, itinerary, share codec, Google Maps links) lives in `src/lib` and `src/data` with Vitest tests. UI in `src/ui`, map in `src/map` (MapLibre GL JS with OpenFreeMap vector tiles + AWS terrarium terrain). Drive times are precomputed at build time by a script calling OSRM.

**Tech Stack:** Vite, React 18, TypeScript, MapLibre GL JS, Vitest, @testing-library/react (UI smoke tests), Playwright optional for the final mobile check.

**Spec:** `docs/superpowers/specs/2026-12-07-daklak-travel-map-design.md` (read it first). Place research: `docs/research/places-research.md`.

## Global Constraints

- All UI text in Vietnamese with diacritics; font with good Vietnamese support (e.g. Be Vietnam Pro).
- Mobile-first, designed at 375px width; must work on 4G.
- Static only: no backend, no API key required at runtime.
- Base style: `https://tiles.openfreemap.org/styles/liberty`. Terrain: `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png`, `encoding: "terrarium"`, `maxzoom: 15`. Map attribution always visible.
- Photos only from the project owner or open licenses (Wikimedia Commons CC0/CC-BY/CC-BY-SA/PD), credit shown on the card. Never from blogs, news, TikTok, Facebook.
- Descriptions written in own words; never copy sentences from sources.
- Changeable facts (`ticket`, `hours`, open status) need `sources` and `verifiedAt`; if unverifiable, omit the field.
- Never promote elephant riding or bathing.
- Origin "BMT" = Ngã Sáu (Victory Monument), id `bmt`.
- Slot capacities: `sang` 240 min, `chieu` 240 min, `toi` 210 min.
- No places from the former Phú Yên coastal area.

## Review Focus

1. A shared link containing place ids that no longer exist → those ids are dropped, the rest of the plan loads, no crash. (Task 5 test `decodePlan drops unknown ids`.)
2. Shrinking a trip from 3 days to 2 → places in removed slots move to `unscheduled`, none lost. (Task 4 test `setDays moves overflow to unscheduled`.)
3. Tile or terrain server unreachable, or WebGL unavailable on an old phone → the app shows a list view of places and the itinerary still works. (Task 6 test `MapView renders fallback when WebGL missing`.)
4. A day with more stops than Google Maps accepts (origin + 9 waypoints + destination) → link uses the first 9 stops and the UI says the rest were left out. (Task 5 test `dayRouteUrl caps waypoints at 9`.)
5. Corrupted `localStorage` (old version, invalid JSON, storage disabled in private mode) → app starts with an empty plan, no crash. (Task 8 test `loadStoredPlan returns null on bad data`.)

---

### Task 1: Scaffold, types, and place-data validator

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/App.tsx` (placeholder)
- Create: `src/data/types.ts`, `src/data/validatePlaces.ts`
- Test: `src/data/validatePlaces.test.ts`

**Interfaces:**
- Produces (in `src/data/types.ts`):
  ```ts
  export type Category = 'thien-nhien' | 'buon-lang' | 'an-uong' | 'ca-phe' | 'luu-tru';
  export type Tier = 'goi-y' | 'them' | 'lan-sau';
  export type Cluster = 'trung-tam' | 'ven-bmt' | 'nam-serepok' | 'tay-bac-buon-don' | 'ho-lak' | 'xa';
  export type Slot = 'sang' | 'chieu' | 'toi';
  export type CultureSectionId = 'nha-dai' | 'nguoi-mnong-ho-lak' | 'cong-chieng' | 'voi' | 'ca-phe' | 'nen-va-khong-nen';
  export interface Photo { src: string; credit: string; license: string; sourceUrl: string }
  export interface Place {
    id: string; name: string; category: Category; tier: Tier; cluster: Cluster;
    lngLat: [number, number]; durationMin: number; bestSlot: Slot | 'bat-ky';
    why: string; tips: string[]; photos: Photo[]; sources: string[]; verifiedAt: string; // YYYY-MM-DD
    januaryNote?: string; ticket?: string; hours?: string; address?: string;
    cultureSection?: CultureSectionId; unlockAt3Days?: boolean;
  }
  export const BMT_ORIGIN: { id: 'bmt'; name: string; lngLat: [number, number] };
  ```
- Produces: `validatePlaces(data: unknown): { ok: true; places: Place[] } | { ok: false; errors: string[] }`

- [ ] **Step 1: Scaffold** with `npm create vite@latest . -- --template react-ts`, add `maplibre-gl`, `vitest`, `@testing-library/react`, `jsdom`. `npm run dev` shows the placeholder.
- [ ] **Step 2: Write failing tests** in `validatePlaces.test.ts`:
  - `accepts a valid place` → `ok === true`, one place returned.
  - `rejects duplicate ids` → error message contains the id.
  - `rejects coordinates outside the Đắk Lắk highland box` (lng 107.4–109.0, lat 12.0–13.6; coastal lng > 109.0 must fail).
  - `rejects missing photos credit`, `rejects verifiedAt not YYYY-MM-DD`, `rejects durationMin <= 0`.
- [ ] **Step 3: Run** `npx vitest run src/data` → FAIL.
- [ ] **Step 4: Implement** `validatePlaces` (hand-written checks, no schema library needed) and `BMT_ORIGIN` (verify Ngã Sáu coordinates on OSM).
- [ ] **Step 5: Run** `npx vitest run src/data` → PASS.
- [ ] **Step 6: Commit** `feat: scaffold app and place data validator`.

### Task 2: Place dataset (research → verified JSON)

**Files:**
- Create: `src/data/places.json`, `public/photos/*`
- Create: `src/data/places.test.ts`
- Modify: `docs/research/places-research.md` (mark each row verified / dropped, with reason)

**Interfaces:**
- Consumes: `validatePlaces`, `Place`.
- Produces: `src/data/places.ts` exporting `PLACES: Place[]` (validated at import; throws in dev if invalid).

- [ ] **Step 1: Write failing tests** in `places.test.ts`:
  - `dataset passes validatePlaces`.
  - `has at least 12 goi-y, 10 them, 2 lan-sau`.
  - `every goi-y place has at least one photo and a why of 40–260 characters`.
  - `ma-thien has unlockAt3Days true`.
  - `no place mentions cưỡi voi as an activity` (regex `/cưỡi voi/i` must only appear in the culture guide, not in `why`/`tips`).
  - `every id used by the default plans exists` (import `DEFAULT_PLANS` once Task 4 exists; mark `it.todo` until then).
- [ ] **Step 2: Run** `npx vitest run src/data/places.test.ts` → FAIL.
- [ ] **Step 3: Build the dataset** from `docs/research/places-research.md`: verify coordinates, status, ticket/hours (omit if unverifiable), write `why` and `tips` in own Vietnamese words, fetch open-licensed photos (Wikimedia Commons), resize to ≤ 1200px wide WebP, store under `public/photos/<id>-N.webp`.
- [ ] **Step 4: Run** tests → PASS.
- [ ] **Step 5: Write `docs/research/owner-review.md`**: a short table (tên, hạng, lý do) for the project owner to strike or add places. Do not block on it.
- [ ] **Step 6: Commit** `feat: add verified place dataset`.

### Task 3: Drive-time matrix

**Files:**
- Create: `scripts/build-drive-matrix.ts`, `src/data/driveMatrix.json`
- Create: `src/lib/driveTime.ts`, Test: `src/lib/driveTime.test.ts`

**Interfaces:**
- Consumes: `PLACES`, `BMT_ORIGIN`.
- Produces: `driveMinutes(fromId: string, toId: string): number` (symmetric lookup in matrix, ids include `'bmt'`; 0 when equal), `estimateMinutes(a: [number, number], b: [number, number]): number`.

- [ ] **Step 1: Write failing tests**:
  - `driveMinutes returns 0 for same id`.
  - `driveMinutes uses matrix value when present` (inject a fixture matrix via a `createDriveTime(matrix, places)` factory; `driveMinutes` is its default instance).
  - `driveMinutes falls back to estimateMinutes when pair missing`.
  - `estimateMinutes`: haversine km × 1.35 ÷ 45 km/h × 60, rounded up to nearest 5; BMT→Dray Nur fixture (~22 km straight line) gives a value between 35 and 50.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** `driveTime.ts`.
- [ ] **Step 4: Implement script**: for all pairs (plus `bmt`) call `https://router.project-osrm.org/table/v1/driving/{coords}?annotations=duration` in one request (or chunks of ≤ 100 coords), write minutes rounded up to 5 into `driveMatrix.json`. Add npm script `build:matrix`. Run it once and commit the JSON.
- [ ] **Step 5: Sanity check** printed by the script: BMT→hồ Lắk should be roughly 60–80 min; if wildly off, inspect coordinates.
- [ ] **Step 6: Run** tests → PASS. **Commit** `feat: precomputed drive times`.

### Task 4: Itinerary model, default plans, slot load

**Files:**
- Create: `src/lib/itinerary.ts`, `src/lib/defaultPlans.ts`
- Test: `src/lib/itinerary.test.ts`

**Interfaces:**
- Consumes: `Place`, `Slot`, `driveMinutes`.
- Produces:
  ```ts
  export type DayLength = 2 | 2.5 | 3;
  export type SlotKey = `${1 | 2 | 3}-${Slot}`;
  export interface Plan { v: 1; days: DayLength; slots: Partial<Record<SlotKey, string[]>>; unscheduled: string[] }
  export const SLOT_CAPACITY: Record<Slot, number>; // sang 240, chieu 240, toi 210
  export function emptyPlan(days: DayLength): Plan;
  export function activeSlotKeys(days: DayLength): SlotKey[]; // 2→6 keys, 2.5→7 (adds '3-sang'), 3→9
  export function addToPlan(plan: Plan, place: Place): Plan;   // bestSlot of first day with room; 'bat-ky' → first slot with room; full → unscheduled; no duplicates
  export function removeFromPlan(plan: Plan, placeId: string): Plan;
  export function movePlace(plan: Plan, placeId: string, to: SlotKey | 'unscheduled', index: number): Plan;
  export function setDays(plan: Plan, days: DayLength): Plan;  // overflow → unscheduled, order kept
  export interface Leg { from: string; to: string; minutes: number }
  export interface SlotLoad { usedMin: number; capacityMin: number; overloaded: boolean; legs: Leg[] }
  export function slotLoad(plan: Plan, key: SlotKey, places: Place[], drive: (a: string, b: string) => number): SlotLoad;
  export const DEFAULT_PLANS: Record<DayLength, Plan>; // in defaultPlans.ts, from spec §5.5
  ```
- Leg rule for `slotLoad`: the first leg starts from the last place of the previous active slot on the same day, or from `'bmt'` for each day's `sang`; `usedMin` = sum of `durationMin` + sum of legs. The last slot of each day (`toi`, or `sang` on day 3 of a 2.5-day trip) adds a return leg to `'bmt'`.

- [ ] **Step 1: Write failing tests**: `activeSlotKeys counts`, `addToPlan uses bestSlot`, `addToPlan ignores duplicates`, `addToPlan puts place in unscheduled when every slot is full`, `movePlace reorders within slot`, `setDays moves overflow to unscheduled`, `setDays 2→3 keeps everything in place`, `slotLoad counts drive from bmt for morning`, `slotLoad flags overloaded when above capacity`, `default plans contain only existing place ids and none is overloaded` (uses real `PLACES` + `driveMinutes`).
- [ ] **Step 2: Run** `npx vitest run src/lib/itinerary.test.ts` → FAIL.
- [ ] **Step 3: Implement** (all functions pure, return new objects).
- [ ] **Step 4: Run** → PASS. If the default-plan test fails because a slot is overloaded, adjust `DEFAULT_PLANS` and note the change in the spec §5.5 table.
- [ ] **Step 5: Enable** the `it.todo` in `places.test.ts` from Task 2. **Commit** `feat: itinerary model and default plans`.

### Task 5: Share link codec and Google Maps links

**Files:**
- Create: `src/lib/shareCodec.ts`, `src/lib/mapsLink.ts`
- Test: `src/lib/shareCodec.test.ts`, `src/lib/mapsLink.test.ts`

**Interfaces:**
- Consumes: `Plan`, `Place`, `BMT_ORIGIN`.
- Produces:
  - `encodePlan(plan: Plan): string` → base64url of compact JSON, used as `#p=<code>`.
  - `decodePlan(code: string, knownIds: Set<string>): Plan | null` → `null` on garbage or wrong `v`; unknown ids dropped.
  - `placeUrl(place: Place): string` → `https://www.google.com/maps/search/?api=1&query=<lat>,<lng>`.
  - `dayRouteUrl(stops: Place[]): { url: string; omitted: number }` → `https://www.google.com/maps/dir/?api=1&origin=<bmt>&destination=<bmt>&waypoints=<lat,lng|...>&travelmode=driving`, max 9 waypoints.

- [ ] **Step 1: Failing tests**: `encode/decode roundtrip`, `decodePlan returns null for random string`, `decodePlan returns null for v:2`, `decodePlan drops unknown ids`, `code contains only URL-safe characters`, `dayRouteUrl starts and ends at bmt`, `dayRouteUrl caps waypoints at 9` (11 stops → `omitted === 2`), `placeUrl uses lat,lng order`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** (UTF-8 safe base64url). **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: share links and maps links`.

### Task 6: Map view with 3D terrain

**Files:**
- Create: `src/map/MapView.tsx`, `src/map/mapTheme.ts`, `src/map/markers.ts`, `src/map/webgl.ts`
- Test: `src/map/MapView.test.tsx`

**Interfaces:**
- Consumes: `PLACES`, `Place`, `Category`, `Tier`.
- Produces:
  ```tsx
  <MapView
    places={Place[]} visibleCategories={Set<Category>} showLocked={boolean}
    selectedId={string | null} onSelect={(id: string | null) => void}
    onFallback={() => void}
  />
  export function hasWebGL(): boolean; // webgl.ts
  export function applyTheme(style: maplibregl.StyleSpecification): maplibregl.StyleSpecification; // mapTheme.ts
  ```

- [ ] **Step 1: Failing tests** (jsdom, MapLibre mocked): `MapView renders fallback when WebGL missing` (calls `onFallback`), `applyTheme recolors land/water/road layers` (pure function on a fixture style), `markers hide categories not in visibleCategories`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**:
  - Load the OpenFreeMap style JSON, pass through `applyTheme` (palette: đất đỏ bazan, xanh cà phê, kem; muted labels).
  - Add `raster-dem` source (terrarium URL, `tileSize: 256`, `maxzoom: 15`), `setTerrain({ exaggeration: 1.4 })`, a hillshade layer, sky/fog.
  - Initial camera on BMT cluster, pitch ~55°; intro fly-in skippable on first touch. A "Về BMT" button resets to this camera.
  - Markers as HTML elements: icon + colour by category; smaller for `them`; faded with "để dành lần sau" label for `lan-sau` unless `showLocked`/`unlockAt3Days` applies.
  - On select: `flyTo` pitch 60°, then slow `rotateTo` orbit; stop on user interaction.
  - Mobile perf: cap `pixelRatio` at 2, disable terrain below zoom 8, `fadeDuration: 0`.
  - On `error` events from style or DEM source after retry, or `!hasWebGL()`, call `onFallback`.
- [ ] **Step 4: Run** tests → PASS. Manual check in `npm run dev` at 375px: terrain visible around Chư Yang Sin, flying works.
- [ ] **Step 5: Commit** `feat: 3D terrain map with themed style and markers`.

### Task 7: Filters, place sheet, list fallback

**Files:**
- Create: `src/ui/FilterBar.tsx`, `src/ui/PlaceSheet.tsx`, `src/ui/PlaceList.tsx`
- Modify: `src/App.tsx` (state: selected place, filters, fallback mode)
- Test: `src/ui/PlaceSheet.test.tsx`

**Interfaces:**
- Consumes: `MapView`, `Place`, `driveMinutes`, `placeUrl`, `addToPlan` (via an `onAdd(place)` prop).
- Produces: `<PlaceSheet place onClose onAdd inPlan />`, `<PlaceList places onSelect />`, `<FilterBar value onChange onOpenCulture />`.

- [ ] **Step 1: Failing tests**: `sheet shows drive time from BMT and duration label` (`durationMin` ≥ 180 → "nửa buổi", ≥ 360 → "cả ngày", else "~X giờ/phút"), `sheet hides ticket row when ticket undefined`, `sheet shows photo credit`, `add button shows "Đã có trong lịch" when inPlan`, `culture link rendered only when cultureSection set`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** (bottom sheet with drag-to-dismiss on mobile, swipeable photos with lazy loading). **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: filters, place sheet, list fallback`.

### Task 8: Itinerary panel

**Files:**
- Create: `src/ui/ItineraryPanel.tsx`, `src/lib/storage.ts`
- Modify: `src/App.tsx` (plan state, URL hash load, persistence)
- Test: `src/lib/storage.test.ts`, `src/ui/ItineraryPanel.test.tsx`

**Interfaces:**
- Consumes: everything in `itinerary.ts`, `shareCodec.ts`, `mapsLink.ts`, `DEFAULT_PLANS`.
- Produces: `loadStoredPlan(): Plan | null`, `storePlan(plan: Plan): void` (key `dl-plan-v1`, try/catch).
- Load order on start: `#p=` hash (if valid) → stored plan → empty plan (with a visible "Dùng lịch gợi ý" call to action).

- [ ] **Step 1: Failing tests**: `loadStoredPlan returns null on bad data` (invalid JSON, `v:2`, storage throwing), `panel shows overloaded warning text "Buổi này hơi dày"` for an overloaded fixture, `switching to 2 days shows moved places under "Chưa xếp"`, `"Dùng lịch gợi ý" asks for confirmation when plan not empty`, `share button falls back to clipboard when navigator.share missing`, `day route button shows omitted note when omitted > 0`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**: day-length segmented control (2 / 2,5 / 3 ngày), slots with drag-and-drop (library of choice, must work with touch), drive-time chips between cards, per-slot load bar, share and Google Maps buttons. Choosing 3 days sets `showLocked` for places with `unlockAt3Days`.
- [ ] **Step 4: Run** → PASS. **Step 5: Commit** `feat: itinerary panel with share and routes`.

### Task 9: Culture guide

**Files:**
- Create: `src/content/culture.ts` (array of `{ id: CultureSectionId; title: string; body: string /* short markdown */ ; sources: string[] }`), `src/ui/CultureGuide.tsx`
- Test: `src/ui/CultureGuide.test.tsx`

- [ ] **Step 1: Failing tests**: `renders all six sections in spec order`, `opening with section id scrolls/highlights that section`, `every section lists at least one source`, `total body length fits ~5 min read` (≤ 6,000 characters).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Write content** per spec §5.4 in own words from reputable sources (provincial sites, major newspapers, vietnam.travel); include respectful do's and don'ts. **Step 4: Implement** component, wire from FilterBar and PlaceSheet.
- [ ] **Step 5: Run** → PASS. **Commit** `feat: culture guide`.

### Task 10: Visual polish, performance, deploy

**Files:**
- Modify: styles across `src/ui`, `src/map/mapTheme.ts`, `index.html` (meta, OG image, favicon)
- Create: `README.md` (how to run, rebuild matrix, deploy, where data lives)

- [ ] **Step 1:** Use the `frontend-design` skill if available. Apply one coherent visual identity (spec §9), Vietnamese font, motion on sheet and fly-to, empty states.
- [ ] **Step 2:** Production build `npm run build`; check bundle (MapLibre lazy-loaded after first paint), photos lazy, Lighthouse mobile performance ≥ 70 on the built site.
- [ ] **Step 3:** Deploy (GitHub Pages or Vercel/Netlify); confirm tiles and terrain load on the deployed URL; confirm `#p=` share links open the right plan.
- [ ] **Step 4:** Run full test suite `npx vitest run` → all PASS.
- [ ] **Step 5: Commit** `chore: polish and deploy`.

### Task 11: End-to-end check against the spec

- [ ] **Step 1:** On a 375px viewport (Playwright or real phone), walk through: open → fly-in → filter "Buôn làng" → open buôn Jun → read culture link → add to plan → load default 2-day plan → switch to 3 days (Ma Thiên unlocks) → back to 2 (items go to "Chưa xếp") → share link opens in a fresh browser → day route opens Google Maps.
- [ ] **Step 2:** Throttle to "Fast 4G": map visible within ~3 s; block the terrain host: fallback list appears.
- [ ] **Step 3:** Re-read spec §3 "Coi như thất bại" and confirm each point is avoided; list anything unverified for the project owner in `docs/research/owner-review.md`.
