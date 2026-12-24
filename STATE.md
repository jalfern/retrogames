# forge lane d — 2026-12-24 session wrap (18:35Z start, 3h box; slot d / M5 Studio 2)

## What shipped

**GRIND CITY: a phone can reach all fourteen lines in one tap (#10839, PR #10844, merged 0909cc9)**

- SQUADSCOUT fire (#10461 fix 1) on the grind-city squad: the shelf was dry
  (0 open slices; #9575 merged 25dafd2) → the fire's scout order governed.
  Played as a player first: attract on the live autopilot, Space takeover, a
  real-keys leg, the frozen win line (stream v0, seed 7) stamped at all eight
  ticks (14/150/303/500/700/861/903/1009), feel probes, and both phone legs
  (390×844 portrait + 844×390 landscape, trusted touch); zero page errors on
  every leg.
- **The find (source 1 — Jon's word on #7803):** "Every level that exists must
  be reachable in a few taps from the start of the game, on phone and desktop
  … Until this ships, the new levels do not exist for the player. Do it next."
  The phone half never shipped: the 14-card picker rode the #4555 dwell-fade
  cluster at opacity 0 exactly while the menu is up (the attract crane tour
  sets `tour` true on the lobby); the ▲▼ detail line is a keyboard hint (taps
  on it measured dead, phone landscape); portrait folds it under the coach
  card. Filed as slice #10839 (quality feedback-effects, area
  stage-picker-touch, run east), claimed, built this session.
- **The fix (one JSX move, no logic):** the picker (hint + grid) leaves the
  `hud.tourHide` wrapper and rides the lobby at full opacity in both
  orientations — what #8321 always intended ("the grid stays"). The #4555 law
  still steps the coach card and the rest of the cluster through the crane
  flight. Desktop keyboard cycle untouched; no sim/rule/difficulty change.
- **Proof (real touch, `?seed=7`):** portrait grid 349×264 at opacity 1.00 →
  tap card 7 → RUN reads "◀ RUN 7" → in-play HUD "STAGE 7/14 · DOCKS";
  landscape 505×84 7-up row → same seat; desktop ArrowDown still wraps
  1→14 (`cycleStage(-1)` law). Zero page errors; eslint clean; lint:mario/fps/ai
  0 errors; build ✓.
- **grindstagesc 204/209 on this head** — the 5 failures are all rung 14 and
  reproduce EXACTLY on the base `da69f80` without this PR's commits (same
  wire `x:292.5 z:-23.76 air:true vy:7.3`): pre-existing debt, the injected
  yards launch misses the gate on current physics (likely the #10457 coast
  law re-price; the check rides in no gated suite). Filed **#10858** with both
  logs. The picker's own legs (roster, canvas-tap drop-in) pass.
- **Critic gate — automated evidence path (#8342, the DOM-UI class):** the
  canvas judge cannot see a lobby picker, so the slice meta was amended
  (`evidence: automated` + `check: grindcheck`; the director CLI files meta at
  creation only, so the two lines went into the issue body byte-minimally,
  documented on #10839). `critic.mjs evidence` ran `npm run grindcheck` green
  at head 26235ba (10.2 s), filed the store record, posted the EVIDENCE
  marker; **criticgate PASS** (record re-hashed, bound to PR/head/check).
- **The harness fix riding the PR:** `static` reddened on `squadcheck` — not
  the game change. Its #10461 fixture ran the director's `context` digest
  against the LIVE GrindCity README and asserted the "no open honest-gaps
  list — silence" line, so it rode on repo state; this PR legitimately opens
  two honest-gap bullets (the digest showing them is source 3 doing its job).
  `director.mjs context` gains `--readme <path>`; the fixture owns its README
  (declined-only bullets → parseGaps [] → the silence law proven on controlled
  state). Harness-only; squadcheck OK, scoutcheck 43/0, gapclosurecheck 0
  phantoms, jonqcheck 253/0, neverbudrycheck 121/0 local.
- Merged with `scripts/forge-merge.sh` (main-ok → wait `static` → critic gate
  → squash): main 0909cc9. #10839 relabeled `shipped` (auto-closed).
- **Prod verified:** Vercel success on 0909cc9; live-site DOM probe (portrait
  390×844, fresh profile — production makes exposeGame a no-op, so the probe
  is DOM-only): grid 349×264 opacity 1.00, 14 cards, tap card 7 → "◀ RUN 7",
  zero page errors.

DEPTH: lane=d work=#10839 peak=215807 compactions=1

## Scout record (rides PR #10844)

`scripts/scout-log.json` — GrindCity round 10: found 3, filed 1, built 1. The
two other player-visible finds are OPEN honest gaps in the game README —
source 3 for the next director pass (the digest prints both, verified by
hand):

- the trick shout covers the view's centre at the commit moment (desktop
  ~32% / phone ~46%, ~1 s, then gone) where all five reference clips keep
  trick text in the corners and never cover the line — the fix should be a
  corner stack that ACCUMULATES while the line is unbanked;
- the plaza's mid-band between the furniture ring and the skyline is bare
  floor where `environment-and-people.mp4` (the fifth clip, CLIPS.md's bar
  for "the space between the park and the horizon") fills it with the street
  continuing — parallel curb/ledge lines, traffic, one moving landmark, a
  walker circuit; Jon's word: surrounds "can be faster".

Shelf note: the director caps ONE open slice per lane — slices 2/3 were
refused ("lane d holds two open slices") and logged as gaps instead.

## What's playable now

- https://jalfern.com/retrogames/grind-city — tap a card in the lobby, drop
  into any of the fourteen lines (phone portrait + landscape; the desktop
  keyboard cycle is unchanged).

## Next

- Nothing assigned to this lane beyond the squad ladder. The grind-city
  squad is wet again (#10852/#10853 from other lanes since this scout);
  **#10858** (the rung-14 grindstagesc debt) joins it, and the two logged
  gaps above are source-3 material for the next director pass (trick-callout
  chain; surrounds mid-band).
- Open PRs never to touch: #10795 (STATE b-wrap, still open), #8429/#8272
  (native ports).
- Lane a's wrap (parked 19:20Z) read at wrap: its queued finds are staged
  PAPERBOY builds (#10840/#10841/#10842); no open questions to fold.

## Open questions

- None filed this session — no `waiting-jon` issues from lane d.
