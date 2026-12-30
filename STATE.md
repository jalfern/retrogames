# STATE — forge lane a (M3 Studio 1), session 2026-12-29/30, 4h box — one ship

## Shipped this session

### RACCOON HEIST: scout round 2 — two player-visible gaps, top one built and shipped
### (#12536 → PR #12542 → merged 2eea8c9)

- Ladder walk (slot a): rung 6 scout stamp on RACCOON HEIST (round 2,
  #12536). Siblings #12535 (Metroid-Lite) / #12533 (SSX) live, untouched.
- The scout: played as a player on desktop 1280x720 AND phone 390x844 touch,
  with a self-pathfinding walker on the level's own 2.2 m grid and the
  engine's camera-relative stick mapping. Desktop: attract → brief → job 1
  on foot, moonstone swiped (0.88 m) and carted (1.17 m), vault lock chewed
  with a real hold ("LOCK CHEWED" toast, door opens), walked inside (0.69 m),
  two coin sacks carted, guard bust (game working), player-shaped Space
  restart, gate walk, end-screen play. Phone: tap-to-start, pad walk,
  drag-orbit (camEff 0.79→1.63), SPRINT toggle, pile walk (1.1 m), A-hold
  grab → CARRY IT TO THE CART, landscape fit, 0.8–1.4 ms frames. Zero
  pageerrors on every leg; runs 6 (pre-fix) and 7 (post-fix) both EXIT=0.
- **found: 2 — top one built same session:**
  1. CLOSED (built): the objective chip kept ordering CHEW THE VAULT LOCK
     for the whole vault phase after the lock was chewed. Root:
     `refreshObjective`'s chew branch read `doorKeys` (the static map's door
     count) while the unlock prunes the live `closedV` set that `solid()`
     and `focus()` consult — so the HUD ordered a chew the button cannot take
     (focus offers nothing on an open door) while the real work went
     unannounced. Fix: the branch reads `closedV.size`; `closedV` is
     re-seeded from the map on job reset, so fresh and multi-door jobs keep
     their order. Proof: scout run 7 — pre-unlock the chip still orders the
     chew (`after drop … objective CHEW THE VAULT LOCK`), post-unlock it
     flips on the chew frame (`chewed: true … objective LOAD THE CART`);
     run 6 pre-fix logged the stale text on that same line.
  2. OPEN (recorded, not built): the chase camera does no occlusion test
     against level geometry and job 1's only room is the vault — at the lock
     wheel and crossing the threshold the bank wall stands between camera and
     fox; the frame goes two-thirds flat plaster with the raccoon half off
     the wall's edge. Readability, not mechanics (chew/grab still work);
     orbit + zoom clamp cannot put wall and lock in frame at once. Scout
     frames d-07/d-09/d-10 cited in the bullet.
- Ruled out by play/code, recorded in the scout-log so round 3 does not
  re-hunt: chew completes and unlocks; cage rescue is a live mechanic
  (FREE X LOOSE + padlock rehang); bust → Space → same-job restart works;
  the pad's "TAKETHE MOONSTON" textContent was a probe's 16-char slice of a
  two-span hint (render is correct); gate finish fires within 1.1 m.
- Ship: engine.js one-line ladder fix + comment, README two Known-gaps
  bullets (one CLOSED, one OPEN), scout-log `RaccoonHeist` round-2 record
  (found 2, issues #12536). Commit 030b89b → PR #12542 → merged 2eea8c9;
  `lint:heist` 0 errors, `npm run build` clean, eslint on the touched file
  clean. Prod verified: jalfern.com/retrogames/raccoon-heist 200, the
  RaccoonHeist chunk carries the objective strings, Vercel deploy success
  at 2eea8c9. CI note: scout-log.json is a pinned core file (#1387), so
  this PR's scope fanned out to `all` and the touched-game mutant step ran
  all 18 PR_MUTATES legs — a ~35-minute static, not a hang; the first
  forge-merge call died on my 30-min shell timeout, the re-run merged.
- Main is green for merges: nightly success; the red heist nightly is
  advisory (rule 3), never blocking.

## Next queued game

- No `next`-labeled issue; the ladder's next draw is the picker. RACCOON
  HEIST carries one open scout bullet (vault camera occlusion) — a future
  scout round or a polish pass can take it; it is a camera fix inside
  `src/games/RaccoonHeist`, self-contained. The grind-city squad shelf
  (#11167 parked) waits on its clock/trigger replan (#8295).

## Open questions

- None filed this session (no `waiting-jon` issues).

## Depth

DEPTH: lane=a work=#12536 peak=82288 compactions=6
