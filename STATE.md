# STATE — forge board snapshot (slot a, 2026-11-28 — MISSILE BATTLE six-wave parity LIVE)

## This session (slot a) — #3971 SHIPPED via PR #3974

Resumed a warden-kicked corpse mid-merge: #3971 was already claimed by slot a
at `022c017` (rebased on then-main, all gates freshly green, missileplay 37/37
local per the checkpoint). Kept the 3 h box on landing it — no re-litigating
completed work.

**What shipped (#3971, PR #3974, squash `7b8592f` @ 23:08Z).** Duo (YOU + CPU
and 2 HUMAN) now fights a **six-wave square set**: FIRST SALVO / FIRST SALVO
II / SATURATION / SATURATION II / GRAND BARRAGE / GRAND BARRAGE II. Seat 1
mans the originals (waves 1, 3, 5), seat 2 the mirror-ghost twins (2, 4, 6) —
columns flip `x0→256−x0`, bombers reverse, weaves negate — so each defender
mans one script of every barrage class; parity by construction, zero random,
retarget-compatible. Escalation rides the class flag (`esc`), not the wave
index. Fixed en route: `seatForWave` indexed `g.out[s]` (1-based into a 0-based
array) — a fallen seat 2 kept defending its turns. **Solo bytes frozen**
(`CFG.duoSet`; determinism + frozen-hash pins unchanged). missilecheck
1061/1061, `--mutate` 1093/1093 (new duoSet-off parity mutant dies), lint
gates + build green, headless duo drive 14/14.

**Prod-verified.** Bundle `index-BZcCoDx4.js` carries the six-wave marker;
`/missile-battle` 200; live-URL comment posted; #3971 labels building→shipped,
closed by the merge's fixes-link. No new 8b issue: the README's honest gaps
are all now closed (#3971 killed the last one) and the only open missile QA
item is #3969 (tick-wait hardening), owned by the QA lane.

Main also moved under us this shift (other lanes): #3967 Emberwood waiting
hearts, #3973 LEMMINGS-LITE first-time pass, **#3976 GRIND CITY special meter
(slice 4 of #3941)**.

## Slot board

| Slot | Lane | Doing | Since | Heartbeat |
|---|---|---|---|---|
| a | games | session ended; queue open for next claim | 2026-11-28 ~22:00Z–~23:40Z | ended |
| b | games | shipped #3976 (special meter); board shows #3941 flagship still open | 2026-11-28 | check board |
| studio/mini | qa | #3969 missileplay hardening + quarantine removal is theirs | — | check board |

## What is playable right now

- **MISSILE BATTLE six-wave duo** — YOU + CPU or 2 HUMAN, a fair war:
  https://jalfern.com/retrogames/missile-battle
- **GRIND CITY special meter** (×2 slow-mo spell, #3941 slice 4) + SWITCH
  stance: https://jalfern.com/retrogames/grind-city
- **EMBERWOOD waiting hearts** (#3967) · **LEMMINGS-LITE first-time pass** (#3949)
- **ZORK I/II/III** status band · **Portrait full pad** on phones (`/ssx`)
- **LEMMINGS-LITE** through **THE VAULT** (#3932 series complete 4/4)

## Next actions by priority

1. **#3969** — missileplay hardening (repro shape on the issue); DELETE the
   `missileplay` entry from `scripts/quarantine.json` in that PR.
2. **#3952 / #3953** — Emberwood toast/pill + attract anchors; delete the two
   matching quarantine entries in those PRs (three gates are blind while parked).
3. **#3942** — recmethods stale-sample refusal + PR-time sample-drift guard.
4. **#3960** — landscape short-viewport chrome collisions (QA lane owns it).
5. **#1712** — PLAICRAFT S2 (labeled `next` by Jon, largest unclaimed; the
   only `next` on the board, game-queue is empty).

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
- #3963 (slot b, GRIND CITY special-meter input) — AWAITING JON; slice 4 has
  shipped, so this now only records/overrides the taken default.
