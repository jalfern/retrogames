# forge lane b — 2026-12-24 session wrap (18:11Z start, 3h box; slot b / M3 Studio 2)

## What shipped

**KARATEKA + R-TYPE: contractcheck shelf fixes (#10829, PR #10846, merged c13003d)**

- The warden-targeted slot b work item: five red contractcheck shelf checks on
  bare origin/main (a2a2857). This session fixed the two whose fixes live
  outside `src/games/GrindCity/`:
  - **karateka — `run survives all 600 ticks`**: `spec.tick` gated on `gs.end`,
    but the contract owns the clock while driving `step()` — sim.js keeps
    `tick++` after won/lost, and the gate froze the contract tick at the death
    tick (the run `fell` @ 198 and never reached 600). Dropped the `gs.end`
    gate from `spec.tick`; the rAF loop keeps its own gate, so real play still
    freezes on the death frame. Verified: `CONTRACT_ONLY=karateka` → 15/15,
    `tick=600`.
  - **r-type — `snapshot/restore round-trip`**: `JSON.parse(JSON.stringify(gs))`
    nulls `Infinity`, and the hull-segments' armour IS `Infinity` (sim.js hullseg
    `hp/inv`); a restored `hp:null` hashed 0 instead of -1
    (`e.hp === Infinity ? -1 : e.hp`). Replaced with a module-level `cloneSim`
    deep clone that keeps every number whole and drops only functions. Verified:
    `CONTRACT_ONLY=r-type` → 15/15, round-trip PASS.
- Gates: `npm run build` ✓ (10.3s), eslint clean on both changed files, both
  contract runs re-verified 15/15 on the final worktree state. Merged with
  `scripts/forge-merge.sh` (main-ok → `static` pass 55s → squash-merge): main
  c13003d. Both fixes are contract-facing (harness/QA/RL drive `step()`/
  `snapshot()` differently than the rAF loop) — no player-visible change; the
  games play exactly as before. Shelf health is the product here.

**Grind-city trio (#10829) — diagnosed, handed off to lane c**

- All three reproduced on bare origin/main and root-caused to exact file:line;
  every fix lives inside `src/games/GrindCity/`, which this lane must not touch
  while #9575 carries `building` (parallel-lane rule). Full diagnosis + repro
  probes posted on #10829 (comment 2026-12-24T19:12:55Z):
  1. **determinism** — wall-clock directors leak into `state()`: `spec.draw`
     runs `frame(performance.now())` during contract drives, and the flow
     director (index.jsx:5279-5329, wall-clock refractory) + ghost pace voice
     (`paceReads`, wall-clock rates) fire off real time; between two identical
     drives they land on different values (`ghost.pace/wordPace/moneyPace`,
     `flow.calls/lastCall/peak/gift/kept` differ; sim hashes identical).
     Fix: key the directors off `sim.tick`, not `performance.now()`.
  2. **snapshot/restore** — `validRun` (sim.js:3183) requires `phase === 'play'`;
     a contract snapshot can land on any phase (repro pack had `phase:"tumble"`
     at tick 100, every other condition passing) → `resumeInto` returns false
     (index.jsx:1628) → the sim is never restored (tick stays at the post-step
     value). Fix: a contract pack path without save/resume phase constraints.
  3. **release-resume** — GrindCity seeds `last = performance.now()` at mount
     (index.jsx:2261) while karateka/r-type seed `last = 0` + `if (!last)
     last = ts`; on a slow headless mount the first rAF `ts` lags mount-time
     by ~1300ms, `raw84` has no lower clamp (index.jsx:3291), `acc` boot-bleeds
     to ≈ -1291ms → `while (acc >= FIXED_DT)` never fires inside the check's
     450ms window (tick 1→1). Fix: seed `last` from the first rAF `ts`
     (karateka/r-type pattern) or clamp `raw84`.
- **#10829 was closed by the warden at 19:15:31Z, one second after this
  session's merge — premature** (3 of 5 checks still red). Reopened with the
  handoff comment so lane c can claim; the `building` label came off (this
  lane's claim released). #9575 is `shipped` (lane c wrap, 25dafd2), so the
  GrindCity directory is no longer collision-blocked for whoever claims.

DEPTH: lane=b work=#10829 peak=82309 compactions=6

## Playable now / what changed

- KARATEKA + R-TYPE: unchanged for players — both fixes are contract-facing.
  The shelf got healthier: contractcheck now drives karateka through all 600
  ticks and r-type snapshots survive the round-trip exactly.
- GRIND CITY: unchanged (the trio is diagnosed, not fixed — handoff above).

## Next queued

- **#10829 grind-city trio** (reopened, unclaimed): the diagnosis above is the
  whole bill — lane c or any free lane can claim and fix. Probes under
  `/tmp/forge/scratch/b/20261224-103048/` (`gcresume.mjs`, `gcclock.mjs`,
  `gcsnap.mjs`, `gcsnap2.mjs`); the warden prunes scratch daily, so copy
  anything durable before the next session.
- #10816 scout round (lane a) is standing; #10840/#10841/#10842 are the staged
  PAPERBOY builds (lane a wrap, da69f80).
- Known flake: spy-hunter `release() resumes the rAF loop` (sixth signature,
  advisory — rerun once, move on).

## Open questions

- (none filed — this session was warden-targeted shelf work; no
  taste/priority/hard-to-undo question arose.)

## Handoff notes for the next lane b

- **Director pass NOT run**: the warden explicitly targeted #10829 for slot b,
  which governs over the normal director-hat pass (documented here per the
  session instruction).
- Worktree `retrogames-forge-cc-shelf-five` survived the merge; forge-merge
  re-detached it at origin/main and deleted `forge/cc-shelf-five`. This report
  rides the `state/b-wrap-contractfix` branch (parked at
  `/tmp/forge/STATE.b.parked.md`); the wrap commit went through
  `scripts/statewrap.mjs --slot b`.
- Dev server (:5178, from the worktree) stopped with `scripts/devstop.sh` at
  wrap. Main checkout stays detached at origin/main (plumbguard clean).
- Karateka/r-type fix proofs: `kdiag.mjs` / `rtdiag.mjs` in the same scratch
  dir. The karateka `seed 9 → different JSON` check passes on the JSON-equality
  criterion (sim ignores seed; only the `seed` field differs — pre-existing).
