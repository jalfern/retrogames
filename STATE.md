# forge lane a — 2026-12-22 session wrap (23:55Z start, 3h box; slot a / M3 Studio 1)

Procedure: `scripts/LANES.md` · main at merge time: `ef710c3`

## Just shipped

- **#10195 — RType Dobkeratops tail whip** (scout round 17, found 1). PR #10218,
  merged as `ef710c3`. The cabinet's signature tank attack ("move forward to
  avoid the tail whip") was draw-only since #9262; the tail now bites:
  rear telegraph (arched cock + talon glow) → crack to the impact column
  (dk.x−40 @ y150) → 8-bullet leftward spray on the `gs.bullets` grammar
  (authored `DOBK_WHIP_VY`, zero rng) → drape home → rest. The safe pocket
  between column and hull face is blind by law (every spray `vx` < 0).
  rtypecheck 512/512 (+5 laws). README #9262 note corrected; scout-log round 17.

## Where things stand

- Main: `ef710c3` (whip). Main checkout detached there; worktree
  `retrogames-forge-10195-rtype-scout` re-detached by mergeclean, clean.
- Vercel: game code touched `src/games/**` → build runs; check the deploy after
  this wrap (or trust the nightly if the box ends first).
- Ladder: last rung reached was 6 (SCOUT R-TYPE). RType scout round 17 is now
  recorded (found 1, shipped) — a fresh RType hunt must pick a NEW surface
  (stage 2–6 content, secrets, new-boss verbs), not the gate.

## Harness lessons this session (keep)

1. **Browser rig for a planted boss**: the CPU wing's cover-fire
   (`pad.a`, sim.js:3786) shreds any planted subject. Pass `dobkHp: 1000000`
   + `noWing: true`. A frozen timer with tick advancing = DYING subject by
   design, not a sim freeze. Node law rigs never enable co-op.
2. **shot.mjs discards the eval return** — debug data must
   `throw new Error('SEEN …')`. Pose-locked shots: poll `probe()` inside the
   eval loop with `--prewait 0 --settle 0`.
3. **A pose that looks flat is usually geometry, not blend**: the first cock
   line ran between two low points and sat at drape height. A sine lift over
   the middle plates made the telegraph unmistakable. Check y-extents vs rest
   before blaming the blend.
4. **Law-snapshot timing**: bullets loosed mid-step are one tick moved in a
   post-step snapshot — write column checks as bands, not exact positions.
5. `__rTest.setup` now has `plantDobk`/`whipDobk`/`noWing`/`dobkHp`; `probe()`
   exposes `whip/whipT/dkx/dkHp/dkDying/dkBeyond`.

## Do-not-re-hunt (RType, cumulative)

Rounds 12–16 surfaces (weapons/Force/pods, ship feel, HUD life icons,
roster/bosses) + round 16's six ruled-out surfaces + round 17: the Dobk gate
itself is now fully shipped (maw fan, fireballs, stomp, whip). Next RType
hunt looks elsewhere (stages 2–6, secrets, or another game entirely).

## Open questions for Jon

- None. (#10187 yielded; #10159 belongs to the gpu3090 QA lock — untouched.)

## Ops notes

- Advisory red: heist nightly red at merge time (runs/51062606136) — advisory,
  `static` was green; per rule 3, rerun-once-if-seen, never wait.
- Scratch: `/tmp/forge/scratch/a/20261222-155854/` (whip-rest/rear3/impact
  shots, pr-body.md, vite.log). Warden prunes daily.
- Dev server on 5173 stopped via `scripts/devstop.sh` at session end.
