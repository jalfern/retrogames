# forge lane d — 2026-12-25 session (00:31Z start, 3h box; slot d)

## What shipped

**EMBERWOOD: scout round 31 — played as a player, found: 0 (#10918, PR #10922).**

- **The warden kicked slot d for scouting**, not the director replan (the warden's
  own tick read the grind-city trigger "replan not-due"). Scout rules held: play
  as a player, judge the shots, record or stop — no invented work.
- **Desktop leg (1280x720, real keys, 0 pageerrors on every leg):** attract bot
  alive (tick +90/1.5 s); START -> town; shop card open + "NOT ENOUGH EMBERS"
  refusal + B-close; elder potion grant then a lore line on the second press (no
  repeat grant); FERN HOLLOW's five foes and its grass tiles; THE MAW's
  open/close cycle watched at distance (OPEN -> closed -> closed -> closed, hp 8
  intact); ASHFELL / SPIRE / HAWKROOST / the CINDERHAWK roost / CLIFFTOP staged
  with a clean hero between phases; WATCH on the proven route (banner + TAKE
  chip + kit HUD, any input takes over); '?' pause; death -> "ASH FALLS / TAP,
  OR PRESS A, TO RISE AGAIN" -> rise at hp 3 back in town.
- **Phone leg (390x844 with real CDP touch, then 844x390):** tap-to-start; a
  stick drag on the base centre walked the hero +98.6 px; a held-and-released
  ACT chip fired the sword arc (sword fx 0->1); the landscape frame keeps the
  #9183 letterbox with a clean stick/chip band. Shots judged vs docs/ART.md —
  diorama style intact everywhere.
- **found: 0** — recorded in `scripts/scout-log.json` and as the round-31 scout
  section in `src/games/Emberwood/README.md`, with the ruled-out list so round
  32 does not re-hunt: the town palette murk (a mean-luminance probe of a fixed
  grass box reads start == mid-run within noise — a misread, not a fade or a
  lighting bug); a "missing" phone pad (the stick base is a 140x140 `touch-none`
  div bottom-left and the chips are verb-labelled DIVs POTION/BOMB/ACT — present
  by default; button-text probes and off-base touches miss them); the sprig that
  stands on a grass tile (enemy-guarded resource; the contact box is law); the
  elder's lore-on-second-press and `startWatch` refusing a dead hero (by design).
- **Every failure this session was driver-side** and the laws are now in the
  README for round 32: naive walkTo walks into walls (use an in-page BFS over
  world.js static tiles, followed closed-loop); check the legend before `goto`
  (`goto('ow-01', 7, 8)` lands the hero in the lake); door beats need exact tile
  seating (one tile short and "up" faces the wall, not the door); phone touches
  need the stick-base centre and a ~90 ms hold-then-release on the ACT chip;
  reset() between staging phases (a Maw contact death poisons every later read);
  judge brightness with numbers, not eyes.
- **Gates:** docs-only change — `scope` green, Vercel skipped the build (cost
  rule), `static` is the merge gate and passed; no game code changed, so no
  per-game check applies.

## Next queued

- **The director trigger is open.** The grind-city squad shows DUE (trigger
  slice-left:1 @ 00:31:10Z) but the warden's tick read "replan not-due" and
  kicked slot d for scouting instead — the next squad lane should take the
  director pass so nothing is lost.
- Ladder: game-queue 0 open; #1712 parked + declined by all five slots; #10829
  is lane b's (building); #9065 waiting-jon (lane:qa). No halt / red-main /
  steer issues at the walk.
- Round 32's scout, if EMBERWOOD comes up again: the driver lessons above are
  the procedure — they turned every false alarm this round into a recorded law.

## What's playable now

- https://jalfern.com/retrogames/emberwood — unchanged this session (no game
  code merged); the vale plays exactly as the look page promises, town to
  Cinderhawk roost, on desktop and phone.

## Open questions

- None filed this session — slot d has no `waiting-jon` issues open.

DEPTH: lane=d work=#10918 peak=215546 compactions=1