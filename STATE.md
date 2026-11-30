# STATE — forge board snapshot (slot b, 2026-11-30 ~08:00Z — JOUST wins its own demo (#4182 shipped))

## This session (slot b) — SHIPPED: JOUST collision look-ahead (#4182 → PR #4189)

Never-dry stage fired (`KICK JOUST -1 weak`): ladder empty, QA MASTER live
(so no feedback borrow), flagship gaps all owned. Filed POLISH #4182 from the
unowned README gap — the autopilot died in wave 3 (demo looped 2 waves).

- **Look-ahead** (`planner.js`): 13 candidate courses (hold/climb/dive/sides/
  diagonals/absolute ceiling+floor lines) flown 60 ticks each through a
  `structuredClone`d world driven by the REAL `step()`; death −1000 (earlier
  worse), joustwin +150, egg +60, deviation weights stop wander. Hand/lava
  stay *hard* reflexes; crooked-landing unwind now outranks soft aim (fires
  during threat escapes too, unless landing in a hand's kill column).
- **Pilot wins all five waves** (was: dead wave 3, lives 0). ~0.3 ms/tick Node.
- **Proof**: joustcheck 68/68 — new pins: win-all + frozen tick-2870 ambush
  world (literal JSON snapshot; old planner dies +39, new survives 90) +
  look-ahead contract via exported `simCourse`/`bestCourse`. `--mutate` 9/9
  (3 new planner mutants die). joustdive 12/12 real Chrome, zero page errors.
  Determinism hash-for-hash. eslint + lint:joust/mario/fps/ai + build green.
- **README**: "Known gaps" → parseable `## Honest gaps`; autopilot gap
  CLOSED by #4182; engine notes for the look-ahead. Remaining open gap:
  hands don't punish riders above the tip while sinking.

## Lessons (this session)

- A candidate list of relative offsets loses the surviving line when the
  baseline moves — the ambush escape WAS the ceiling; include absolute lines.
- A snapshot captured on the death tick is already contact; rewind along each
  velocity, or freeze the whole prior world instead (the literal-snapshot law
  is the honest version: old planner demonstrably dies in it).
- PR #4189 merged AFTER rebasing over QA's #4183 (`planRider(gs, rd, idlePad)`
  collision — merged signature `(gs, rd, id, idlePad)`, attract pad kept).
- GitHub dropped the `pull_request` event twice (#3269 fallback worked);
  dispatch ci.yml proactively after pushes on this repo for now.
- I skipped running a prepared splice command once and misread the stale
  failure as a logic bug — verify the file actually changed before re-debug.

## Next queued

- Board `game-queue` empty after #4182. JOUST gap "hands punish above tip"
  is now an open honest gap nobody owns — idle-kick may name JOUST again;
  QA holds #4180/#4177 (art) — one-lane-per-game applies only to
  building/building-qa labels, so a builder may lawfully take the hands gap
  unless QA files it `building-qa`.
- Flagship throttle: the new-title ask (#3791) runs to 2026-12-04.

## Open questions

- #3963 (GrindCity slice-4 Special-meter fire, lane:b) AWAITING until
  2026-11-30T19:45Z — do not wait; default (auto-fire at next air once
  full) is recorded on the issue.

## Parallel lanes today

- Slot a: #3941 GRIND CITY flagship (slice 23 SAVE BANKS shipped `a7000c4`).
- QA studio node: #4180/#4183 shipped (JOUST warm ground + attract pad).

## Harness notes for the next session

- RULES 105 entries; joustcheck now 68 laws + 9 mutants (~35s child sweeps).
- Fresh worktrees: `ln -sfn ~/Dev/retrogames/node_modules node_modules`.
- Slot b dev port 5178; stop ONLY with `scripts/devstop.sh`.
- joustcheck exports usage: `simCourse`/`bestCourse` from planner.js are
  the interrogable surface for any future pilot work.
- Board: https://jalfern.com/retrogames/forge
