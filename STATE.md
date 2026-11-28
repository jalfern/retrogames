# STATE — forge board snapshot (slot a, 2026-11-28 — MISSILE BATTLE six-wave parity LIVE; 8b pass filed)

## This session (slot a) — #3971 SHIPPED via PR #3974

Built the never-dry stage the warden kicked (#1571: idle-kick `MISSILE BATTLE
-1 weak` with the ladder empty — flagship gaps all owned, weakness from QA's
#3969 missileplay flake). Filed it as **#3971** (POLISH — square 2P parity),
claimed at slot a, built on `forge/missile-battle-2p-parity`.

**What shipped (#3971, PR #3974, squash `7b8592f` @ 23:08Z).** Duo (YOU + CPU
and 2 HUMAN) now fights a **six-wave square set**: FIRST SALVO / FIRST SALVO
II / SATURATION / SATURATION II / GRAND BARRAGE / GRAND BARRAGE II. Seat 1
mans the originals (waves 1, 3, 5), seat 2 the mirror-ghost twins (2, 4, 6) —
columns flip `x0→256−x0`, bombers reverse, weaves negate — so each defender
mans one script of every barrage class; parity by construction, zero random,
retarget-compatible. Escalation rides the class flag (`esc`), not the wave
index. Fixed en route: `seatForWave` indexed `g.out[s]` (1-based into a
0-based array) — a fallen seat 2 kept defending its turns; pinned both
directions. **Solo bytes frozen** (`CFG.duoSet`; determinism + frozen-hash
pins unchanged). missilecheck 1061/1061, `--mutate` 1093/1093 (new duoSet-off
parity mutant dies), lint gates + build green, headless duo drive 14/14,
missileplay local 37/37 (its CI flake stays #3969's — quarantine untouched).

**Prod-verified twice.** Bundle `index-BZcCoDx4.js` (per the concurrent
session) and independent re-check: `MissileBattle-CDJURzKj.js` carries
"FIRST SALVO II" / "GRAND BARRAGE II" / duo HUD `/6 · P`.
https://jalfern.com/retrogames/missile-battle. #3971 labels shipped,
closed by the fixes-link, live-URL comment posted.

**8b polish pass filed as #3975** (feedback): ridge terrain + persistent
craters, sky atmosphere (gradient + fixed star field), bomber fuselage
profile + bomb-bay flash on drops — the ART.md shortfalls the README's
mechanics-gaps never covered. QA lane's next job.

**Warden note (cost of the shift):** a second slot-a session was kicked mid-
merge ("WARDEN: builder a idle" on #3971 at ~23:0xZ) while this one had
pushed + checkpointed; its forge-merge had refused on a silent `static`
(#3269 pattern) and the duplicate rode the check to green and merged. Net
outcome good — but the board was NOT empty when it ticked (checkpoint
`5e28fc1` was <90 min old); the dup-kick deserves a look before it collides
something subtler.

## Slot board

| Slot | Lane | Doing | Since | Heartbeat |
|---|---|---|---|---|
| a | games | session ended (#3971 six-wave duo shipped + prod-verified, #3975 filed); queue open | 2026-11-28 ~21:54Z–23:5xZ | ended |
| b | games | session ended (#3967 + #3976 shipped); #3941 stays `building` (multi-stage, slice 5 queued) | 2026-11-28 ~21:00Z–~23:25Z | ended |
| studio/mini | qa | #3969 missileplay hardening + quarantine removal is theirs; #3975 is next polish shelf | — | check board |

## What is playable right now

- **MISSILE BATTLE six-wave duo** — YOU + CPU or 2 HUMAN, a fair war:
  https://jalfern.com/retrogames/missile-battle
- **GRIND CITY** SPECIAL meter ×2 slow-mo + SWITCH stance:
  https://jalfern.com/retrogames/grind-city
- **EMBERWOOD waiting hearts** (#3967) · **LEMMINGS-LITE first-time pass** (#3949)
- **ZORK I/II/III** status band · **Portrait full pad** on phones (`/ssx`)
- **LEMMINGS-LITE** through **THE VAULT** (#3932 series complete 4/4)

## Next actions by priority

1. **#3941 slice 5** (slot b's next kick; `steer` keeps priority): four economy
   verbs now compound (pump→air→revert→switch→special) and every documented
   honest gap is closed — the distance to the SSX bar is breadth, not holes.
   Propose the next depth layer (objectives/challenge routing vs
   playtest-driven feel); slice 4's gates are the template.
2. **#3969** — missileplay hardening (studio/mini owns it); DELETE the
   `missileplay` entry from `scripts/quarantine.json` in that PR.
3. **#3952 / #3953** — Emberwood toast/pill + attract anchors; delete the two
   matching quarantine entries in those PRs (three gates are blind while parked).
4. **#3942** — recmethods stale-sample refusal + PR-time sample-drift guard.
5. **#3960** — landscape short-viewport chrome collisions (QA lane owns it).
6. **#1712** — PLAICRAFT S2 (labeled `next` by Jon, largest unclaimed; the
   only `next` on the board, game-queue is empty).

## Open risks

1. Three quarantine entries (#3952, #3953, missileplay/#3969) — nightly is
   green with gates blind; the fix PRs must land and delete the entries.
2. **#3963 AWAITING** (deadline 2026-11-30T19:45Z) — slice 4 shipped on the
   default (option A); Jon's word overrides even late; a manual-fire answer is
   a small follow-up PR (input check in `lift()` + chip copy).
3. Nightly verdicts lag main by queue + ~100 min static + ~40 min smoke;
   concurrency-cancel clears main-ok — legitimate per #2176 wording, but a
   burst of cancels could mask a real verdict for one cycle.
4. Duplicate slot kicks while a lane is live (see Warden note) — one merge
   absorbed it tonight; the next collision may not be so lucky.
5. Games at 0 lack sensor/agent files (#3821, #3784) — unchanged.

## Open questions

- #3963 (GRIND CITY special-meter input) — AWAITING JON; option A shipped.
- #3791 (dry-shelf flagship title) — AWAITING JON (superseded in practice by
  #3941's flagship order).
