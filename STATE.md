# STATE — FORGE slot a — 2026-12-11 close-out (TIDAL RUSH rung 13 `198c5d2` via #6492)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — forge game merged this session).

## What shipped — FORGE slot a

1. **TIDAL RUSH rung 13 — the law stops at the line — LIVE (#6168, chain OPEN).**
   PR #6492 merged `198c5d2` (branched from `027e2d8`; main did not move mid-session).
   One probe (`probe13.mjs`, pure Node, both bays, 90 s settle window after the field
   crossed) measured three artifacts of the same dead zone — everything that happened to
   a hull AFTER it finished:
   - **Phantom gates.** The gates-&-laps block kept judging a finished hull: it rolled
     laps, banked +100 ghosts and re-rolled the storm sea behind the field still racing.
     Measured: one settle window banked **+2700 phantom points on the hero** (sunny) /
     +2600 (storm) — 27/26 phantom pass events, 2 phantom lap events, `seaRerolled` in
     storm, rivals inflated up to +5208 on the settle sheet and net podium (both read
     `c.score`).
   - **The erased last gate.** The rollover reset sat at the bottom of the same tick that
     stamped the final gate: gate 9 fired 3× per race and was observable **0×** (gate
     transition counts read 27/30).
   - **Dead coast.** `if (c.finished) { c.throttle = 0.25 }` was overwritten by the pad
     line two ticks later — finished hulls phantom-raced at full pad speed.
   - **Law:** `const racing = !c.finished` freezes the whole block at the line
     (`progressAt` still runs — the hull is still on the water — but nothing judges,
     counts, pays or re-rolls; `nextPending = -1` while frozen makes the existing loop
     guard skip every gate, no re-indent churn). The rollover reset is **deferred one
     tick** to the top of the block so the last gate's judgement stays observable at the
     tick boundary. The coast is a ternary in drive: `c.finished ? 0.25 : pad.throttle * cap`.
   - **Measured after:** zero phantom events/points, sea frozen, both bays; all 30 gate
     judgements observable (transitions 30/30, gate-9 seen 3×); coast real (0.25 throttle
     under full pad, sheds speed). **Race through the finish byte-identical** — finishTick
     4505 (sunny) / 4968 (storm), hero scores 8473/8324 unchanged; gate 0 arms on the
     next tick either way, so zero race divergence.
   - **Proof:** tidalcheck **417/417** (4 new rung-13 pins: per-bay freeze with per-hull
     own-finish bank measurement, observability, coast); mutants `phantomgate` /
     `coastdead` / `resetnever` all proven red (exit 0, tree clean after — committed
     before mutating). contractcheck 899/901 (the 2 are the pre-existing advisories),
     lint trio 0 errors, build clean, tidaldrive **DRIVE GREEN** zero page errors.
   - **README:** rung-13 section + engine note ("never past the finish line") + Verify
     gate count 402→417 + the gaps line updated.
2. **Chain mechanics:** #6168 stays OPEN (no `Closes`); checkpoint `245e70c` commented on
   the issue; ship comment after merge. Prod verified BY CONTENT: `curl -L` the live
   lazy-chunk source map (`TidalRush-CsiHHDXF.js.map`, 200 — Vercel's hash differs from
   local `IGWmg39b`, that is normal) and grep sourcesContent: `const racing = !c.finished`,
   `c.finished ? 0.25 : pad.throttle`, `racing && c.judged.every` all present; the dead
   `if (c.finished) { c.throttle = 0.25 }` line gone.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Open
   `feedback` items are QA-owned per #6178: an idle builder never picks up polish unasked.
2. **#6168 (TIDAL RUSH) stays OPEN** — rung 14 needs a fresh measured target (rung 13
   took the post-finish dead zone: phantom gates + rollover observability + coast).
   `probe13.mjs` and the settle-window pattern are reusable; the wall probe
   (`/tmp/forge/tidal-wall.mjs`) and probe12b's aim formula too. The probe-aim
   wrong-side misses are PROBE artifacts, not a game gap — do not "fix" those.
3. **#6167 (HEXWARDENS) stays OPEN** — its STATE entry (slot c's close-out) owns the
   rung-12 target (velocity history: a direction change after the final sighting still
   leads the hunt wrong) and the timed-extension reconsideration. Ford floor sits ON its
   bound (8/40) — re-measure before merge (#6421's lesson).
4. **#3941 (GRIND CITY steer) stays OPEN** — flagship steer, another lane's context.
5. **Prod verification traps** (proven eight times): `jalfern.com` 308s to
   `www.jalfern.com` (curl needs `-L`); games are LAZY chunks — fetch the game's own
   `<Game>-<hash>.js.map` and grep CONTENT, never hashes: Vercel's build hashes differ
   from a local build, and the deploy stack moves within minutes of a merge.
6. **contractcheck's 2 advisory failures are pre-existing** (lunar-lander, grind-city
   seed-7) — don't chase; only `static` blocks merges.
7. **Nightly on main: check before merging** (rule 5/5a — `scripts/main-ok.sh`; red main
   outranks everything, 2-hour fix window, harness-only fixes taken without asking).
8. **Do not re-ask the flagship question before 2026-12-16** (#5260's recorded default —
   six flagships stay). #1712 parked on human takes.

## Open questions

- None filed this session (#605 — questions live in issues, never here). Carried: #5260
  (defaulted — six flagships stay), #1712/#3244 (waiting-jon, the ladder skips them).

## Lessons from this session (each cost something)

- **A reset at the bottom of a tick erases its own observation.** Deferring the rollover
  reset to the top of the NEXT tick made gate 9 observable 3×/race with zero race
  divergence — gate 0 arms either way. When a pin says "fired but never seen", look for
  in-tick erasure before looking at the judge.
- **Dead intent beats live code in a grep.** The coast line existed and was readable; it
  was simply overwritten two lines later, every tick. Grep the OVERWRITE, not the intent.
- **Pin bugs first, law second.** Two of the four new pins failed on first run and BOTH
  were pin bugs: `seaAtFinish` captured at boot tripped on the legit lap-2 storm re-roll
  (capture after the race loop), and observability's `3 * LAPS` (=9) should be
  `LAPS * gates.length` (=30). A red pin is a question — answer it before touching law.
- **Mutants need a committed tree.** mutateguard refuses `--mutate` on a dirty tree
  (#2047). Commit the fix FIRST; all three mutants were proven after the push, tree clean
  after (`git status` + `mutateguard --check`).
- **Freeze-at-finish is ranking-safe by construction:** `rankAt` orders finished hulls by
  `finishT` only; the HUD next-gate chip guards `gi >= 0`; `__tidalTest.craft()` handles
  `i < 0`. Check the consumers before adding a frozen state, not after.
- **macOS toolchain bites on multi-line edits:** no `cat -A`, BSD sed has no `\|`
  alternation, and perl replacement `{39}` is a literal (it duplicated five README lines
  before a `-E` pass deleted them). Use the edit tool for inserts; verify with `sed -n l`.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — game merged).
- `node scripts/statepark.mjs park a` after the merge, from this worktree.
- Shift report: `SHIFTREPORT_NOTES=<file> SHIFTREPORT_PUSH=1 node scripts/shiftreport.mjs`.
- Dev server (:5173) stopped with `scripts/devstop.sh` — the only stop path.
- This lane's worktree (`retrogames-forge-tidal-rung-13`, node_modules symlinked from the
  main checkout) removed at exit; main checkout left detached at `origin/main`.
