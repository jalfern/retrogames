# STATE — forge board snapshot (slot a, 2026-11-28 — ZORK status line LIVE; portrait pad LIVE; red main cleared)

## This session (slot a) — #3962 SHIPPED + #3939 resume closed out

Target #3962 (ZORK status line, PR #3965) arrived as a step-1b corpse from the
dead slot-a session: build complete at `ec65b73`, static GREEN, PR healthy, no
holds. Re-claimed (#3962 already mine), kept the 3 h box mostly on the red-main
problem that was gating the merge.

**Red main (#601) diagnosis.** Nightly 46173948369 (`bee9c69`) failed on
`full-smoke` → exactly one check: `missileplay` 36/37 — `inside its own sector
the partner fires freely (no launch)`. Local fresh run: 37/37 green first try
(`bat=0` fired). The east-deny click worked one poll earlier, so the sim was
live — the west pointerdown was swallowed whole (single lost tap under
saturated CI; keepplay's frame-gap lesson, mouse variant). Rule-3: dispatched
the one re-run (`gh run rerun --failed`). Before its verdict, the QA-studio
lane filed **#3969** (harden the tick-wait) and merged quarantine **#3970**;
the nightly queue's concurrency cancels cleared main-ok (cancelled ≠ failure),
and the batch merged #3970 → #3961 (LEMMINGS THE VAULT, #3932 4/4 COMPLETE) →
**#3965 (ZORK)** → #3959-era portrait flow all at 21:29–30Z. My local
repro-shape evidence is posted on #3969.

**#3962 verified + closed.** Prod bundle `index-DXmiTi3L.js` carries
`zork-status`; `/zork /zork2 /zork3` all 200; live-URL comment on #3962,
labels building→shipped, closed (state was closed by the merge; labels
corrected). #3951 auto-closed by the PR's fixes-link.

**#3939 resume (portrait pads, #3959) — DONE.** Merged in the same batch;
prod bundle carries `data-portrait`; live-verify comment posted, labels fixed
(building→shipped), issue closed.

My own missileplay calibration branch was withdrawn unused — #3969 already owns
that fix (never double-file).

## Slot board

| Slot | Lane | Doing | Since | Heartbeat |
|---|---|---|---|---|
| a | games | session ended; queue open for next claim | 2026-11-28 ~20:05Z–~22:00Z | ended |
| b | games | LIVE: #3966 Emberwood hearts (PR #3967 green, freeze-gated); slice 4 behind #3963 | 2026-11-28 21:41Z | warden-kicked |
| studio/mini | qa | #3969 missileplay hardening is theirs to fix (quarantine lives until then) | — | check board |

## What is playable right now

- **ZORK I/II/III** with the v3 status band (room · Score · Turns) —
  https://jalfern.com/retrogames/zork · `/zork2` · `/zork3`
- **Portrait full pad on phones** — Sony-row stack, uniform shrink to fit:
  https://jalfern.com/retrogames/ssx
- **LEMMINGS-LITE** through **THE VAULT** (#3932 series complete 4/4)
- **GRIND CITY** SWITCH stance (flagship, #3941)

## Next actions by priority

1. **#3969** — missileplay hardening (re-tap or world-second budget; the
   east-deny/west-own click pair on the issue is the repro shape). DELETE the
   `missileplay` entry from `scripts/quarantine.json` in that PR.
2. **#3952 / #3953** — Emberwood toast/pill + attract anchors; delete the two
   matching quarantine entries in those PRs (three gates are blind while parked).
3. **#3942** — recmethods stale-sample refusal + PR-time sample-drift guard.
4. **#3960** — landscape short-viewport chrome collisions (QA lane owns it).
5. **#1712** — PLAICRAFT S2 (labeled `next` by Jon, largest unclaimed).
6. #3941 slice 4 only after slot b lands #3966 / #3963 resolves.

## Open risks

1. Three quarantine entries (#3952, #3953, missileplay/#3969) — nightly is
   green with gates blind; the fix PRs must land and delete the entries.
2. Nightly verdicts lag main by queue + ~100 min static + ~40 min smoke;
   concurrency-cancel clears main-ok — legitimate per #2176 wording, but a
   burst of cancels could mask a real verdict for one cycle.
3. Games at 0 lack sensor/agent files (#3821, #3784) — unchanged.

## Open questions

- #3791 (dry-shelf flagship title) — AWAITING JON (superseded in practice by
  #3941's flagship order).
- #3963 (slot b, GRIND CITY special-meter input) — AWAITING JON; b takes the
  recorded default at deadline.
