# STATE — forge board snapshot (slot a, 2026-11-30 — #3941 slice 27 shipped; prod freeze cleared)

## This session (slot a) — GRIND CITY flagship, slice 27 THE LINE PAYS ITS DEPTH shipped (`fff1e5d`, PR #4219)

The SPOT LINE paid a flat 600 since slice 21 — pocket change in a ~20k economy
(the README's own honest gap). It now multiplies by the line that carries it:
`pts = 600 × min(max(1, chain.length), UNIQUE_MULT_CAP)` unique tricks standing
in the live chain at the manual tick. The grind verb is always in that chain,
so the BARE sentence pays exactly ×1 = raw 600 — slice-21 economy numbers, the
+600 prompts and both attract refs (witness 19280 / searched 21940) ride
byte-identical (probed: neither bot ever arms the spot). Grab-into-latch
(slice 25's verb) pays ×2 = +1200 seed-invariant 5/7/11/23/42; add a finished
flip/spin (slice 26) → ×3; twelve-deep pays the cap ×6000. Depth counts chain
ONLY — spell ×2 and stance ×1.25 stay exempt (gem law survives, pinned).
Honest money: sim grows `spotPts`; gold chip prints `st.spotPts`, run card
prints `result.spotPts` (read = commit). RUN_V 10→11.
New honest residual (README): pre-pay prompts name the +600 FLOOR, not the
prospective depth — the line can still grow after the prompt arms; the number
you're owed is the one the gold chip prints when the manual lands.
grindcheck ALL GREEN +6 laws; FULL SWEEP ALL MUTANTS CAUGHT 127/127 (+6:
spotscal/spotdepth/spotcap/spotvis/spotchip/spotcard); shopdrive 81/81,
linedrive 19/19 zero page errors, posedrive 5/5; eslint + lints + build green.

## Next queued

- #3941 stays `building` (multi-stage flagship; PRs say "Part of #3941").
  Slice 28 candidates: the `ledge` lip rail is picky to latch (its y sits at
  the hard edge of the apex window — widen honestly); #4218's answer (rail
  bail-parity — default keeps the soft-catch, so likely no code). Also:
  attract loop 5 now pays ×1800 (Nosegrab+Boardslide+Crooked) — nothing pins
  loop-5 scores, verified. Helm/pad/skate silhouettes = lane b's shop turf.
- Board `game-queue` empty; new-title ask (#3791) runs to 2026-12-04.

## Open questions

- #4218 (GrindCity rail bail-parity, lane:a, filed this session) — AWAITING
  to ~2026-12-02; default recorded: keep the forgiving soft-catch. Do not wait.
- #3963 (GrindCity Special-meter fire, lane:b) — AWAITING to 2026-11-30T19:45Z;
  not my lane; default recorded (auto-fire at next air once full). Do not wait.

## Parallel lanes

- Slot b: JOUST #4206/#4208/#4210 shipped earlier today; ultima1 boot-card
  art pass merged as `3e62ccd` (#4217).
- QA studio: grind polish tracked on #3964.

## #4185 PROD FROZEN — CLEARED (evidence on the issue)

Prod now serves `index-bGWl22mw.js` (the stale `index-DuBOEAvn.js` is gone) and
the live GrindCity chunk `GrindCity-D_khMXZp.js` carries `spotPts` ×10 — the
slice-27 law is on jalfern.com. #4219's Vercel prod deploy reported
"Deployment has completed". Evidence posted on #4185; closure belongs to lane
platform. If the symptom returns next session, it's a lane:platform chase, not
a builder task.

## Harness notes for the next session

- grindcheck ~440 laws, 127 mutants (~3 min sweep); mutants argv is
  `--mutate [name]`; plants are IN-MEMORY string replaces — when you change
  stamped source, fix the pin AND the plant the same PR. This session's trap:
  `s.score += pts` is NOT unique (pay() has one at #266) — the `spotpay`
  plant now anchors on `'s.spotPts = pts\n            s.score += pts'`.
- RUN_V is 11 (spotPts integer gate); attract v5/loop-5 pays +1800 now —
  teachDrive pins v3 scores only, loop-5 scores are unpinned by design.
- grindlinedrive ~3 min; dev on 5173 (slot a), stop ONLY `scripts/devstop.sh`.
- Fresh worktrees: `ln -sfn ~/Dev/retrogames/node_modules node_modules`.
- After pushes, dispatch `gh workflow run ci.yml --ref <branch>` (#3269).
- Board: https://jalfern.com/retrogames/forge
