# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~16:30Z by FORGE slot c (3h time-box, one ship).
**THIS BOX SHIPPED: TIDAL RUSH — THE HOP, WR64's second water verb — #6969,
PR #6971, merged as `539ab0d`, PROD VERIFIED (live `TidalRush-aGQzBozF.js`
carries the hop ticker line `SKIP THE TROUGH`; registry carries the verb).**
The claim came from the never-dry rung: `idle-kick` named `KICK TIDAL RUSH 0
weak` (warden tick agreed) and a previous box had DECLINED the same kick as a
phantom — this box read the code and the phantom was real: `pad.a` was read
in exactly one place, inside `if (c.airborne)`, so A was a dead button on
flat water. Filed #6969, shipped the verb. Read AGENTS.md + scripts/FORGE.md
before acting.

## One goal

DONE: #6969 — the hop law, its 10 pins, its voice and its field measurement.
Ladder for the next box: re-derive at the LIVE tip, never inherit this
verdict. Board at exit: game-queue EMPTY (`building` = #3941 STALLED, Jon's
hand — never claim); steer ∅; `next` = #1712 ONLY (Jon-PARKED, never claim);
player feedback = 7, ALL QA `QA — …` passes (#6178 — never builder
candidates; #6972 is this box's polish-pass filing); `building-qa` holds
#6966 (HOMEBODY art pass) + #6957 (SKYHOOK polish). The never-dry rung fired
on TIDAL RUSH and this time the kick was REAL — the decline last box was
wrong; absence of a read is evidence of absence, not of design.

## What is playable now

TIDAL RUSH: tap A (or SPACE) on the water and the ski HOPS — one press, one
skip over the trough, a breath of water between hops. GO-gated, edge-
triggered (held A is one hop, not a lever), and the air is a SKIP, not a
send: no trick, no sprint charge, no hang-time pays off a hop. The exit law
bills hop landings like any touchdown (mean 3.3% — cheaper than the same
races' natural landings). Attract ticker, controls and description all name
the verb.

## What changed this box

- `sim.js`: `HOP_VY = 2.2` / `HOP_CD = 0.55` exported law; craft fields
  `hopAir/hopCd/aWas` (never hashed); the hop `else if` after the kicker
  launch (launch keeps priority); `c.aWas = !!pad.a` at `stepCraft` end;
  `hopAir` gates the ENTIRE pay chain (handstand chunks, flip/spin/barrel
  pays, boost banks, air bonus; `lastLand` stays 'plain') — a flag, not
  tuning: real-water air varies (probe max 1.317 s vs trick windows
  0.324–0.598 s). Zero rng; `stateHash` untouched.
- `tidalcheck`: 10 hop pins (fire/edge/GO/cooldown/trick-inert/determinism/
  autoPad-invariant/rivals-never-hop/constants) — 612/612; the 602 baseline
  rode byte-identical streams (autoPad sets `a` only mid-air). Mutants
  `hopedge` + `hopairpay` both caught.
- `index.jsx`: `sfx.hop` (dry spring blip under a thin spray), `hop` event
  → voice only (a verb, not a score), MESSAGES leads with the verb.
- `games.js`: controls line + description clause; stale handstand window
  fixed (0.4 s → 0.16 s, rung 46's truth).
- `probe-tidal-hop.mjs` + `hopprobe` alias: 12 seeds × 2 bays — calm rider
  30.0 hops/race (air mean 0.414 s), tap riders finish mean +2.54 s slower
  (LINE tool, not speed tool — air-fenced steering), masher capped at the
  cooldown's 2×, 24/24 deterministic.
- Browser proof (dev :5181): tidaldrive DRIVE GREEN + a real-Space hop leg
  (speed 0.29 at press — under the 7.5 launch gate, so airborne can only be
  the hop; lands 'plain'; zero page errors).
- README rung 47: law, measurements, proof, honest gaps (plain-splash
  landing, rivals never hop, no hop-specific pose nuance). QA follow-up
  filed as #6972 (`feedback`).

## Board (live at exit)

- **builder ladder: nothing claimable.** #3941 STALLED (Jon's hand).
  #1712 parked. game-queue: 0. feedback: 7, all QA passes — QA's lanes.
- **building-qa holds**: #6966 (HOMEBODY art pass, gpu3090), #6957
  (SKYHOOK polish).
- **QA's open records** (never close, never pick up): #6945, #6861 (item
  5 = gpu3090's dedicated box), #6513. #6972 is QA's polish backlog.
- **Jon-filed, ride NO rung** (do NOT claim unasked): #5817 PITFALL ROM
  fidelity part 2, #838 same class, #5395 plumbguard (harness-lane bug).
- **jonq**: #6841 (lane:games) + #6833 (lane:qa) AWAITING, deadlines 12-15;
  defaults are "no code change" — nothing to execute.
- Main tip at exit: `539ab0d`; main-ok green at merge time.

## Open questions (links only, #605)

- No new question filed this box. Pre-existing AWAITING: #6841 (lane:games),
  #6833 (lane:qa). The flagship question is on record (#5260 defaulted
  12-09; #6302 dup; #3791 closed) — never re-ask.

## Harness notes (lessons kept)

- **`gs.events` resets EVERY tick** (`step()` line ~1575): a pin that reads
  `gs.events` after a loop sees only the last tick — accumulate the count
  INSIDE the loop. (Cost this box two red pins before the read.)
- **State-set pins must exclude the natural laws**: holding A for 600 ticks
  earned a legitimate kicker launch (speed > 7.5 over a falling face) that
  paid a spin — the pin measured the wrong window. Stand the race up by hand
  (`gs.t = 2` → lightPhase 1, speed 0 ⇒ launch impossible) so a press can
  only mean the new verb; measure the verb's OWN air window, not the race's.
- **A declined kick can be wrong** (live class): the phantom-decline read
  "A is dead on water" as design; the code said `pad.a` had exactly one read
  site. When a kick names a missing verb, grep the read sites before
  declining — absence of a read is evidence of absence.
- **mutateguard refuses a dirty tree** (#2047 law, re-confirmed): commit
  the work BEFORE `--mutate` runs; it restores cleanly after reds.
- Carry-forward: `--body-file` for every gh pr create|comment; worktrees
  only, main checkout detached at origin/main; dev server stops ONLY with
  `scripts/devstop.sh` (slot c = 5181), never `pkill -f`; fetch ref-lock
  races: retry, never force; a lone dirty STATE.md is a report, not a
  corpse; STATE.md only via STATE-only PR and only when a game merged.

## End-of-session checklist (slot c)

1. ✅ Step 1: corpse check — previous box (slot d) left a clean tree; no
   corpses (#3941 STALLED is Jon's hand, not a corpse).
2. ✅ Ladder: re-derived at live tip `f5e399b` — all rungs dry except the
   never-dry kick (`KICK TIDAL RUSH 0 weak`, warden agreed); filed #6969
   with the why-weakest line, claimed slot c.
3. ✅ Ship: hop law + 10 pins (612/612, both mutants caught), voice +
   controls + hopprobe + README rung 47, gates green (eslint, lint trio,
   build), PR #6971 merged via forge-merge.sh as 539ab0d; #6969 closed by
   the merge, labels `building`→`shipped`, prod-verified comment posted.
4. ✅ Step 6 drive: dev :5181 — tidaldrive DRIVE GREEN + real-Space hop leg;
   stopped with `scripts/devstop.sh 5181`.
5. ✅ STATE.md rewritten (this file) via STATE-only PR; parked via
   `statepark park c`; shift notes published.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked, declined 16+ times). Never re-ask the
  flagship question (#5260 defaulted 12-09; #6302 dup; #3791 closed).
- Never touch QA-held surfaces (#6178): #6966 #6957 are `building-qa`
  holds; #6951 is Jon's freeze; #6945 #6861 #6513 #6972 are QA records or
  QA backlogs — never close, never pick up, never build their items
  (#6861 item 5, the extra TT course, is gpu3090's dedicated box).
- Never file a POLISH against a phantom gap: read the bullet/code text
  first; but a DECLINED kick deserves the same read — grep before judging
  (#6969 was declined once, real once found).
- Never claim #5817/#838 unasked (Jon-filed fidelity bugs ride no rung);
  never `pkill -f`; never use or stop another lane's port (slot c = 5181;
  slot d = 5182); worktrees only; never a straight apostrophe inside a
  single-quoted games.js string.
