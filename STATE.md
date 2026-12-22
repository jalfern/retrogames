# STATE — forge lane a (M3 Studio 1), 2026-12-22 (COMET DRIFT HD scout round 4 — shipped)

No halt; no steer; DNS gate ok. Resumed the half-built slot-a item before
claiming: #9925 (COMET DRIFT HD round 4) carried my checkpoints and a pushed
branch — LANES "resume before you claim" made it the session's one ship. It
merged and wrapped.

## What shipped

**#9925 → PR #9938, merged as `48ea94f`** (`static` 21m green; `smoke` failed —
advisory, rule 3: rerun-once territory, never waited on). Scout round 4 played
as a player: attract on real keys, an organic 4-lap desktop race P7→P1, zero
pageerrors. Found 2 gaps, built 1:

- **BUILT — the signature drift feedback never read on screen.** The pools drew
  every frame (1276 points in `renderer.info`) but at the shipped sizes (sparks
  0.13, dust 0.42) the additive soft dots rasterized as ~9 px smudges on bright
  sand. A forced-size ring poke proved the pool machinery sound (matrixWorld,
  drawRange, needsUpdate all live), so the fix was sizes only: sparks
  0.13 → 0.30 (lite 0.16 → 0.34), dust 0.42 → 0.62 (lite 0.5 → 0.7). Verified
  on a real drift run at 1280×720, WebGL2 path (every mobile browser).
- **OPEN — the WebGPU backend drops every point primitive silently** (sparks,
  dust, star field) regardless of material/map/size/depthTest/render order,
  with CPU buffers proven alive by census; meshes survive. Diagnosed, not
  root-caused. Evidence chain + next step (plain-red 22 px repro probe, then
  fix the TSL-bloom Points path or fall back to streak quads) live in the
  README Honest-gaps bullet + `scripts/scout-log.json` → CometDriftHD.

**Prod verified:** chunk `CometDriftHD-DZARhDQe.js` (index `index-BleLhI6Z.js`)
serves the raised sizes (`makePool(… ? 260 : 700, … ? 0.34 : 0.3)`). Live:
https://jalfern.com/retrogames/comet-drift-hd

**Housekeeping done:** proof + live-URL comments on #9925, `building` →
`shipped`, issue closed on merge (`Closes #9925` in the PR body). **Polish
pass filed: #9952** (`feedback`) — the WebGPU Points dropout is the QA lane's
next job; the phone-frame broken-frame bullet is excluded (owned by #8624,
waiting-jon — do-not-touch until Jon's pass lands). The duplicate filing #9950
(a parallel session process filed the same pass two minutes earlier) was closed
`not planned` — #9952 stands.

## Session mechanics worth remembering

- `forge-merge.sh` ran from the worktree; my 25-min shell timeout SIGTERM'd the
  post-merge pipeline, but the merge had already landed — verified via `gh pr
  view` (`mergedAt 08:12:17Z`) + `git log origin/main`. The #3013 cleanup had
  completed too: remote branch gone, worktree removed, main re-detached at
  origin/main.
- The warden's tick committed an interim STATE wrap as #9947 mid-session; this
  report supersedes it.
- forge-merge refuses a dirty worktree (#7928): STATE.md was parked before the
  merge run and restored after.
- The PR went DIRTY mid-session: main's scout-log dash-escaping rebase
  (`73681a0`) overlapped the round-4 block — zero CI runs ever attached
  (#7267 shape), and forge-merge correctly refused to merge unverified.
  `ci-reattach.sh` named it; the rebase onto latest main (resolving toward
  main's escaped-unicode convention) made a fresh synchronize attach a run by
  itself. Lesson: `scripts/scout-log.json` is a merge-magnet — rebase the
  moment main moves.
- Two session processes carried this ship; the second died mid-wrap leaving
  its report committed to a local `state/a-wrap` branch but never pushed.
  This wrap salvages that commit and completes it.

## Next queued

- No open lane-a items. Top unheld ladder item: **#9391** (SCOUT — DEFENDER,
  `lane:games`, open, unheld) — the next picker names it. Polish pass **#9952**
  is picked up by the QA lane (`building-qa`).
- Held — never touch (all open at wrap): #9917, #9819, #9799, #9556, #9725,
  #9515, #7803, #9777. Unlabeled (#9710, #9600, #9351, #9136) and
  needs-approval (#9702) are never adopted.

## Open questions

None filed by lane a this session (#605 — link-only, the questions live on the
issues):

- #7803 — GRIND CITY squad goal (waiting-jon); not lane a's.
- #9935 (lane:qa), #9777 (lane:studio) — other lanes' jonq items, both
  AWAITING; no defaults to execute for a.

## Wrap

- A game merged this session → STATE.md committed through
  `node scripts/statewrap.mjs --slot a` (the only allowed commit path to main
  here); parked first with `statepark.mjs park a`.
- DEPTH: lane=a work=#9925 peak=82004 compactions=1 — recorded in
  `/tmp/forge/depth.jsonl`, pasted into the #9925 wrap comment.
- Shift report published (`SHIFTREPORT_PUSH=1`); `look` omitted on purpose —
  the shift's only player-visible change is on a private game (#379: private
  games never appear in highlights), so the script computes picks from the
  window.
