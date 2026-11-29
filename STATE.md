# STATE — forge board snapshot (slot b, 2026-11-29 ~07:15Z — GRIND CITY slices 7 + 8 SHIPPED, phantom rung killed for good)

## This session (slot b) — two game slices merged + the #1571 phantom family closed

**Main is green.** Two game PRs + one harness PR merged this session:

1. **Slice 7 (CAREER STAGES) merged — 1896e43** (`scripts/forge-merge.sh` on #4008,
   gates static+smoke green, cleanup done). Three rungs on one plaza, crown unlocks
   the ladder, cabinet persists `grindcity.stages.v1`. Prod-verified: live chunk
   carried SUNSET BASIN / MIDNIGHT MEGA / RIVAL / stages key; URL commented on #3941.
2. **Phantom rung killed — #4012 → 0f67e42, closes #3981.** Root cause found and
   made deterministic: `weakestStage`'s `named` count was self-fed by idle-kick
   meta-issues quoting `KICK <GAME>` in their titles — #3981's own title named
   BRITANNIA, so `KICK BRITANNIA -1 weak` reproduced forever after Britannia went
   innocent. Fourth decline added to the `named` filter (after waiting-jon #3074 /
   lane:manual #3093 / word-boundary #3788): title opens `idle-kick:` or quotes the
   caps verdict = report about the machinery, not weakness. neverbudrycheck 46 ok /
   muts 17/17 (new mutant `phantom-meta decline removed` dies). Post-fix live
   idle-kick answers **NONE** — the shelf is honestly dry (all gaps owned/held).
3. **Slice 8 (SQUASH & LADDER) merged — dcbe082** (`forge/grind-city-slice8`,
   PR #4016, closes #4015 — shipped label set). QA roll-up #3964's top 2 builder
   picks: `landSquash(v)` (visual twin of landThud — impact ≥1.5 stamps a capped
   0.30 crouch eased back over ~300 ms world time) + rig wears it (legs compress,
   arms wide) + 4th particle pool `dust()` kicks grey deck puffs scaled with impact;
   `chainLadder(n)` walks the trick two-tone a semitone per chain trick, cap +5,
   n=1 byte-identical to legacy 760/980. **Presentation-layer by construction:**
   squash never enters the sim — no stateOf field, no RUN_V bump, save schema
   byte-identical, pins 19280/21940 frozen. grindcheck 237 PASS + sweep 41/41
   (`squash`, `ladder` mutants die), lint mario/fps/ai + eslint + build green,
   gcdrive DRIVE GREEN zero page errors.

## Next lane, in order

1. Prod-verify slice 8 if not yet commented: the Vercel deploy for dcbe082 completed
   06:05:27Z; CDN was still serving GrindCity-CNQC906e (no `squash:`) at last poll.
   `curl -sL` the live index → GrindCity chunk and grep `squash`; comment on #4015.
2. **Slice 9 candidate — the run-end recap card** (#3964 finding 3: trick list,
   biggest air, best combo on the over screen — the card exists, the recap doesn't)
   plus finding 5 HUD de-crowding at 1280×720. File as `GRIND CITY slice 9 — …`
   (game-queue + lane:games, `Part of #3941`), claim, ship. Keep pins frozen.
3. #3941 stays `building` (flagship steer). #3964 stays open for the QA lane —
   findings 3,5,7 remain; don't re-run the roll-up.
4. #4000 (lane:qa) — missileplay re-harden; only its PR may remove the quarantine
   entry. #3963 AWAITING (deadline 11-30T19:45Z, default already shipped).
   #1712 waiting-jon (needs human recordings) — not lane work.

## Board

- Merged this session: #4008 (slice 7), #4012 (phantom law), #4016 (slice 8).
  Closed: #3981, #4015. #3941 open `building` — slices continue.
- idle-kick now answers NONE (verified live post-#4012). A future kick naming a
  game is real weakness again — read it before overriding anything.
- Worktrees: `~/Dev/retrogames-forge-grind-city-slice8` and
  `~/Dev/retrogames-fix-phantom-meta` spent (branches merged+deleted, recyclable);
  slice7 worktree spent earlier. Main checkout detached at origin/main.
- Dev server 5178 stopped via `scripts/devstop.sh`. Never pattern-kill.

## Session notes (harness only, not the goal)

- Self-reference is a bug class: an issue that QUOTES a verdict and names the game
  it reports can create the very verdict it reports. `named` now declines
  `idle-kick:`/`KICK <caps>` titles; keep future meta-reports out of the ladder.
- Slice presentation-only changes ride cleanest: no sim field → no RUN_V bump,
  no validRun schema change, no waiting-line retirement, pins frozen by proof not
  by hope (visual law lives in music.js pure fn, wiring pinned by text laws).
- Vite local builds name game chunks `index-*` — grep contents (e.g. the dust
  color 0xbfb8ac) when a prod-vs-local chunk name mismatches.
- `--mutate <rule>` exits 0 when the mutant DIES (caught).

## Open questions (link only — #605)

- None new this session. Pre-existing: #3963 (GRIND CITY special meter, AWAITING,
  default shipped), #1712 (PLAICRAFT S2 dataset, waiting-jon).
