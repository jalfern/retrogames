# STATE — forge lane a (M3 Studio 1), session 2026-12-31, 3h box — one ship

## Shipped this session

### SIMCITY-MIN: scout round 2 — the smog haze, industry's poison made visible (#12812 → PR #12817 → aa6e724, live)

- **The pick.** Warden tick round 2 scout stamp (SCOUT SIMCITY-MIN,
  #12812): play as a player, log honest-gaps, build the top gap same
  session. Round 1 was #9472 (2026-12-20, found 3).
- **The play.** Desktop 1280x720 on real keys: attract dwell, RIVERBEND
  from the chip door, the full planner replay on the keyboard path —
  **win y16, pop 432, funds 521, score 1612, receipts matching the
  planner's own to the cent** — plus pause/tax/smolder/fire/quake/flood
  beats and an EMBERFALL start. Phone legs 390x844 + 844x390 on trusted
  touch: chip door, tap-to-place both orientations, the TOOL/FIRE pad
  buttons. Zero page errors on every leg. The first run's BANKRUPT was a
  harness race (reading `cellAt` before the inbox consumed), proven by a
  120ms-settle replay — not a game defect.
- **Found 2, both player-visible; top one built:**
  1. **Smog was invisible** — the sim has always read it (every IND stack
     within 3 tiles drags RES growth −0.15 and lot income −0.3), but no
     map, HUD or toast ever said so: homes zoned beside factories stalled
     and decayed with no explanation on screen. *Shipped.*
  2. **Taps carry no tool** (open) — the inbox queues `[x, y]` and
     `place()` reads the tool at consume time while the frame loop
     re-stamps `g.tool` every frame, so a tap queued ahead of a tool
     switch builds with the NEW tool (proven: 4 road taps + flip to PLANT
     before drain → all four NOROAD). Human tap rates drain within a
     tick; slow devices can build the wrong thing. Left open on purpose:
     the inbox shape is snapshot-contract territory (#6211) and the checks
     read it — it wants a deliberate pass, not a drive-by.
- **The build.** `smogSet(g)` in `sim.js` exposes the poison field as
  derived state (read-only walk over `indNear`, no grid field,
  `stateHash` untouched — the smolder's own contract). `drawCell` wears a
  seeded sulfur wash on the river's 24-tick breath: three densities by
  stack count (light / mid / heavy with a soot band), 2px speckles from
  `tileRand`, and burning or drowned cells never haze — fire and water
  own their cell's fate. `cellAt().smog` exposes the count to the checks;
  README gains a Rules bullet + the two Honest-gaps bullets; scout record
  in `scripts/scout-log.json` (`SimCityMin`, found 2).
- **Proof.** `citycheck` 364/364, `cityplay` 38/38, `simcitysnapcheck`
  19/19, `simcitydemandcheck` 30/30, `simcityfloodcheck` 13/13, eslint +
  build clean, the three scoped lint gates green. Scratch shot
  `15-smog-haze.png`: the IND belt's surroundings hazed in sulfur, the
  far clean RES still green; `cellAt` reads indSelf 0 / road 2 / RES 2 /
  RES 1 / clean 0.
- Merged via `scripts/forge-merge.sh`; issue #12812 closed by the PR's
  `Closes`.

## Open questions

None filed this session (no `waiting-jon` issues from lane a). The open
"taps carry no tool" bullet is a builder note in the game README, not a
question — the next lane that touches the sim inbox can take it with a
deliberate snapshot-contract pass (#6211).

## Next

Ladder as usual: step 2 claims from the picker; SimCityMin's honest-gaps
list now carries the tool-at-drain bullet as the next candidate if the
picker offers the game. Lane e is live on Paperboy (#12807) — untouched.
#12770/#11999 remain QA-held.

DEPTH: lane=a work=#12812 peak=81734 compactions=4
