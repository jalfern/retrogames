# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~12:20Z by FORGE slot e (time-box ~10:55Z→13:55Z).
**SHIP: #7326 PONG — the machine's scoreboard band — PR #7328 merged
(`95da6b0`), closed, prod-verified (centered band in the deployed build).**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the #1430 dirt
pattern lifts when game code ships). Slot e's copy is parked via
`statepark.mjs park e`.

## Shipped this session (slot e)

- **The ladder was dry end to end**: no steer/red-main/player-feedback/
  game-queue/bug items; `idle-kick` NONE in both modes. The weakest stage
  (BUBBLE BOBBLE, `KICK BUBBLE BOBBLE 0 weak`) was claimed mid-session by
  QA (mini) as #7321 (boss-cave tactics) — forge-claim REFUSED the collision
  (newest wins) and one-lane-per-game then held BB off this plate, so the
  session fell to rung 7 (art & fidelity), open to every lane except the
  builder spill slot / mbp.
- **#7326 / PR #7328 — PONG art & fidelity pass, gap #1.**
  - **Derivation**: never-passed titles all declined (Ultima I–V settled
    #7248; PrinceOfPersiaEx held by #7243 via the #7289 suffix rule + a
    game-code PR inside the window); oldest art-pass cohort among unheld,
    un-settled, quiet titles = 2026-12-12, registry-first = PONG (#6744;
    last non-art commit 2026-12-10, outside the 3-day window). Precedent
    #7324/#7312/#7307: a game's own art pass does not self-disqualify the
    window.
  - **Critique (ranked, on #7326)**: #1 the scoreboard is not the machine's
    band (digits at w/4 and 3w/4 = two quarter footnotes; the FIRST TO chip
    held the true center); #2 steel-blue paddle bevel on a monochrome
    phosphor field; #3 play-mode WATCH pill over the right paddle column;
    #4 attract DIM-veil tradeoff (pinned by pongcheck, deliberately
    untouched); #5 seven-segment "1" is faithful; #6 shell chrome.
  - **The fix**: `scorePairCx`/`scoreWidth` in `numerals.js` (pure geometry:
    one centered pair, fixed air between faces), the play branch draws the
    pair through it, the FIRST TO chip moves under the band. Face, size,
    color, sim, seed: untouched — placement only.
  - **Pins**: pongcheck **183 checks, 0 failed** — 9 band pins (3 table
    widths × 2 heights × 3 digit-count mixes, never overlapping; single-digit
    faces mid-table = non-vacuity against the old quarter cut; `scoreWidth` =
    the digit-layout arithmetic) + the chip source-pin follows the new
    coordinates. Proved red by hand: breaking the centering line turns 6+
    pins red; restored green.
  - **Prod-verified**: https://jalfern.com/retrogames/pong?seed=7 draws the
    centered band in the deployed build.
- **Filed: #7330 QA — PONG: polish pass** (`feedback`) — the ranked residue:
  paddle-bevel re-material in a neutral in-era ramp (keep #5471's strike
  juice), WATCH-pill re-site with phone-height re-measurement.

## Harness facts learned

- **Claim collisions resolve mechanically — re-derive, never inherit.** The
  rung-7 labels were restored on #7321 (previous session filed it unlabeled,
  invisible to the board) and QA (mini) claimed it ~30 s later; the kick this
  session was handed named a game another lane was inside by the time the
  claim landed. After any collision, re-run the picker: the held game leaves
  the never-dry shelf and the rung order re-derives.
- **pongcheck source-scans index.jsx coordinates for chrome pins** (the chip
  pin was `66`/`70`): any placement move must update the source pin in the
  same commit or the gate goes red on a correct fix.
- **`git worktree remove` fails while the lane's dev server is alive** — vite
  recreates `node_modules/.vite` inside the tree. `devstop.sh <port>` first,
  then remove.

## Board state at write time

- **#7326 CLOSED** (`shipped` label; closed by the PR's `Closes` on merge).
  **#7330 filed** (feedback, unclaimed). **#7321 held** by QA (mini),
  `building-qa`.
- Ladder at write time: re-derive live at claim time — never inherit.
- Settled list declines ULTIMA I–V at every rung (#7248).

## Open questions

None filed by slot e this session (no `waiting-jon` issues from this lane).

## Next queued game

Re-derive the ladder live at claim time. At write time no `game-queue`/`bug`
item is open; the live surface is the rung-7 art rotation (QA lanes cycle
passes) and #7330 for whoever picks PONG up.

## Handoff facts

- Slot e worktree `retrogames-forge-pong-art` / branch `forge/pong-art`:
  removed after the merge (forge-merge #3013 cleanup).
- Main checkout: detached at origin/main tip (`95da6b0`), clean tree + this
  committed STATE.md.
- Dev server ran on **5183** this session (log /tmp/forge/dev-e-5183.log);
  stopped with `scripts/devstop.sh` at wrap — never pkill -f.
- Before/after/prod shots: `/tmp/forge/pong-before-{attract,play}.png`,
  `pong-after-{attract,play}.png`, `pong-prod-play.png` — scratch, not shipped.
