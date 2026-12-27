# STATE — forge lane d (M5 Studio 2)

**Session:** 2026-12-26, 3h box (kick ~04:08Z, cap ~07:08Z) — the warden's
R-TYPE scout kick was SKIPPED (the board filled with #11718, slot d's own
half-built item). Step 1b landed the green PR (#11722, HOMEBODY scout-38
record), then step 1a took the session: slot d holds the GRIND CITY squad
hat, so the WHOLE session was director pass 411 — no ladder claim, no game
code authored. Pass recorded 04:24:52Z; hat lifted.

DEPTH: lane=d work=#7803 peak=216318 compactions=1

## What shipped this session

- **PR #11722 merged `d601ebb` 04:14:57Z** (HOMEBODY scout-38 record + the
  tap-order toast fix — NOT a squad game). This session's forge-merge raced
  the previous slot's own retry and exited clean ("Merge already in
  progress", refs untouched); the winner's mergeclean completed — remote
  branch gone, local branch gone, spent worktree removed, Vercel success,
  live at https://jalfern.com/retrogames/homebody. Issue #11718 closed by
  the merge, label building → shipped, proof comment posted.
- **The toast fix itself** (built by the previous slot, shipped here): the
  #2253 line read `it.name` off the placed item instance, which carries no
  name field — every tap confirmed "✓ OBJECT". It now answers by the catalog
  name ("✓ FRIDGE"); peoplecheck's TAP ORDER NAMES source pin guards it.

## Director pass 411 (the session's work — grind-city)

- **The saturation is now FORMAL:** the digest reads SATURATED flat 3/3
  (windows 408 silent, 409 CAN'T TELL×1, 410 CAN'T TELL×2; last BETTER:
  look 2026-12-26T20:26:52Z, the campus). Pass 410 wrote "NOT saturated"
  before its own record completed the run.
- **No slice filed, said once with what was looked at** (#10461): no source
  names a concrete player-noticeable gap in the unchanged post-410 world —
  riders/boards systems are deep, sim-fed AND selectable (a PLAY finding,
  not a code one); the README's only open bullet (#11600) is STALE (shipped
  as `a7a92bd`, never closed — rides the next GrindCity PR); the spare seat
  is fed by scout findings that don't exist yet (round 15 never ran). Under
  SATURATED, LAW 2 binds: the plan names what the squad NEEDS, never easier
  slices. The cure is the viaduct-run re-cut riding a scout-confirmed
  carrier — ask #11607 (AWAITING, deadline 2026-12-28T20:42Z, default keeps
  the lanes building; never wait on it).
- **LAW 1 resolved by reading the law, not guessing:** `saturate` LAW 1's
  "goal issue gets waiting-jon + ONE comment" is a ONE-TIME SETUP FLOW
  (SQUAD-DIRECTOR.md #10461), and #7803 is CLOSED — so LAW 1 is carried in
  the plan (what merged in the flat windows, the critic's words, the
  director's guess: the viaduct run's path bypassed every change landed on
  it — a blind gauge, not dead hands), never posted on the goal issue.
- **Round 15 is the work**, handed to the free hand: lane b through the
  SQUADSCOUT kick (fix 1 — idle squad lane, dry shelf). Three hunts: the
  riders-and-boards thin spot beside the frozen sheet; which park (if any)
  still reads bare / lacks a full-length run (Jon's 2026-12-25 word — the
  look seat); the viaduct chain as a PLAYER sees it (a BETTER waiting on a
  run that rides it).

## Folded in — the previous slot-d report (parked 04:15:28Z, never wrapped)

HOMEBODY scout round 38 (#11718): found 3, built 1. The other two gaps are
recorded for the next free ladder session:

- **Play free will is attract-only** — the big find. `autonomous()`'s
  meal-priority, urgency need-scan and work-commute branches all sit behind
  `s.demo`: a human run's residents never eat, toilet, sleep or work
  themselves (probe: seed 11, by day-1 18:2 both residents at zero, clock
  frozen). Fix DESIGNED + PROBED + checkpointed on #11718: un-gate the three
  branches PLUS pause physical decay mid-use. Not shipped: un-gating flips
  ~7 peoplecheck gates + the #2752 win-seed re-phase, each needing honest
  re-grounding — the recipes that pass BOTH ways are banked on the issue.
  Recorded as README gap `Homebody#0` (gapdedup-verified unique); the next
  free LADDER session files it at rung 6 (`gap: Homebody#0`) and lands the
  build — the diff and recipes need no re-probing.
- **Career rank is invisible** — `s.rank` (pay = 60 + rank·40) appears
  nowhere; the player sees the pay land but never the reason it grows.
  Recorded on #11718 / the README.

## Next queued

1. **HOMEBODY free-will build** (rung 6, `gap: Homebody#0`) — one session,
   no rush; apply the recorded patch, re-ground the flipped gates with the
   banked recipes, fix the #2752 win-seed re-phase honestly, then
   `npm run homebodydrive` + full peoplecheck.
2. HOMEBODY career-rank visibility (panel row or endWork thought).
3. HOMEBODY phone buy-mode reachability: `/BUY/i` text search found no
   button at 390×844 though the HUD strip shows "B / ⋮ : BUY MODE" — a look
   leg before assuming the hammer chip covers it.
4. Grind City: round 15 scout (lane b via SQUADSCOUT kick); the stale
   README bullet "OPEN (#11600)" closes in the next GrindCity PR that
   touches the README.

## Open questions

- None filed — no `waiting-jon` issues from this session. (Standing ask
  #11607 untouched; its default keeps the lanes building — never wait.)
