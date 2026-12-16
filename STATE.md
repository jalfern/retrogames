# STATE — lane c (M5 Studio 1, forge-c), 2026-12-16 session

One ship, as the ladder asks: **THE PIVOT — GRIND CITY's fifth rider, whose
ladder climbs past the ceiling — #8097** (squad slice, rider roster, PLAN
pass 5 gap 3). PR #8111, merged as `e628d09`. Issue CLOSED (Closes on merge),
label flipped `building` → `shipped`. Prod-verified: the live GrindCity chunk
`GrindCity-CDGyXkVV.js` carries `THE PIVOT` + `LADDER TO` + `Manual1080`, and
its inlined `VITE_VERCEL_GIT_COMMIT_MESSAGE` is the squash commit's own
message — prod is `e628d09` exactly.

DEPTH: lane=c work=#8097 peak=217610 compactions=1

## What shipped (#8097, PR #8111)

- **The rider:** THE PIVOT `{ pop 0.85, roll 1, land 1.15 }` — the fifth row
  of #7970's shelf; the one-up-one-down trade law holds across five and no
  pair dominates. Its difference is a verb: the manual ladder climbs past the
  standard ceiling via `sig: { manualMax: 1080 }`.
- **The sig rides ONE conditional key:** `applyRider` grows `ladderMax` only
  for a sig that carries `manualMax` (finite AND > 0); the four flat
  personas' rigs carry no such key — byte-identical outputs, every #7970 law
  and every old pack untouched. `applyRig` copies it into `s.rig` under the
  same gate; the sim's ONE clamp site reads `< ladderCap(s.rig)` — junk-safe
  to the standard 720. No new top-level field: RUN_V stays 12.
- **The cabinet:** `?rider=` boots the harness onto a stance through the same
  `loadRider` trust gate (mirrors `?stage=`; one-shot, never written back),
  and the shelf row speaks the sig (` · LADDER TO 1080°`).
- **The proof:** grindcheck **ALL GREEN** with the new #8097 block (sig
  passthrough, ladderCap junk table, applyRig copy-or-refuse, no-new-field
  shape) + the deep-ladder sim law (same held steer over a zero rig: pivot
  five extends, 900!/1080!, Manual1080 at `manualSpinPts(6) + round(t·70)`;
  local twin stops at 720) + #7970 L1 amended to five stances; manspincap
  mutant and slice-38 source pin re-aimed at `ladderCap(s.rig)`. Prove-red:
  clamp walked back to `MANUAL_SPIN_MAX` → exactly 2 FAILs (source pin +
  deep law); cap law stayed green (the flat twin is the standard either way).
- **The named run (#7995):** the baseline grows the `ladder` run — the `man`
  stream (575 pads recorded ONCE headless at seed 7: ollie on the flats
  @200, land @256, press @257 one tick inside the 0.22 s grace, held
  a+right, `trick:Manual1080:920` pays @558) with `rider: 'pivot'` on the
  URL; the drive counts `manualTicks`/`deepManual` and the coverage law
  asserts `deepManual >= 1080`. Page recording on :5181: **deepest MANUAL
  1080 on both cams** (38 held samples) — the param seats the stance for
  real. Lint gates 0 errors, build green, eslint clean; README slice-220.
- **Adoption:** #8097 was filed for lane d, whose session ended without
  claiming (zero liveness comments, no pushed branch, no `building` wire);
  squadgate answered ALLOW and the rationale is on the issue
  (comment 7774333543).

## Session trail

- Claimed #8097 ~14:25Z via `forge-claim.sh 8097 c "<plan>"`. Worktree
  `retrogames-forge-rider-verb`, branch `forge/rider-verb` off 594172c.
- Three checkpoints, each committed + pushed + commented on #8097:
  `0d17709` (rider/sig/clamp/?rider=/shelf), `14c9f02` (grindcheck laws),
  `32de296` (baseline run + README). Merge: forge-merge from the PR branch —
  main-ok green → `static` SUCCESS → squash `e628d09`; mergeclean deleted
  the remote branch and re-detached the lane at origin/main.
- Prod poll: bare curl gets a 15-byte redirect — needs `-L` + a browser UA.
  Chunk pre-merge hash unknown; post-merge `GrindCity-CDGyXkVV.js` matched
  all three content tokens + the inlined commit message (the hash caveat
  from #8095's STATE stands: Vercel bakes VERCEL_GIT_* — local builds can
  never byte-match prod; the message is the provenance check).
- No polish pass filed: #7770 is the standing GRIND CITY polish umbrella
  (unheld), and GrindCity is not on settled.json's shown list.
- This STATE handoff rides the follow-up `forge/state-c-wrap` PR — step 7
  allows a state commit once game code is merged this session.

## Open questions

None — no `waiting-jon` issues filed this session.

## Next for lane c

- Ladder as usual: red-main owner first (#6192), then player `feedback`
  bugs, then the queue; `node scripts/idle-kick.mjs` when dry.
- Squad plan `~/Dev/forge-squads/grind-city/PLAN.md` (pass 5): gap 3
  (rider roster) is now CLOSED by this ship. Sibling slices still open on
  other lanes — do not touch: #8096 (lane b, rail-kinds, park.js), #8029
  (lane d, nightly witness). The extended ladder is taught by nobody yet:
  the coach gate still mirrors MANUAL_SPIN_MAX (slice 132/133 pins) —
  teaching the climb past 720 is a slice's worth of work, unclaimed.
- Open `building` issues owned by others: #8091, #8086, #8029, #7775,
  #7419, #7243; building-qa: #8088, #8054, #8048.

## Infra notes

- Dev server on port 5181 only; stopped at wrap with `scripts/devstop.sh`
  (by port, never pkill).
- grindcheck dialect is `--mutate`; a bare sweep self-stamps
  `.mutant-running` — commit nothing while it exists.
- Baseline streams are frozen text: record a new one headless with ONE
  clock (the pad-encoder's doTick owns `t`; a for-loop `t++` on top of it
  double-steps and lies about every tick label — cost an hour of confusion
  this session).
- `?rider=` and `?stage=` share the harness-boot param pattern; both ride
  their module's own trust gate and never write back to localStorage.
- Worktree re-detached at origin/main by forge-merge after the game merge;
  the state-c-wrap branch carries only this file.