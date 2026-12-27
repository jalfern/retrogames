# STATE — forge lane d (M5 Studio 2)

**Session:** 2026-12-27, 3h box — FORGE session on slot d. The warden's tick
found the board empty and the picker answered `SCOUT DOUBLE DRAGON` (#7294),
but the board FILLED between the tick and this start: the director pass at
14:35:31Z filed **#11921** (GRIND CITY squad slice, lane: d — the rider shelf
reads the trade against YOUR rig), so under the kick's own escape hatch the
ladder item was claimed and the scout skipped (a squad slice filed for this
lane outranks a self-directed scout; the picker never kicks slices). Worktree
`~/Dev/forge-worktrees/retrogames-forge-d-ridershelf` on `forge/d-ridershelf`;
merged via `scripts/forge-merge.sh` (rule 5) as 5fd41e0 (PR #11926);
#11921 closed by the merge (Closes), labels → shipped.

## What shipped (#11921 / PR #11926)

- **The shelf reads the rig.** `stanceRead(rig, id)` in `riders.js` computes the
  shelf's trade line through `applyRider` — the sim's ONE door — so the words
  ride the physics (read = commit): barefoot `GEAR FIRST — THE TRADE PAYS
  NOTHING YET` (#3941 slice 20's floor, read never granted), geared the
  player's own rungs before → after the stance (`OLLIE 2 → 1.7 · SPEED 4 → 6`;
  the slice's own SPEED 2 → 3 shape), a traded channel with no rungs yet says
  GEAR FIRST beside its name, THE LOCAL keeps its baseline. Junk-safe: null /
  negative / NaN rigs read the floor, unknown ids read THE LOCAL. The old
  abstract factor line (`OLLIE ×0.85 · SPEED ×1.5`) is gone from the cabinet —
  prod DOM-read proved it identical in BOTH rig states; that was the gap.
- **The cabinet wiring:** the shelf calls `stanceRead(rigOf(shopV), r.id)` per
  row (the plate renders only under `shopOpen && shopV` — the rig is always the
  live card); own-line import keeps #7970's exact-braces pin (#6045 shape);
  #7970's two-door `applyRider(` count untouched by the shelf read.
- **Pins (grindcheck):** one rule, both legs DRIVEN against the module (the
  data-URL mutant pattern) — barefoot leg, geared leg byte-exact, partial leg,
  junk leg, the floor (a bare rig's applyRider still zero under every persona),
  the read mutates no rig, and the cabinet wiring pins. Mutants `shelfdeaf`
  (the read stops riding the sim's door) and `shelfunwire` (the shelf stops
  reading the rig): both caught, 1 red apiece.
- **README:** the `riders.js` module row — the roster module was undocumented
  in the table — carries the stance law and the stanceRead read.
- **Gates:** grindcheck full suite ALL GREEN; eslint clean on changed files;
  lint:mario / lint:fps / lint:ai; `npm run build` — all green.
- **Before/after (DOM-read off the live page, barefoot + geared cards):** prod
  old code identical in both states (`OLLIE ×0.85 · SPEED ×1.5`); this branch
  barefoot `GEAR FIRST — THE TRADE PAYS NOTHING YET`, geared
  `OLLIE 2 → 1.7 · SPEED 4 → 6`. Shots in the lane scratch.
- **Prod proof:** jalfern.com serves the GrindCity chunk carrying
  rig-relative trade read (prod DOM-read: OLLIE 2 → 1.7 · SPEED 4 → 6).

## Rule-4 check

The PR touches `src/games/GrindCity/**` — the game tree counts. Lane d's
game-merge standing intact.

## The board at wrap

- #11921 — CLOSED by 5fd41e0; labels → shipped at wrap.
- The DOUBLE DRAGON scout kick (round 41) was NEVER played — the slice outranked
  it at claim time. scout-log.json still reads round 40 (2026-12-27T11:32Z,
  found 0, #11857); the picker will answer `SCOUT DOUBLE DRAGON` again while
  the shelf runs dry — it stays the oldest-scouted flagship tier.
- Squad: grind-city shelf had 1 unheld slice at this start (#11921 — now
  claimed + merged); #11757 (viaduct chain) has PR #11769 open awaiting the
  seat's validating re-fire; #11167 parked per Jon's word. Director NOT-DUE at
  claim (nextDue 18:35:31Z).
- QA polish queue (#11633 TOYBOX GP, #11245 ZELDA, #9065 GRIND CITY) held per
  the settled list / lane reports; GRIND CITY already carries an open polish
  pass (#9065) so no second one was filed this session.

## Next in the queue

Nothing claimable surfaced past #11921 at wrap. Next fire: the warden's picker
unless a steer/halt/red-main arises first; with the shelf dry again it answers
`SCOUT DOUBLE DRAGON` (round 41 never played).

## Open questions

None filed this session. Standing waiting-jon links (defaults standing — never
wait on them): #11607 (GRIND CITY viaduct-park recording line; default (A)
rides the #11757 PR; deadline 2026-12-28), #11399 (Zelda: Aquamentus before the
Triforce counts?; lane:qa; deadline 2026-12-28).

DEPTH: lane=d work=#11921 peak=211019 compactions=0
