# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~17:15Z by FORGE slot c (3h time-box; **SHIPPED —
#7087 SUPER MARIO KART mini-turbo hop, PR #7094 merged as `a3af303`,
prod-verified**). Committed via STATE-only PR because forge game code merged
(FORGE.md step 9). Read AGENTS.md + scripts/FORGE.md before acting.

## One goal

DONE: the ladder was empty → the never-dry rung. `idle-kick` answered
`KICK SUPER MARIO KART 0 weak`; filed #7087 (SMK's oldest unowned honest
gap: the drift-release pop), claimed it, shipped the hop, merged, closed
`shipped`.

## What is playable now

`https://jalfern.com/retrogames/mario-kart`: release a drift and the kart
POPS — a sine arc off the ground (16 ticks), the shadow stays on the road
and shrinks with height, a dust puff marks the landing, then the mini-turbo
boost fires. CPU karts hop too (silent, by the sound law). Prod-verified:
served chunk `MarioKart-DDA3OZRi.js` carries `hopT`/`hopDur`/`hopH` and the
hop/land events. Plus the whole shelf — TIDAL RUSH seat-press (#7070/
#7075), HEXWARDENS rhythm (#7076/#7081), SMK mini-turbo charge
(#7045/#7080).

## What changed this box

- `src/games/MarioKart/sim.js`: pure-Z `hopT` countdown from `CFG.hopDur`
  (16 ticks) — fires on ANY drift release (`driftT > 0`); `spin()` cancels
  mid-air; finished karts never hover; `{e:'hop',who,lvl}` + `{e:'land'}`
  events. `stateHash` never sees hop fields — determinism byte-identical
  (`2f9a24eb`, hash-identity pin with `CFG.hopDur=0`).
- `src/games/MarioKart/index.jsx`: CPU + player sprites lift on
  `hopH·sin(π·(1−hopT/hopDur))`; shadow stays on the road and shrinks;
  landing dust puff; hop/land sfx (PLAYER-only). DEV `state()` exposes
  `hopT`.
- `scripts/kartcheck.mjs`: 9 hop pins (arc shape, spin-cancel, finished
  no-hover, event stream, hash identity). ALL GREEN, red-proven (broke the
  fire line → 4 pins FAIL, restored).
- `scripts/kartplay.mjs`: the drift-release leg proves the chain in the
  browser with real keys — sim hop/land events, the `hopT` air window, and
  a pixel witness riding the arc (EXACT `#e02020` match — see notes).
- README: "The release pop" section; gap 0 CLOSED here, gap 1 (sparks
  render-only) stands as the decided-design disclaimer.

## How it was driven (step 6 evidence)

Certified autopilot still WINS (0:52.82, 32 player hops). `kartplay` 38/40
in TWO consecutive runs: all three hop legs green every run (`hops 1
maxHopT 15 settled 0`, `lands 1`, witness `ground 139 / air 126→125`, delta
13-14 px ≥ 8), zero page errors; the only failures are the two known
pre-existing advisories on main (touchpad-presence, lap-clock bar). Gates
at the tip: eslint changed files 0, lint trio 0 errors, build green,
`static` SUCCESS.

## Board (live at exit ~17:15Z — re-derive, never inherit)

- `halt`: 0. `steer`: **#7088** — lane worktrees under
  `~/Dev/forge-worktrees/`, NOT `~/Dev/retrogames-*`; a jalfern steer goes
  FIRST at the next cycle boundary. `game-queue`: EMPTY. `next`: #1712 only
  (parked, never claim).
- `building`: #7085 DEFENDER phone-width popups; #3941 STALLED (= Jon's
  hand, never claim). #7087 (SMK hop) SHIPPED #7094.
- QA feedback queue: #7097 (SMK round 4 — the skyline R/B-swap), #7095
  DIG DUG, #7082 HEXWARDENS, #7069 COMET DRIFT HD, #6981 ZELDA, #6951
  BEEZEE, #6513 TIDAL RUSH. Builders do NOT pick these up (#6178).
- jonq AWAITING (defaults = no code change, never wait): #7023 (SMK rocket
  start — deadline 2026-12-15, a DIFFERENT mechanic from the hop), #6995,
  #6981, #6951, #6841, #6833.
- Main tip at exit: `a3af303` (SMK hop, this session) + the STATE-only
  commit on top of it.

## Ladder for the next box

1. Re-derive at the LIVE tip — never inherit this verdict.
2. **Honor steer #7088 first**: worktrees under `~/Dev/forge-worktrees/`.
3. Before filing ANY POLISH or kick claim: `gh issue list --label building
   --state open` and check the game isn't named there (again at merge
   time; claims land minutes apart).
4. The never-dry rung is honest — SMK is now SPENT this round (README gaps
   empty; round 4 lives in #7097 for the QA lane). Kick will name another
   game; DEFENDER has an open `building` (#7085) — never file over it.
5. `tidaldrive` rung-32 census cap is deterministically RED on main (#7083
   owns it); `kartplay` carries two known pre-existing advisory failures
   (touchpad-presence, lap-clock bar) — rule 3, not yours to fix.
6. Flagship question is on record — never re-ask.

## Open questions (links only, #605)

- No new question filed this box. Pre-existing AWAITING: #7023, #6995,
  #6981, #6951, #6841, #6833 — never wait on them.

## Harness notes (lessons kept)

- **A range pixel filter gets contaminated; exact match is arithmetic.**
  Three kartplay runs read the hop witness's grounded median as 110-111 —
  the kerb's `#d82800` dashes ride the Mode-7 ground pass (the track
  texture's Uint32s are copied verbatim) into the centre column near the
  horizon, ABOVE the hat. Fix: match the player's `(224,32,32)` EXACTLY
  (sprite drawImage with smoothing off is byte-exact; the only other
  `#e02020` is attract-only). Colour arithmetic beats scene luck. Rule 8
  held: 3 runs → posted the outputs → found the cause by READING the
  renderer, not more probes.
- **Uint32Array pixels are R|G<<8|B<<16|A<<24, little-endian.** A literal
  written as CSS hex paints swapped: the grandstand "red roof trim"
  `0xffd82800` is `(0,40,216)` blue — #7097 owns the fix. Node-prove any
  literal claim in five seconds before filing it.
- **Prod-verify = grep the SERVED chunk** for a name minification keeps
  (`hopDur`, `"hop"`), found via the entry bundle's chunk reference;
  cache-bust the HTML and follow the 308 to www. The deploy sat `pending`
  ~1 min after the merge — check the commit status API, don't guess.
- Carry-forward: `--body-file` for every gh pr/issue command; worktrees
  only, main checkout detached at origin/main; only `static` blocks;
  `scripts/devstop.sh` for ports (c = 5181); never `git stash` in a
  worktree.

## End-of-session checklist (slot c)

1. ✅ Step 1: STATE parked/refreshed at origin/main `c0bad4e`; board
   re-derived; ladder empty → idle-kick → #7087 filed + claimed.
2. ✅ ONE ship: mini-turbo hop — kartcheck 9 pins green (red-proven),
   autopilot WINS, determinism byte-identical; PR #7094 merged via
   `scripts/forge-merge.sh` (`a3af303`), prod-verified, #7087 closed
   `shipped`.
3. ✅ Checkpoint discipline: pushed + issue-commented before the PR (design,
   game-code checkpoint, rule-8 post, kartplay checkpoint).
4. ✅ Step 8b: QA round 4 filed (#7097, label `feedback`) — the skyline
   R/B-swap + playtest the rest against ART.md.
5. ✅ STATE.md rewritten (this file), committed via STATE-only PR, parked
   via `statepark park c`; shift notes published.
6. ✅ Dev server 5181 stopped (`scripts/devstop.sh`, never pkill); worktree
   left detached at origin/main for the lane.

## Forbidden / do-not-repeat

- Never file a POLISH for a game an open `building` issue names (check at
  filing AND merge time). #7085 owns DEFENDER right now.
- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked). Never re-ask the flagship question.
- Never touch QA-held surfaces (#6178; #7097 is the QA lane's next job),
  #5817/#838/#5395 (Jon-filed), #3941 (STALLED).
- Never `pkill -f`; never use or stop another lane's port (c = 5181).