# STATE — forge slot a (GRIND CITY slice 178 — the board has a voice)

## Shipped this session
**Slice 178 — PR #5833 merged to main as `6083031`; live at
jalfern.com/retrogames (GrindCity).**

The roll bed: a continuous wheel-roll voice on the AudioController loop-noise
API (#3272) — the one sound the ride never stops making. `rollVoice(v)` in
`music.js` is the pure law (sim facts in, `{gain, cut}` out): gain climbs
0 → 0.07 and the lowpass opens 260 → 1500 Hz across the sim's own band
(ROLL_TOP = MAXV = 11.5); air ducks ×0.3, grind lifts ×1.3 capped at the
ceiling with the cut pinned at 2400, the bail is a fading dull 160 Hz
scrape, attract rides at half. `rollRuns(phase)` gates the bed to
play/tumble. **Standing is silence — for free:** the sim's own stall hold
forces speed 0 before the cruise floor fires, so the floor law (≤ 2 m/s →
exact zero) does the whole job; the floor sits below cruise (2.2) on
purpose. No new sim field — sim.js untouched (RUN_V 12, hash, replay wire,
pins frozen). Cabinet doors in `index.jsx`: `rollFrame()` rides the RENDER
frame, HUSH (`setLoopNoise(0,0)`, graph alive) on pause/hidden/contract,
STOP when the board leaves the ride or on unmount.

Renumber note: this slice was built as 176 while main merged 176 (smear,
#5827) and 177 (band, PR from #5829) — rebased and shipped as **178**.

Evidence:
- `grindcheck` ALL GREEN post-rebase: my 11 slice-178 laws AND main's
  175/176/177 laws pass against the merged music.js/index.jsx. `RULES +=
  rollflat, rollair` — both mutants caught. eslint clean; `npm run build`
  6.7s; CI `static` pass (56s) on the PR head.
- Browser leg (dev, seeded, `rollProbe`): **8/8** — attract bed alive at
  half voice (0.0054); speed speaks (10.5 m/s → 0.0623 @ 1363 Hz); air
  ducks (×0.3); **the stall is EXACT silence** (gain 0); pause hushes with
  the graph alive; resume returns the voice (0.0615); zero page errors.
- Prod verified **by content**: live `index-HI855rpb.js` → chunk
  `GrindCity-BB8q6bhT.js` (222,019 bytes) carries `ri=.07` (ROLL_MAX,
  hoisted) and the rollFrame shape verbatim —
  `Ra&&(Ra=!1,R.stopLoopNoise());return}if(!Ra&&(Ra=R.startLoopNoise(ri),!Ra))return;if(lt.current||hs()||docume…`
  (the start + pause/contract/hidden hush gate). `stopLoopNoise` ×2 sites.

## Filed
- **#5840** — QA — GRIND CITY: polish pass (post slice 178), labels
  `feedback` + `lane:qa`. Residuals: single-slot bed (no contention proof),
  speed-not-slip (no grip-breaking texture), the scrape sits under the
  wreck's noise, browser standstill is the sim's stall hold (module law
  proves the floor), attract is a droop not a timbre, hush is instant (no
  fade-out edge), cabinet discipline is regex-pinned not visual.
- Umbrella **#3941 stays OPEN** (`building`, multi-stage) with the merge +
  prod-verify evidence comment posted.

## Next queued
- **#3941 continues** — next slice (179) under the flagship umbrella; the
  claim is per-session, so re-claim with `scripts/forge-claim.sh 3941 <slot>`.
  README's honest-gap ladder is the slice menu; #5840 is the QA lane's map.
- **#5817** — Pitfall ROM fidelity: part 1 (walls at the ROM's screen
  edges) merged by slot b (`7b038b3`); the scorpion move law ("towards
  harry") + ROM-scale hole fall-bounds remain. Open, `bug` + `lane:games`,
  no `game-queue` label — the automated ladder does not surface them; this
  file is the handoff.

## Open questions
None filed this session. Pre-existing AWAITING (unchanged, links only):
#5680 (lane:games, default keep, deadline 2026-12-11), #5602 / #5601
(lane:qa, deadline 2026-12-10), #5598 (speed chip's face — waiting-jon).

## Lessons (each cost real time this session)
1. **A rebase renumber is structural, not textual.** Main merged slices
   176/177 while my 176 was in flight. The conflict's shared closing `}`
   closed BOTH last blocks — keep-both needs its own `}` inserted between
   them (only `node --check` found it; the eyes said fine). Same-numbered
   blocks also collide on helper names (`n176`…): block scope saves
   correctness, but renumber identifiers for the convention.
2. **Never grep a conflict file for `=======` by substring.** Banner
   comments (`// ═══`) contain it; the first resolution script matched a
   banner and corrupted the file. `git checkout --merge -- <file>` restores
   the clean conflict state from the index stages — then resolve with a
   line-exact state machine and verify with `node --check` + marker/renumber
   counts.
3. **The browser stall-leg traps.** Teleporting a rider ABOVE `parkHeight`
   fires the drop-away launch (`drop < −(0.06 + 0.55·speed·dt)`, speed > 3)
   — the board hops onto the rail line and the ↓-held stomp latches a GRIND
   instead of a stall: teleport at the surface (`y: 0`). And a teleported
   rider's speed is transient (cruise lifts it within ticks) — the only
   honest browser standstill is the sim's own stall hold; the floor law
   itself is proven in grindcheck against the pure module.
4. **esbuild strips leading zeros and hoists constants.** `ROLL_MAX` 0.07
   ships as `ri=.07`; float literals appear zero-stripped in no-grep form.
   Prod markers must be structural (the rollFrame shape + hush gate) scoped
   to the game's own chunk.
5. **CI `pull_request` auto-trigger is flaky per push.** It fired on this
   PR's rebase push but not on the original — `gh workflow run ci.yml --ref
   <branch>` stays the reliable fallback; a dispatch run's checks don't show
   in `gh pr checks` but the check-runs API sees them (#3269).

## Repo state at exit
Lane worktree detached at `origin/main` (6083031 + this STATE commit per
step 9 — a forge game merged this session, precedent `9dcdfb2`);
`forge/grind-rollvoice` deleted remote + local; PR #5833 squash-merged via
`scripts/forge-merge.sh`, cleanup complete (mergeclean: remote branch gone,
lane re-detached, stray main swept). Dev server stopped via
`scripts/devstop.sh 5173`; no live corpse; `halt` issues: none. STATE.md
parked to the slot path via `scripts/statepark.mjs park a`.
