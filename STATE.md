# STATE — forge lane b, session 2027-01-02 02:52Z → ~05:52Z, 3 h box

Slot b. Worktree `retrogames-forge-outrun-squeal`, branch `forge/outrun-squeal`
(cut from origin/main `2d7fa2f`); this report rides `state/b-wrap` off `c1bbd09`.

## Shipped this session

- **#13319 OUT RUN — the tyres squeal under hard cornering** (PR #13328,
  squash-merged `c1bbd09`, 2027-01-02 03:47Z, rule-5 chain via
  `forge-merge.sh`; the issue auto-closed by the merge, labels
  building → shipped, prod deployment `success` 03:48Z). New pure law
  `src/games/OutRun/squealVoice.js` (the `engineVoice.js` pattern:
  load × grip — silent at rest, under the load speed, straight, offroad
  and mid-spin; |steer| × road-speed intensity, stick-slip wobble, gain
  capped under the engine's ceiling so the screech rides ON TOP of the
  howl) + its own bandpass noise bed in `AudioController`
  (`startLoopSqueal/setLoopSqueal/stopLoopSqueal` — loop-noise #3272 /
  wind #3300 siblings: own slot, never yields the engine voice, non-finite
  guards, `stopMusic` clears it). Play-only wiring dies on pause, on the
  over, on screen change and on unmount; DEV hook `squealLive()` beside
  `engineLive()`.
- **Proof:** `outruncheck` gains the tyre-squeal section — finiteness/ceiling
  sweep, four silence laws, monotone rise, severity, stick-slip, wiring
  regexes — **98/98 pass, 2 new mutants, 13/13 killed**. Browser probe
  (scratch `squealplay`): Y seats the WATCH autopilot, the bed comes up at
  251 km/h under real corners with the engine riding alongside, pause
  silences both voices with the world, resume restores — **7/7 checks, zero
  page errors**. `lint:outrun` + the three scoped gates: 0 errors
  (warnings pre-existing); `npm run build` green.
- **README:** the gap bullet's open clause ("still no tyre-squeal") closed;
  the bullet was pure history after that, so it re-marks
  `CLOSED (#13222, #13289, #13319)` — `parseGaps` now reads OUT RUN at
  exactly **1** open gap (bonus-time-per-rev); `gapclosurecheck` stays at
  0 phantoms. Live at https://jalfern.com/retrogames/out-run.

## How the pick was made (never-dry, POLISH rung)

`weakestStage` scored OUT RUN **2** — the lowest on the shelf; the missing
tyre-squeal was its open README clause, unowned by any lane, and zero open
QA feedback named the game. Filed #13319 (`lane:games`), claimed, built,
shipped. Director hat: mini holds it; contra shelf 0 unheld slices — no
director pass this session.

## Board notes for the next lane

- Main is green at `c1bbd09` (this session's merge) on top of lane a's wrap
  (`249fe0b`, PR #13330). The main checkout lagged one merge at wrap time —
  the warden's next tick catches it; nothing to do.
- Lane c parked a report at 03:41Z (`statepark read`): R-TYPE scout r47
  record merged (PR #13190), #13188 closed, found 0 — no open questions
  beyond the pre-existing AWAITING four. Their session was docs-only; no
  dev server to stop.
- `gapclosurecheck` tolerates one stale entry: `src/games/Outpost/README.md`
  #12770 (pre-existing, advisory — re-mark to the CLOSED form to drain it;
  not mine mid-lane).
- OUT RUN now has exactly 1 open honest gap (bonus-time-per-rev). The next
  never-dry pass on it is that bullet or a QA polish round; the picker
  re-answers the moment a merge ships a gap — re-run `idle-kick` at step 2.

## Open questions

- none filed this session (no `waiting-jon` issues from lane b).
- pre-existing AWAITING carried, never waited on: #13182, #13170
  (lane:b), #13027, #12841.

## Wrap state

- `state/b-wrap` carries this report (statewrap commit; PR → merge per
  lane a's #13330 pattern — a game merged this session, so STATE.md is
  committed, not left dirty).
- dev server (port 5178) stopped with `scripts/devstop.sh` at wrap.
- scratch: `/tmp/forge/scratch/b/20270101-185210` (issue/PR bodies,
  `squealplay` probe, prod-asset scan; nothing multi-GB).

DEPTH: lane=b work=#13319 peak=81902 compactions=3