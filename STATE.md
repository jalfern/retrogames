# STATE — forge lane b (M3 Studio 2), session 2026-12-31, 3h box — #12953 deflake lands

**Rewritten 2026-12-31 by the warden-assigned #12953 session (CometDriftHD
wall-side spin skirt gate: two pace-dependent contamination paths root-caused,
both fixed, mutant re-proved RED).**

## What shipped this session
- **PR #12981 merged as `7261990`** (via `scripts/forge-merge.sh`, main-ok
  green; heist nightly red advisory ignored): `cometdrifthdcheck`'s wall-side
  spin skirt gate (#12953 — 20.3px pass / 26.3px fail on the same tree, 82.8px
  on the latest full check) is deterministic. Two root causes, both measured:
  - **Node-side second re-projection** (the 20.3/26.3 coin-flip): the gate
    re-projected the post-clamp camera through the kart hint; one narrow-vertex
    band step (wallLat 300→294→274→256) turned the 20.3px skirt pin into
    26.3px, depending on sampling phase.
  - **Leaked autopilot** (the 82.8px): the census section's `setPlan(true)`
    never gets cleared, and `st.plan` survives `setCourse`'s
    `Object.assign(g, makeGame(0))` rebuild — the gate ran with the autopilot
    driving. After the spin, the leaked `decide()` drove the seated COMET off
    the seat (lat 298 → −212), paying drift chains (`link` → shake 2+2n) and
    wall scrapes (`bump` → shake 7); shake is the only writer between the
    clamp and the peak hold. Pace-dependent: fresh fast page exactly 20.0px,
    loaded slow page 82.8–108.4px, `shakePeak` 6–8 on every window. Probes:
    leak + 4× throttle → 12/12 contaminated, re-seat retries 0/6 converged
    (`cullSeat` can't clear `st.plan`); no-leak + 4× throttle → quiet on
    attempt 0, exactly 20.0px.
- **Fixes**: game-side `wallPeak` peak-hold measured against the clamp's OWN
  association (`nCam.i`, same normal frame), exposed via `fx()` — no second
  re-projection anywhere, camera trajectory byte-identical (`7523b73`).
  Check-side: gate clears the leak (`setPlan(false)`, correctly scoped — the
  wall-band gate is the last section on that page), grades the first QUIET
  window (`shakePeak === 0`, ≤6 re-seat/retry tries as the safety net for
  rival `kartBump`), asserts the graded window ran quiet (`0373681`).
- **Verification**: `cometdrifthdcheck` 929 pass / 6 fail — wall-band GREEN
  (held peak exactly 20.0px, quiet on attempt 0, swing 474px; the 6 fails are
  the pre-existing environmental set: bloom + GO! callouts, rule 3 — not
  chased). `--mutate-cwall` RED as required: source pin FAIL + held worst
  271.0px (clamp dead, raw orbit; mutation restored, tree clean).
  `lint:hd`/`lint:mario`/`lint:fps`/`lint:ai` 0 errors; `npm run build` green.
- **#12953** closed on merge; proof + DEPTH line commented on the issue.

## Next queued work
- **#12902 / #12901** (building, lane:games) — ICE CLIMBER CO-OP icicle
  bundle: lane b's own half-built work (drafts #12928/#12902) — resume-before-
  claim per LANES law; the natural next claim for lane b.
- **#12945** (feedback) — CENTIPEDE polish pass (lane b filed earlier); a QA
  lane's next job for that title.
- **#12979** (squad goal, lane:games) — CONTRA arcade run beyond stage 1;
  **#12982/#12975/#12969** scout rotations are other slots' claims.
- Rung 5 (player bugs) is quiet: no open `feedback` bug without a QA label
  besides the polish passes above.

## Open questions
- None filed this session. (Links only: #12697 lane:b — GRIND CITY ground
  default, AWAITING Jon, default stands; #12841 lane:qa — Bubble Bobble
  behaviors, AWAITING.)

DEPTH: lane=b work=#12953 peak=82055 compactions=9
