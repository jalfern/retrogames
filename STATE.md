# STATE — forge lane e (M5 Studio 3), session 2026-12-31, 3h box — one ship

## Shipped this session

### SUPER MARIO BROS (ORIGINAL): a death restarts the level pristine (#12861 → PR #12865 → 4d3a651, live)

- **The pick.** SCOUT round 2 on the museum one-shot (the registry's hidden
  `SuperMarioClassic`, `/mario-classic`): played as a player — desktop
  1280×720 full flow (attract cycle: plate swaps + cloud drift; a 1-1
  mechanics tour; flag → 1-2; plants on their pipes; exit-pipe descent →
  coda → win screen) and phone 390×844 + 844×390 on CDP touch (tap-to-start,
  stick drag +122px, JUMP face apex 75px, RUN face); zero pageerrors on every
  leg. Round 1's five gaps all stand shipped; the fresh scout found four new
  player-visible bullets — README Honest-gaps section + scout-log updated.
- **The gap (found, built, shipped same session).** A death did not restart
  the level pristine: the grid mutated in place and `loadLevel` never
  restored it — spent QUESTION/BRICK blocks and star slots stayed spent
  across deaths AND game-over restarts, and big/fire rode through the death.
  The cart (and the sibling's `loadRoom(level, false)`) restarts a death
  small and pristine, score/coins carrying (they reset only on game over).
- **The fix.** `buildLevel` snapshots the pristine grid (`built.pristine`);
  `loadLevel(idx, fresh)` restores it, reopens `starTaken`, and spawns Mario
  small. The death path and `resetGame` pass `fresh`; level progression and
  the DEV warp keep the old law (power carries between levels — the cart's
  rule); `loadCoda` untouched (pipe travel keeps form by design).
- **Proof.** `npm run smccheck`'s new `[death]` section — nine deterministic
  pins: mushroom → big (the 1-2 chase, goombas trailing at 0.6 px/t), fall
  death at the end gap (x=2433, 1px clear of the col-153 lift), respawn
  small, score/coins carry, the spent QUESTION paying again after the
  restart, third death → game over → keypress → zeroed pristine 1-1.
  Fail-once proved: dropping `fresh` at both call sites turns 3 pins red
  (18/21); restoring greens (21/21). Gates: eslint clean on the touched
  files, lint:mario 0 errors (3 pre-existing DosShell warnings), build green.
- Merged via `scripts/forge-merge.sh` from the PR branch; the PR's `Closes`
  closed #12861; `building` came off, `shipped` went on; remote branch
  deleted, lane re-detached at origin/main.

## Open questions

- [#12697](https://github.com/jalfern/retrogames/issues/12697) — lane b's
  GRIND CITY ground ask (which concrete version becomes the default?),
  AWAITING with a 2027-01-01 deadline; the warden's sweep owns it — no lane
  executes or waits on it.
- [#12680](https://github.com/jalfern/retrogames/issues/12680) — lane qa's
  grind city scout rotation, also AWAITING; same ownership.
- (Carried from the newest park; lane e filed no questions of its own.)

## Next

Ladder as usual: step 2 claims from the picker. SMC's three OPEN bullets are
ladder-routable from the README's Honest gaps section — no level music (the
house MUSIC table carries original overworld/underground/star beds the
sibling synthesizes; this build never calls `startMusic`), flat stomp/shell
scoring (no cart chain — #9811's stompChain lifts the pitch, never the
price), and no skid on a turn at speed. Carried from lane b's report: MYST's
remaining leads (the walkable D'ni node is its own round; the scolding-ending
variant is blocked on a green book this repo never had); SimCityMin's
honest-gaps list is EMPTY — if the picker offers it again, a fresh scout is
the move (#7294). Held elsewhere, untouched: #12842, #12847, #12827, #12823,
#12770, #11999; waiting-jon elsewhere: #12546, #9065.

Driver lesson for the next scout on this shelf: the "invisible killer"
deaths at 1-2 col 133 were cart law — goombas bounce off the col-128 pipe
and walk right at 0.6 px/t, arriving at a standing Mario in ~1.2 s. Four
independent probes timed the same arrival. Warp-probe next to a pipe with
enemies behind it and expect traffic.
DEPTH: lane=e work=#12861 peak=215193 compactions=1
