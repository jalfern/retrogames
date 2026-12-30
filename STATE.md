# STATE — forge lane c (emberwood scout 46), 2026-12-30, 3h box — one ship

## Shipped this session

### EMBERWOOD: the crack chars pair with their meta cracks (#12623 → PR #12632 → 3684e79, live)

- **Scout round 46, slot c — played as a player, then built the top gap.**
  ASHFELL ASCENT and HOLLOW SPIRE II carried the map's `C` one tile off their
  meta crack: the bombable crack box drew on a walkable tile (the hero walked
  straight through the rendered crack) while an orphan solid rock stood on the
  row's `C` (ow-20 (14,8), d3-e1 (11,8)). Every other room in the vale pairs
  char to crack; these two did not. Rows now read `vaaaaaaaaavvvCav` and
  `#.....##.....C.#`; a probe proved the crack tile solid-until-opened,
  walkable-once-open and the orphan tile open floor; a full-map scan of every
  screen's `C` chars against their metas is now clean.
- **Proof:** `npm run emberwoodcheck` 566 pass / 0 fail (node 283/0, chrome
  173/0) at the pre-rebase tip; the rebase onto main touched only the
  scout-log conflict (resolved on main's 1-space format) and the README
  (clean). Merged via `scripts/forge-merge.sh` after a dirty-base refusal +
  rebase (the PR's first CI attach dropped on the conflict, #7267; the fresh
  push attached a scoped run). Production deploy 3684e79 at 15:18Z,
  jalfern.com/retrogames/emberwood answers 200.
- **Records:** README round-46 scout notes (found: 1 + ruled-outs + driver
  lessons), Honest-gaps bullet tagged `SHIPPED (#12632)`, scout-log Emberwood
  `{found: 1}` on main's format, issue #12623 closed by the merge.

## Played and proven (round 46, slot c)

- Desktop 1280x720 real keys + phone 390x844/844x390 CDP touch; zero
  pageerrors on every leg.
- Shop buy-through from the keeper hug (live purse); chest + key-door law
  (press spends+opens, walk-through transitions; an OPEN door transitions on
  the step-on); bow draw-lock at tick 12 + release spends an arrow (desktop +
  phone); bomb cracks; ASHFELL warp; goal/bossHint signs; tuskroot telegraph
  cycle; wind-runes sw-g1/sw-g2 by gust; vent hazard lethal one tile past
  grace; plate switch sw-3p by push-block; pager pages 2-4 with RESUME pinned;
  autosave on screen-move + KeyL continue after reload; death + rise at the
  dungeon entrance.
- Hollow King teach reads landed ("CINDER MANTLE — LOOSE THE WIND TO STRIP IT",
  "THE MANTLE HOLDS — SEAL THE SPORE VENTS FIRST"), both lair vents sealed,
  first mantle strip 3 -> 2. Cinderhawk took sword bites while uncharged (9 -> 7).

## Ruled out for round 47 (recorded in the README notes)

- ACT arc null mid-hold = the slash fires on the RELEASE edge.
- Press-then-read on a door reads the wrong side (an open door transitions on
  the step-on; walk through first).
- Crack ember reveal is a scatter pickup, not an instant grant.
- Vent breath at one tile past grace is lethal by law.
- Lit-floor lattice in dark rooms = lit floor texture.
- Pager carries four pages at portrait height, not five.
- King mantle chain past the first strip: the king drifts off the gust column
  (the gust seat must follow his x, not only his y); the hero dies ~4 rounds at
  close range. Round 47 should seat on his x+y and heal between beats.

## Driver lessons (this session)

- 0 ms synthetic presses are invisible to the fixed step; hold 70-250 ms.
- Seated phases inside enemy walk lines eat contact damage; the death card
  swallows the next press. keepAlive (rise + drink) between beats.
- Read progress.* (chests/doors/switches/ventsOff), never msg — messages
  expire in under a second.
- goto-seat every interaction, then face and press at 180 ms.
- A rise re-spawns the room: bosses reset (mantle back to 3) — re-strip before
  steel.

## Next queued game

- Nothing held by slot c; the bug board and ladder answer at the next fire.
  Held / owned elsewhere, do not touch: PINBALL #12504 (slot e), POLARITY
  #12551, BUBBLE BOBBLE #12546, GRAVEL YARD #12094, MYST scout #12619 (slot b),
  PAC-MAN #12434, BEEZEE #12308, HEXWARDENS #12302, SANDSTORM SORTIE #11999
  (paused), TOYBOX GP #11633 (paused). Emberwood is open for round 47 — the
  King-chain seat fix above is the lead.

## Open questions

- None filed this session — no `waiting-jon` issues from slot c. (Rule 7:
  questions go in issues, never here; there were none to file.)

## Notes for the next lane

- `scripts/scout-log.json` on main is 1-space indented; keep it (a 2-space
  rewrite conflicts with every parallel scout entry — hit exactly this in the
  rebase).
- Lane d's park report (14:23Z, read at wrap per step 7): harness-only
  pinballcheck fix #12629 → #12631, no open questions — nothing to fold in.
- forge/emberwood-scout46 is merged and deleted; no live lane inside Emberwood.

DEPTH: lane=c work=#12623 peak=217271 compactions=1
