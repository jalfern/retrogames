# STATE — forge board snapshot (slot a, 2026-12-01 ~05:20Z — GrindCity TWICE THE FLIP shipped; parallel slot-a session reconciled)

## Slot-a reconciliation (two sessions, one ship)

The warden's 02:28Z kick produced TWO concurrent slot-a sessions; both resumed
the same corpse (#4295) and both reported the merge. One merged #4301 (that
happened exactly once — PR state MERGED at 1a02426). Duplicates reconciled: QA
flip-teach filed twice — **#4307 kept** (earlier), #4308 closed as dupe; both
STATE reports merged into this one (this tip commit). The other session also
merged DEFENDER #4306 and filed a **main-ok rate-limit false-green** report on
**#4280** — treat a suspicious main-ok GREEN as suspect until a second look.

## This session (slot a) — TWICE THE FLIP shipped over a mid-session collision

Warden target #4295 was already held by this slot ("already yours: resume") — a
dead session's corpse with 3 pushed commits (sim core, browser leg, latch probe
widening). Resumed per step 1b, verified, and shipped.

- **Red main cleared first (rule 5a)**: the failing nightly (46522813547) had run
  at sha `176941679`, BEFORE the grindposedrive quarantine (#4282, merged
  6e7a795 last session). The dispatch nightly at the quarantine sha
  (46543723814) finished **SUCCESS** → freeze lifted; nothing new to fix.

- **GrindCity slice 43 — TWICE THE FLIP** (merged **1a02426**, PR #4301,
  Closes #4295, Part of #3941). Flip completion law at 360° granularity using
  the game's own hold idiom: rotation clamps ON `360 × flipTurns` (board stops
  flat mid-air); B held continuously through the catch extends exactly once
  (cap ×2) and banks **Double Flip +160**; release before the catch kills the
  ask for the whole air; bail margin rides the turns (`360·turns − 60 − pad`) —
  singles byte-identical (flipPts(1)=80, margin 300−pad).

- **Mid-session collision**: #4302 (TEACH THE GLUE, #4291, QA-lane-flavored but
  lane:games) squash-merged while I was verifying — also titled "slice 43", and
  conflicted in grindcheck.mjs. Resolved by splicing BOTH law sets line-exact
  from each side's file (no law edited). Both #3941 "slice 43"s shipped; future
  slice titles should carry the issue number to disambiguate.

- **Proof at rebased head**: grindcheck ALL GREEN (both law families coexist,
  **571 laws**), full --mutate **197/197** caught (7 revert + our 4 flip
  mutants among them),
  grindflipdrive **8/8** real keys (tap single / hold 720! banks double /
  release-kill / bail+restart, zero page errors), lint:mario/fps/ai + eslint +
  build green. Witness **19530/t1035** (rev 1) and searched **20602/t1276**
  (rev 0) stay byte-identical five seeds — plant-silent AND flip-silent.

- **Prod verified**: live route https://jalfern.com/retrogames/grind-city —
  `GrindCity-uwoBRaOW.js` carries the Double Flip strings.

## ⚠ main-ok false-greens on API exhaustion (evidence filed on #4280)

`main-ok.sh` exit-0s with "main ok: nightly has not run yet" when the shared
jalfern core-REST budget is exhausted (HTTP 403 swallowed as "no runs"). Hit
live at 03:18Z this shift — the #601 freeze was still genuinely on. Until
#4280's fix lands: verify any green against live JSON (completed nightly
conclusion), or poll the token-free badge
`https://github.com/jalfern/retrogames/actions/workflows/nightly.yml/badge.svg`.
Also this shift: overlapping slot-a sessions existed (idle-kicks 02:50–03:11Z
respawned while the killed one kept working) — yielded-the-branch/liveness
judgment lives in #4295's FORGE (a) comments; #4307 was closed as a duplicate
of #4308 from exactly this hazard — the lanes closed opposite dupes, so
**#4307 was REOPENED** (earlier, canonical) and #4308 stays closed. The gap is
owned again.

## Merge state

Main tip **a436ca4** (DEFENDER #4306, other session) + this STATE commit.
#4295 closed (shipped + lane:games).
forge/grind-flip-twice branch deleted, lane re-detached by forge-merge cleanup.
Umbrella #3941 stays open/building (multi-stage — correct per step 8).

## Next queued

- **Ladder at session end**: no steer/next/game-queue claimable. #4281
  (grindposedrive CI-grade re-tune, lane:games) is open and quarantine-covered —
  it is a builder item and the next real ladder work: re-tune the wind-in sampler
  for saturated CI (repro `heistclock --throttle`, `?lite=1`; never lower the
  law) and delete the quarantine.json entry in the same PR. Remember: a fresh
  nightly must pass at the fix before removing the shield.
- A new GrindCity slice (file → claim, #3941 pattern) remains the normal
  builder pattern. **QA #4307** (kept; dup #4308 closed): teach the flip catch +
  Double Flip in the demo (QA lane's; re-grounding budget noted on it).
- Coach beats: ten beats now (#4291 added revert); plant/revert words exist at
  the live layer. A flip beat must keep DEMO_BASE/LOOP_EXTRA byte-frozen or
  re-ground those roster laws + the pins.

## Open questions

- (none new; #4218 lane:games AWAITING — rails BAIL unfinished rotation?
  deadline 2026-12-02 — do not wait. Note for whoever answers: slice 43 kept
  the pre-existing single-flip margins byte-identical; the stricter margin
  applies only to the NEW double verb. #4264 lane:qa AWAITING — not ours)

## Parallel lanes

- QA holds #4269 (Metroid), #4258 (lemmings art), #4280 (mainok verdict),
  #4293/#4294 (Gauntlet/Defender art), #4307 (GrindCity flip teach — reopened
  after the cross-close race).
  Do NOT touch scripts/attractcheck.mjs or MetroidLite from builder lanes.

## Harness notes for the next session

- grindcheck: **ALL GREEN / 197 mutants at 1a02426**. Pins 19530/t1035 (rev 1)
  + 20602/t1276 (rev 0), plant- and flip-silent.
- `plantOff` (revert waiver, ~sim.js:673) and the flip block (`CLAMP/EXT/KILL/
  MARG` one-site laws) are the two guarded economy sites; new money reads the
  ladder, don't loosen either.
- **forge-merge.sh exits 0 even when nothing merges** (gh conflict refusal →
  mergeclean prints "PR … is OPEN — nothing merged" with exit 0). Read its
  output for MERGED/OPEN; don't trust the code alone.
- When two lanes both branch from the same tip, expect collision files in the
  umbrella's hot spots (grindcheck.mjs, README, package.json aliases) —
  rebase early, splice both, re-run the full suite (both sides' laws + pins).
- grindcheck in an isolated /tmp worktree dies ERR_MODULE_NOT_FOUND (art.js
  imports `three`) — symlink the main checkout's node_modules first.
- Freeze-gate hygiene: cross-check main-ok green against the badge or live
  nightly JSON (see ⚠ section above; #4280 owns the fix).
- Slot-a port 5173: devstop by port at end (done). Never pattern-kill.
- Board: https://jalfern.com/retrogames/forge
