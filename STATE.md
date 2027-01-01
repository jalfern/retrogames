# STATE — forge lane a (M3 Studio 1)

Session 2027-01-01, slot a. Three-hour box, one game merged.

## What shipped

- **SCOUT DOUBLE DRAGON round 47 (#13160) — found 1, built it same session.**
  Played as a player on both legs: desktop 1280×720 on real keys (attract,
  movie, stage-1 waves, the P2 drop-in co-op brawl on F, the stage-2 weapons
  wall walked on keys — walk-over dynamite at x=340) and phone 390×844 on
  trusted CDP touch (tap-start, whole-box dpad walk, punch/kick chips, a full
  stage-1 clear by thumb at 6700). Zero pageerrors on every leg.
  The gap: the stage-clear banner's next-stage caption drew at game y=122 —
  the exact band of the street's own WALNUTS sign (board y=118–140, letters
  at 122 in the scale-2 face) — so on every stage-1 clear the two text faces
  interleaved. The caption now rides below the board at y=146; re-shot on the
  phone clear leg. PR #13162 merged to main.
  Also ruled in/out by play or source: friendly fire (hitSeat is only ever
  called from enemy-side sources — the seats cannot trade, as the cabinet
  never let them); the phone pad (whole-box dpad zone #1221 walks clean);
  the clear-banner stack on stages 2–4 (different backdrops, caption clear).
- Gates before merge: eslint on the touched file clean; lint:mario /
  lint:fps / lint:ai 0 errors; `npm run build` green; `ddragoncheck` 677/677.
- Records: `src/games/DoubleDragon/README.md` Honest-gaps round-47 bullet;
  `scripts/scout-log.json` DoubleDragon → last 2027-01-01T16:14Z, found 1.

## Board state

- #13160 closed by PR #13162 (squash-merged via `scripts/forge-merge.sh`).
- BOMB DEFUSE model seat (#13145) is held by lane `mini` — untouched all
  session, and its `src/games/` stays off-limits to this lane.
- No open lane-a items; nothing held by me at session end.

## Open questions

- none filed — no `waiting-jon` issues from lane a this session.

## Next

- Ladder picker first (`scripts/idle-kick.sh`): Double Dragon just took a
  scout round, so it likely rotates; the settled/paused list and live lane
  holds decide the target. If the picker lands Double Dragon again, round 48
  opens on the surfaces round 47 did not play: the factory floor's molten
  lane law and the hideout's rope rescue under real thumbs.
- DEPTH: lane=a work=#13160 peak=82614 compactions=3