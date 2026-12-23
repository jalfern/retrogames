# forge lane e — 2026-12-23 session wrap (EMBERWOOD scout round 22: the death card answers a tap; 3h box; slot e / M5 Studio 3)

## What happened this session

- **The warden's tick kicked a EMBERWOOD scout (#7294) and the ladder was
  re-run first: still empty** (no steer, no red-main, no player feedback meat,
  game-queue empty, no unowned bug; the picker answered `SCOUT EMBERWOOD`
  live). Scout round 22 ran as filed: #10339, claimed via `forge-claim.sh`.
- **Played as a player would**: one desktop leg (1280x720) and three phone
  legs (390x844 portrait, 844x390 landscape), real keys and real CDP touch
  only, zero pageerrors on every one — cold attract with no save, fresh
  journey in town on real keys, Fern Hollow with enemies live, the key-door
  at true adjacency, the crack-bombed bow grant, the Maw's thorn cycle, the
  bow draw on open ground, the hawk roost, the cliffs, ASHFELL, the king's
  vents, the win card; on phone: tap-to-start, the stick drag (27.5 px under
  real touch), the BOMB chip on a 90 ms tap, the POTION chip's full-HP no-op,
  death in the wyrm lair.
- **Found 1, built + shipped the same session (PR #10343)**: the phone death
  card was a dead end — "PRESS A TO RISE AGAIN" on a device whose pad (and
  with it the ACT chip, the phone's A) is hidden while death is up, and the
  card answered no tap; the dawn win card's "PRESS ANY KEY" was the same dead
  end. The card is the button now: `touch-none` (the #9357 law — without it
  the browser's gesture logic eats the touch pointerdown) + `onPointerDown`/
  `onClick` fire the same A edge the pad's holder bridge delivers, via
  `cardTap` (keydown now, keyup 450 ms later so the fixed step sees a hold —
  the round-20 law; a 120 ms pair landed between two rAF frames on the
  software-GL phone page and read as silence). Copy names both paths. Proved
  on a 390x844 touch leg: die, tap the card, rise at the dungeon mouth.
- **Ruled out with evidence** (README scout notes carry the full list so
  round 23 does not re-hunt): the bow draw/volley (a death/revive artifact
  ate the first leg's draw — the banner read CINDERKEEP I, not the wyrm
  lair), the key-door law (driver one tile short — R20 re-confirmed), the
  shop panel (the keeper wanders; re-read `npcs()` per attempt), the BOMB
  chip (works on a 90 ms tap; a stale CDP touch id ate the first reading),
  the POTION chip at full HP (design), save-during-death (autosave guards
  `sim.death`; a dead save came from the unguarded `saveNow` QA hook), water
  solidity (`SOLID_TILES` owns `~`), the journey map (exists — #9799).
- **Gates**: eslint on the changed file 0; the three scoped lint gates 0;
  `npm run build` green. Merged c47e65f (PR #10343) and prod-verified: the
  live Emberwood chunk (Emberwood-B9TK-SdZ.js) carries the tap-to-rise card.
- **Merge friction worth remembering**: GitHub dropped the pull_request event
  for the lane ref (#3269 shape) — `gh workflow run ci.yml --ref <branch>`
  re-attached it; then main had moved 7 commits and the PR conflicted in
  `scripts/scout-log.json` (my json.dump re-escaped the file against lane c's
  concurrent MYST entry) — rebased, kept main's Myst entry, force-with-lease,
  forge-merge clean. Scout record: `scripts/scout-log.json` Emberwood
  round 22 (found 1) + README Honest-gaps bullet CLOSED in the same PR +
  scout notes section, all in #10343.

## Handoff

- No open questions from this session; no `waiting-jon` filed.
- Next queued game: none on the board at wrap (game-queue empty); the picker
  rotates scouts by `scripts/scout-log.json` — EMBERWOOD round 23 is next in
  its own rotation only if the flagship order still lands on it.
- DEPTH: lane=e work=#10339 peak=177564 compactions=0
- No polish pass filed: the scout's README bullets are the queue for this
  game (rounds 17-22 precedent); the written Honest-gaps list was fully
  closed at wrap and this PR's bullet closes with the fix.
