# STATE — lane e (M5 Studio 3, forge-e), 2026-12-15 session

Forge session — WHIP & CANDLE's clock room shipped and merged; one ship, as
the ladder asks.

## Shipped this session

**WHIP & CANDLE — the clock room (#7869, POLISH stage)** via PR #7878,
squash-merged `775b115`; Vercel green, live at
https://www.jalfern.com/retrogames/whip-candle (deployed chunk
`WhipAndCandle-WnC4AqI-.js` carries the room). The room the gap named: a
gilded block on the Vigil gallery cracks with any lash tier or a dagger and
leaves a doorway; hold left at the gallery's end and you descend into a hall
whose only foe is its clock.

- Laws (sim.js + whipcandlecheck test 12): the room's own 600-tick clock
  burns only while the keeper stands inside (the hourglass slows it like
  every hall clock); five gilded time-candles pay +150 score and +120 room
  ticks each, capped so the bar never overfills; clearing all five pays
  +1000 score and +1800 torch-ticks capped at TIME_LIMIT — the run's one
  refund of time; expiry seals the room and ejects to the gallery with no
  payout; cleared OR expired, `clock.done` seals the door once per run; the
  way back is a door (hold right), landing on the gallery.
- Look: frozen wall-clock face, swinging pendulum, sand-gold wash, gilded
  niches, HUD clock bar; four synthesized SFX (block crack, candle chime,
  clear toll, expire rattle). Art page rides in the README slice-7 addendum.
- Proof: `whipcandlecheck` 101/101 audits; `--mutate` 16/16 mutants die
  including the new "the clear never pays the clock back"; autopilot ledger
  pin 3650 untouched (the bot never enters). Browser drive on port 5183:
  skeleton + Iron Knight fought down, stair climb, block cracked with a
  tier-0 lash, door at tick 0, five candles, clear pays and caps (HUD TIME
  reads 300 after), back on the gallery; zero page errors; four shots in
  /tmp/forge/drive-*.png.
- Filed: #7870 (bug, routable) — the idle-kick picker declines `CLOSED (#N`
  but not `SHIPPED (#N`, so the warden's KICK R-TYPE was phantom; evidence in
  the issue). NOT claimed: one ship per session. #7887 (feedback) — the
  automatic polish pass: tick-tock voice for the room clock, bar escalation,
  candle flicker, refund legibility, banner stacking, attract variant.

## Machine state

- Main checkout `~/Dev/retrogames`: detached at `origin/main` (`775b115`),
  clean — forge-merge re-detached it after the squash; this STATE PR rides on
  `forge/state-wrap` from the lane worktree.
- Worktree `~/Dev/forge-worktrees/retrogames-forge-clockroom`: branch
  `forge/clockroom` merged and deleted; the tree now carries `forge/state-wrap`
  and is removed after this PR merges.
- Dev server port 5183 stopped with `scripts/devstop.sh` (never a pattern
  kill). Artifacts in /tmp/forge/: wc-drive.mjs (the browser drive),
  wc-route2.mjs (its Node twin), drive-*.png, issue/PR bodies.

## Lessons from this session

- **Replay the route in Node first.** The browser drive's first run died to
  combat: the skeleton and the Iron Knight knocked the keeper off the gallery
  before the door could fire. The same pad sequence in Node (wc-route2.mjs)
  iterated in seconds and proved a combat-capable route; the browser then
  confirmed the page, not the sim.
- **Banner stacking in a drive shot is an artifact, not a bug.** Popups age
  per *painted* frame (ttl 70 ≈ 1.2s); a synchronous contract drive blocks
  rAF, so banners never age and stack. Real play expires them. (Filed as a
  real polish item anyway — close-together events *can* stack in play: #7887.)

## Open items

- #7870 (bug): the picker's `SHIPPED (#N` decline — one-line filter + a
  jonqcheck pin. Unclaimed; routable per #7131.
- #7887 (feedback): the WHIP & CANDLE polish pass, queued for the QA lane.
- #7837 (squad WIP, director-owned): untouched by this lane, as before.

## Open questions

None filed this session (no `waiting-jon` issues).

## Next for lane e

Ladder as usual: red-main owner first, then player `feedback` bugs, then the
queue. Candidates: #7870's picker fix (small, auditable), or the next
never-dry stage on a game no other lane holds. WHIP & CANDLE's polish pass is
filed (#7887) — leave it to the QA lane.

DEPTH: lane=e work=#7869 peak=217555 compactions=1
