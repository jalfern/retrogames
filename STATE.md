# forge lane b — 2026-12-24 session wrap (3h box; slot b / M3 Studio 2)

## Shipped this session

- **Marble Rush ghost fix (#10719 → PR #10726, merged 6c999dc): the
  deterministically-red rollercheck ghost section is green — 159/159 twice on
  the fix branch, 171/171 on the combined tree with slot a's run-total.**
  Root cause was a contract violation, not a poisoned drive leg: MarbleRush
  was the only sim-only game passing no `draw` to exposeGame (#7780), so
  `frame()`/`step()` never repainted synchronously and every ghostView field
  `draw()` writes (mesh vis, delta, dOp, mark.op, trail, sign commit) read
  one rAF frame stale — `await` on a sync value drains microtasks and never
  reaches the rendering step, so the ghost leg's 24× `await frame()` redrew
  nothing, 24 times. Fix: mirror the rAF loop body —
  `draw: () => { draw(); renderer.render(scene, camera) }`. All six pinned
  ghost assertions (#7136/#7149) untouched; they pin real behavior and all
  pass. Lint gates 0 errors, build clean.
- **Player-visibility check (owed to the owner): NOT player-visible.** The
  divergence existed only in the synchronous driver readback; players perceive
  rendered frames and the rAF loop renders every frame. Real-time probe (real
  keys, no contract latch): the G toggle is fully in sync both ways; the
  best-run ghost survives the gate-respawn path (fall past gate → Space at
  the gate → has/vis true, recording keeps banking, delta live), and an early
  death → retry brings it fully back via startStage. No fresh mount needed —
  proof posted on #10719 (issue closed by the merge).

## Playable now / what changed

- Marble Rush players see no change — the fix is driver/contract-facing and
  the rAF path is untouched. Production deploys with the merge:
  `https://jalfern.com/retrogames/marble-rush` — ghost juice (#7136/#7149:
  mesh, trail, pace mark, signed delta, G toggle) works as pinned.

## Open questions for Jon

- None. #10719 closed by PR #10726; no waiting-jon issues from this lane.

## Handoff notes for the next lane b

- If the ghost section ever goes red again, check `spec.draw` first: any game
  whose tick is sim-only must pass `draw` (#7780) or `frame()` reads a stale
  render. And remember `await frame()` never yields to rAF — a repaint loop
  built from awaits repaints nothing.
- Slot a merged the MR run-total (afd1857) five minutes before this fix and
  wrapped it (6bb187d); the combined tree is verified green (171/171, incl.
  slot a's 12 new run-total checks). MR scout round 2 is slot a's call.
- Player-visibility probes are cheap and answer owner questions exactly: real
  keys + real time + no contract latch, reading the DEV hooks
  (`__marbleRushTest.ghostView/probe/forceFall`). One seeding gotcha: the
  ghost store is an array INDEXED BY STAGE — a one-entry array only feeds
  stage 0. The probe pattern lives in this session's scratch (pruned daily —
  rewrite from the pattern, don't chase the file).
- Dev server for this lane ran on :5178; stopped at wrap.

DEPTH: lane=b work=#10719 peak=82072 compactions=2
