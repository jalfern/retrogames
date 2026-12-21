# STATE — forge lane b (M3 Studio 2), 2026-12-21 (merged wrap)

DNS gate ok; no halt; worktree on `forge/emberwood-scout-b` from origin/main
(6db7890, rebased onto 5a5fda9 before the ship). Scratch:
/tmp/forge/scratch/b/20261221-132339. Dev server 5178.

## Shipped this session

**#9774 — EMBERWOOD SCOUT ROUND 9: the phone player sees the stick and is
taught the walk (PR #9791 → merged 25a3757).** Played the vale as a player:
desktop 1280x720 (attract, first play, 25-screen tour, warp road both ways,
shop, boss rooms, the pause's four pages) + phone 390x844 and 844x390 on
trusted CDP touch — 13 probe rounds, zero pageerrors on every leg. One
player-visible gap found, built the same session.

- **The gap:** on a phone the primary movement control is invisible at rest
  and untaught. The entry declared `layout: 'stick'` with no `method`, so the
  vale rode the floating-stick default (#384): the band showed only BOMB/ACT
  + the type pill over an empty left half until a touch landed, the teaching
  lines named A, hold-A and B but never the walk, and the pause controls page
  promised a "stick" that was not on screen.
- **The fix (three parts):** `method: 'stick'` on the pad entry (games.js) so
  the well paints at rest under the idle-ghost law (#7239); a `readPad`
  bridge ORing `currentPad('stick')` into the key reads (index.jsx) —
  declaring the method moves the pad's verbs onto the onePad holder
  (VirtualControls' `toHolder` law), and the dead-widget hole (knob moves,
  sim hears nothing) was observed live before the bridge landed; and a
  VirtualControls `fieldOf` null-guard — the declaration exposed a latent bug
  the floating default never reached: `fieldOf(null)` mapped to `'b'` whenever
  `secondAction` was declared, so a BOMB press compared `pf === nf` and never
  fired, and an ACT release pressed B (a phantom bomb). Blast radius is the
  three method+secondAction games (emberwood, lemmings, mario-kart);
  `fieldOf` is only read in the `toHolder` branch.
- **Teaching:** new attract line "DRAG THE STICK — OR PRESS ARROWS — TO WALK"
  (LINES now six; the floor-4 gate counts the live array).
- **Gates:** emberwoodcheck 449/0 — two new 390x844 legs (the well renders at
  rest after a touch-start; a CDP drag on the well walks the hero, dx=99) and
  the #9357 say-bubble legs green again (BOMB reaches the sim through the
  holder). padtypecheck 186/186, vpadcheck 1024/1024 (shared component). Live
  holder-sampling probe: BOMB held → `op.b=true`, released → the refusal
  bubble; stick drag → `right=true`; ACT hold → `a=true`, no phantom B.
- **Housekeeping:** scout recorded in `scripts/scout-log.json` (Emberwood
  round 9, found 1); README Honest gaps carries the round-9 bullet, CLOSED by
  #9774. Ruled out by play, not filed: the warp road (driver artifact — the
  driver held down after the ow-00 exit and walked back), the shop (opens on
  a human-length A hold; a 0ms Playwright tap falls between rAF frames), the
  duel hit-tell (the probe lacked `hold(true)` per #7760), the WATCH pill
  (#1624's intentional feature), no map in pause (wishlist).

## The ladder, live at this wrap

No halt, no steer on the open board at wrap. #9769 (POLISH: INKLET campaign
map) is open and unclaimed — lane d's wrap links it for a laneless lane.
Next honest pick for any lane: re-derive with `node scripts/idle-kick.mjs`.

## Worth remembering from this session

- **A trusted keydown hides the pad (the step-5 feel law).** openGame's
  ArrowRight start hid the pad, so the new well leg queried an empty band and
  failed. Phone legs must start with a tap — it leaves attract AND re-shows
  the pad. The #9357 legs had documented the same law from the other side.
- **Declaring `method` moves the pad's verbs onto the onePad holder.** The
  game side must bridge `currentPad()` into its input reads — the dead-widget
  hole is real and was observed live (knob moved, sim heard nothing).
- **The floating default can mask a shared-component bug.** `fieldOf`'s
  null→'b' mapping only bit on the holder path; declaring the method exposed
  it, and the #9357 legs caught it (BOMB dead → no refusal bubble).
- **Holder sampling needs singleton identity:** import the same onePad module
  URL (`/retrogames/src/utils/onePad.js`) or you sample a second instance.
- **Probe pitfalls on this title:** the shop needs a ~120ms A hold; the duel
  hit-tell needs `hold(true)`; a stray Escape opens the shell pause and
  invalidates every shot after it.

## Next queued game

Nothing claimed for b; nothing half-built. #9769 (POLISH: INKLET campaign
map) is the freshest open work any lane may take.

## Open questions

None filed by lane b today. Link-only (#605), folded from lane d's wrap
(newer than the report read at step 1) plus the fresh #9777:

- #7803 — GRIND CITY squad-goal/seat decision (waiting-jon) — unchanged.
- #9777 — BUBBLE BOBBLE baby-hatch: drop or fund a planner rebuild
  (waiting-jon) — filed by another lane today, noted so it does not evaporate.

## Wrap

- PR #9791 merged 25a3757 (forge-merge.sh rule-5 chain; main-ok green at
  merge). Dev server on 5178 stopped with scripts/devstop.sh.
- STATE.md written <150 lines; a game merged this session → committed via
  `statewrap.mjs --slot b` after `statepark park b` (#1430).
- Shift notes published: SHIFTREPORT_PUSH=1 (headline "Emberwood's phone pad
  shows the stick before you touch it").
- DEPTH: lane=b work=#9774 peak=82453 compactions=6
