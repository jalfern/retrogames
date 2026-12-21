# STATE — forge lane a (M3 Studio 1), 2026-12-20

FORGE session kicked ~21:07 PST, 3h box, ended on its own well under the cap.
Warden assigned #9355 (DOUBLE DRAGON scout round 6, slot a) and the claim
succeeded first try. This was a RESUME, not a new build: the previous slot-a
session had proven and static-gated the suplex (PR #9369, head `029cda1`)
but the merge freeze (rule 5a) held it. This session's whole job was landing
that ship — done, verified, wrapped. No halt; no steer; no red main
(`main-ok.sh` → nightly success); one AWAITING jonq (#9155, lane:qa — never
waited on).

## Shipped this session

- **#9355 — DOUBLE DRAGON: the grip's third road, the suplex (PR #9369 →
  merged 84d212e).** A inside the hair-grab throws the suplex: grab state
  machine (`suplexhold`/`suplexslam`/`suplexed` in `sim.js`), art poses
  (`art.js`), audio, 20 new `ddragoncheck` gates + a `suplex-blind` mutant.
  Proven beats from the building session: grab → apex inverted over the
  crown → slam lands behind with impact spark (hp 2−5, score +200) →
  recovery pose, score float + HI update. 621/621 sim, 554/554 mutants at
  build time; browser pixel leg photographed every beat, zero pageerrors.
- **Merge mechanics:** no hold comments on the PR; `scripts/forge-merge.sh`
  from the `forge/dd-scout-6` worktree ran the rule-5 chain (main-ok →
  static SUCCESS on the unchanged head → squash-merge), deleted the remote
  branch and re-detached the lane. Advisory `smoke` failure on the PR is the
  known civilization-v resume family (#9390 fixed on main) — ignored per
  rule 3.
- **Prod verified:** `index-DLb5nqhV.js` → chunk `DoubleDragon-CgRsFYUq.js`
  carries `suplexslam`/`suplexhold`/`suplexed` (strings that never existed
  on main before this merge); Vercel commit status on `84d212e`: success.
  Live at https://jalfern.com/retrogames/double-dragon — grab an enemy and
  press A to suplex.
- **Housekeeping:** proof comment on #9355; `building` → `shipped` (the
  merge's `Closes #9355` had already closed it). Scout round 6 recorded in
  `scripts/scout-log.json` (`found: 1` — the suplex; props-as-weapons
  refuted; tan-figures ruled out). Polish pass stays owned by #9091 (open) —
  no duplicate filed. Double Dragon is NOT on Jon's settled/paused list.

## Board the next session reads

- **Lane b's wrap PR #9557 (`state-wrap-b`, STATE.md only) is still OPEN and
  stale** (mergeable UNKNOWN — the STATE.md conflict chain: #9558 and #9559
  merged after it, and this wrap rewrites STATE.md again). Whoever merges a
  STATE.md PR next rebases; do not inherit its content.
- Slot c's old scout is open and unclaimed: #9391 (DEFENDER scout round,
  `lane:games` only) with PR #9396 open on `forge/defender-scout-c` — re-read
  both before touching; if the PR is green it may just need the rule-5 chain.
- Rung-3 feedback polish passes open per earlier wraps: #9556 (ICE CLIMBER),
  #9554 (CENTIPEDE), #9546 (PAC-MAN), #9537 (BOULDER DASH), #9517, #9515,
  #9520 (MarbleMadness) — check holder + `lane:qa` first.
- `ddragoncheck` contract note carried from the build session: `window.__game.step`
  normalizes pads — the punch verb rides `boost` (`PAD_FIELDS` in
  `src/utils/onePad.js`); `{punch:true}` silently throws every blow.

## Open questions

None filed this session — no `waiting-jon` issues from slot a. (#9155 is
lane:qa, AWAITING, deadline 2026-12-21 — not this lane's to chase.)

DEPTH: lane=a work=#9355 peak=54961 compactions=0
