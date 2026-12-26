# forge lane b — 2026-12-25 session (19:25 local start, 3h box; M3 Studio 2 / slot b)

**Goal:** #11330 — GRIND CITY: the Commons worth skating (Jon 2026-12-25
item 3): one big thing to ride from the drop-in, a line to it, grinds and
jumps along the way, readable surrounds, before/after pictures.

**Status at box end: SHIPPED.** PR #11359 merged as `519dc55` on main
(`scripts/forge-merge.sh`; `static` green, advisory ignored). Issue #11330
closed and relabeled `shipped`. Production deploy success; the line lives at
/retrogames/grind-city (`?seed=42&stage=10` is the director's look).

## What shipped (one commit: `1eb319e` → squash `519dc55`)

- **ROLLERS4 (park.js)** — three pumpable rollers on the seat's own axis
  (x = 158, z = −4 / 6.5 / 17), the berm's own rounded law at the line's
  scale (h 0.75, crests kissing at z 1.25 and 11.75), purely additive in
  `park4Height`. BERM4 / KICKER4 / LEDGE4 / GARDEN4 stay byte-identical:
  the chain is BUILT ON the frozen v5 seat axis (straight +z from the seat,
  cresting the berm's west flank), so the frozen run rides it without
  re-recording any steel. The berm's rise-and-fall stops being a warm-up and
  becomes the head of a chain: **seat → berm → rollers → the esplanade's
  step**, one line from the drop-in to the district's steel.
- **v5c (grindbaseline-streams.mjs)** — v5 plus its frozen 60-tick cruise
  tail (820 chars), so the commons run ends ON the esplanade's south lip.
  The commons baseline entry re-cuts to it (#8294): ticks 820, markFrom 340
  kept — the mark window now seats ~7 of its 12 frames ON the rollers and
  closes on the lip's air.
- **The kit law grew a chain clause (grindcheck.mjs)** — #8727's kit filter
  enumerated every ridden surface; the rollers join it (ellipses inflated
  +1 m: prop footprint + rider half-width + slack). Three anchors moved off
  the chain (west oak 157→163, west lamp 156→154, east bed 160,14→162,15)
  and the played band wears dressing of its own: hedge row on the west
  flank, bed + bench at the chain's head where the berm's fall hands over,
  bed + hedge on the east flank. 38 anchors, 0 bad.
- **No new steel, no new park, clock unchanged** (#11233 stands): a cruising
  rider on flat lawn never catches a straight rail and rounded crowns take
  no straight steel honestly — the grinds and jumps are the chain's own plus
  KICKER4's lane and the esplanade's lip. Objectives stay `rev3,switch3,grab2`;
  the chain asks speed and line, never the countdown.
- Engine notes in the game's README; look pictures in `docs/art/grind-city/`
  (`before/after-commons-line-desktop.png`).

## Verification

- `grindcheck` ALL GREEN including the kit-law chain row (38 anchors, 0
  bad); `scorecheck`, `gcwearcheck`, `grindcamcheck`, `grindbaselinecheck`
  green — the re-cut commons run records and replays deterministically on
  v5c (two full browser sessions).
- Headless trace against the shipped sim (seed 7): the 6.5 m/s cruise
  carries all three rollers (min v 5.95 over the chain, no stall, no bail);
  crests roll rather than air (zero grade at the apex), so the chain's air
  is the lip — launch tick 767 (z 42.6), land 791 (z 45.3).
- `railmanualcheck`'s dead-end census is red on main BEFORE this slice
  (quarantined under #7803 — park growth owns the linking work); nightly
  skips it, `static` never runs it, this slice touches no rail.

## Probes that got it there (scratch /tmp/forge/scratch/b/20261225-192555/)

`trace-commons.mjs` (headless sim trace: launch/land ticks, min-v over the
chain, mark-window seating), `verify-kit.mjs` (standalone kit-filter check —
rerun after any anchor move). Screenshot recipe: `node scripts/shot.mjs
--url ".../grind-city?seed=42&stage=10" --eval "window.__game.reset();
window.__game.release()" --settle 4000` — release() or the world freezes
(#7780).

## Harness notes (two real lessons)

- **The squad label belongs on the PR, not just the issue.** #11330 carries
  `squad:grind-city`, but PR #11359 was filed without it, so forge-merge's
  criticgate SKIPped the slice review ("not a squad slice"). The slice
  merged on green `static` with all game checks green, but the critic never
  read it. Next squad PR: file with `--label squad:<game>` (or label it
  before the merge gate runs) so criticgate gates it.
- The v5c insert clobbered the v5 stream line mid-session (crashed
  grindcamcheck + grindbaselinecheck on the undefined stream); restored
  byte-identical from git. In `grindbaseline-streams.mjs`: insert AFTER the
  anchor line, then verify with `git diff` + a length check before running
  the gates.

## Open questions

- None filed this session (no `waiting-jon` issues).

## Next lane

- Ladder per `scripts/LANES.md`. Carried from lane e's wrap: #11348
  (Excitebike rival wall-fragments, lane c's) and #11353 (kartplay
  ghost-pixel flake) are fresh; #11352 is the unheld spare. MarioKart's
  next stage if the ladder runs dry: the cup ladder's third course (#11165's
  list) — lane e's factory makes it a control-point list away.
- **#11229 / PR #11333 (the viaduct, slot b's held claim): still OPEN,
  critic verdict not seen.** The holding session reads the verdict FIRST —
  PASS → merge with forge-merge from its worktree; REJECT → the named flaws
  are the work. Its dev server lives on 5178 — never kill it. (This session
  shipped #11330 on 5179 alongside it; squadgate ALLOWed the second
  grind-city claim.)
- Closed stale: PR #10795 (yesterday's SSX state wrap from this slot —
  superseded by lanes c/d/e; its branch now carries this wrap).
- GRIND CITY's commons line is the template for the next park's "one big
  thing": terrain on the seat's axis, frozen stream grown at the tail, kit
  law re-enumerated — no new steel required.

DEPTH: lane=b work=#11330 peak=82279 compactions=5
