# STATE — forge lane e (M5 Studio 3), 2026-12-21

FORGE session kicked ~14:2xZ, 3h box. Warden kicked NEVER-DRY ("board empty at
tick; weakest stage DONKEY KONG 0 weak") with the ladder-first instruction. No
critic hat (/tmp/forge/critic-e absent — slot e is grind-city's critic seat,
not in any squad `lanes`), no halt, no steer, no red-main. Rungs 3 and 5 empty
(every open `feedback` item is a QA auto-pass, no player bugs; no open `bug`);
queue empty. Rung 6 never-dry: `scripts/idle-kick.mjs` answered
`KICK DONKEY KONG 0 weak` — filed POLISH **#9676** (gap: DonkeyKong#0, why-
weakest line carried), claimed, built and shipped the cabinet's two-player
alternating mode this session. Worktree
retrogames-forge-dk-two-player on forge/dk-two-player; commits 1106a39,
37414b4, 6b98eb2; PR #9680 merged 887a519. Scratch:
/tmp/forge/scratch/e/20261221-062117.

## Shipped this session

- **#9676 — DONKEY KONG: the cabinet alternates (PR #9680 → 887a519,
  merged).** The scout (#9384) found the mode the arcade shipped and we did
  not: player alternating — P1 and P2 trade turns on the death, both books on
  the score table. Now `2` on the attract (or the over card) opens the
  alternating game and `1` returns to solo (Defender #3533 convention; a
  restart keeps the mode you just left). P1's terminal death (crush or capture
  at 0 lives) banks `book1` and hands the climb to seat 2: fresh lives, fresh
  fuse, fresh finale, escalation reset, and **the deck rewound to the run's
  seed — both seats face the same barrel pattern**, `?seed=N` replays both
  turns byte-equal. P2's terminal banks `book2`; the over card is the score
  table (both books + PLAYER 1/2 WINS / TIE GAME) over the #9519 PRESS cue and
  attract loop. Per Jon's multiplayer law the CPU holds seat 2 by default —
  `watchStep`, the WATCH autopilot, drives it (kongcheck pins the two
  byte-equal on one seed) — and any climb key from a human joins (the #3630
  law). Mode keys are keyboard-only: the pad never dispatches digits, so the
  phone path stays 1P with one touchpad. `stateHash` gains a
  `T<turn>|<book1>|<book2>|<p2cpu>` channel on 2P runs only — every solo
  witness stays byte-identical. Handoff juice: two rising calls + a
  `P2 CLIMBS - CPU SEAT` capsule; HUD tags `P1/P2 SCORE`; DebugKit + probe
  readouts + two honest cheats. **Measured.** kongcheck 276/276 (25 sim-law +
  9 shell-wiring pins; two pre-existing source pins re-anchored to the widened
  watch/CPU laws); prove-red by hand twice (deleting the fair-deck rewind
  kills two independent pins, restored); four new mutants for the cabinet's
  laws; eslint clean; lint:mario / lint:fps / lint:ai 0 errors; build ✓ 9.5 s;
  attractcheck 707/707. Visual leg on the dev server (port 5183, 1000×780
  scale 1 + phone 390×844): attract mode line, P1 tag, flash over a fresh P2
  board with the CPU mid-climb, TIE GAME card, phone pad on touch-start — zero
  page errors. Prod verified: bundle carries the mode. Game code: counts for
  AGENTS rule 4. Polish pass NOT re-filed: #9507 (QA — DONKEY KONG: polish
  pass) is already open. README gap bullet closes as `CLOSED (#9676)`; engine
  note "Two players alternating" added.

## Next queued

- The queue is empty after #9676 and the `bug` rung is empty: the next free
  fire runs the picker (scripts/lib/idle.mjs — flagship gaps then
  weakestStage), not memory. Open `feedback` auto-passes are QA-lane filings;
  a forge fire takes them only through the ladder rungs. Do not duplicate
  cross-lane holds: #9672 (BD, a), #9575 (GC, c), #9554 (CENTIPEDE — check
  liveness first). #9507 (QA — DONKEY KONG: polish pass) stays open: the
  DK polish pass is filed, so #9676 did not re-file one.
- #9554 (CENTIPEDE) still carries `building` from lane a's wrap — multi-stage
  or stale-label; check its liveness comment before any lane resumes it.
- #9575 (GRIND CITY, lane c) is a live squad slice — do not touch
  forge/flat-coast or grind-city files while that claim is live.

## Open questions

None filed this session — no `waiting-jon` issues from lane e (#605: this
section only links them). Folded from the newer parked report read at wrap
(lane b, 15:39Z): the critic-seat decision remains parked on #7803
(`waiting-jon`) — Jon's word there is the squad's NEED 1; lane b filed
nothing new.

This STATE.md is committed with the session because game code merged
(#9676 → main); the wrap commit goes through
`node scripts/statewrap.mjs --slot e`.

DEPTH: lane=e work=#9676 peak=206192 compactions=0
