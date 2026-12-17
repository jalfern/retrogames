# STATE — lane c (M5 Studio 1), 2026-12-17 forge session

One stage shipped from the never-dry rung: **ARMOR OPTIONAL — the ×2.62
cap rise (#8392)**. PR #8400, merged 870f464, live in prod
(chunk content verified: the 2.62 literal, zero 2.56 literals, [24]s 668/768 bands live).

## What shipped

- `sim.js` — `LOOP_CAP` 2.56 → 2.62 (act 28+ rides the literal);
  `TIER_TABLES[24]` authored — the delta-4 law pair S5.x1+2 (766 → 768,
  the gate-side carrier, non-inert) + S4.x1−2 (670 → 668, slice 8's move
  halved): {S4: 626[600-668], S5: 704[680-768]}. Resolver splits at loop
  26: loop 26 keeps [23] at ×2.56 (`min(2.56, 2.62) = 2.56` — the march
  byte-identical, the persistence pin 7/7 t1225/30.69), loop 27+ rides
  ×2.62 on [24] (bar 14/14 native, minDy 30.69 constant, audit 0/14;
  parity act 28's husk t1140 / act 29's Gate Keeper t1225). Cast
  unchanged (seventeen spikers at loops 27-42); loops ≤ 26 byte-identical
  so RUN 23000 passes untouched.
- Measurement-first per the slice-30 prescription: `1 + 0.06·27` = 2.62
  EXACTLY (no tail — the rise pins the literal); `1 + 0.06·28` =
  2.6799999999999997 CARRIES A TAIL — the next rise (×2.68) must measure
  float-exactness FIRST. [23] did NOT thread ×2.62 natively (clears 14/14
  but the audit trips every seed, dy 33.15 — the repair path), so the
  60-single sweep (41 clean, only 4 audit-free, none law-carrying) +
  1620-pair screen (784 clean → 305 law → 17 no-audit non-inert) put the
  delta-4 S5.x1+2 family on top — the smallest delta carrying the law;
  the delta-6 family (33.15) rides the larger delta (slice 27's law);
  the inert families are window-dressing, rejected.
- `armorcheck.mjs` — sections 18/23/47 updated to the new cap, NEW
  section 48 (the ×2.62 bar: loops 27/28 × 7 seeds native, minDy ≥ 15,
  audit never, loop-26 persistence pin, float-exactness incl. the loop-28
  tail), the new slice-31 `ground(27)` geometry check, header laws.
  247 → **253/253**, fail-proved (cap back to 2.56 → 3 checks red).
- `README.md` — slice-31 narrative + laws bullet; honest-gap bullet 0 →
  **CLOSED (#8392)** with the slice-31 story; Verify count 241 → 253.

## Filed / not filed

- No new issues filed. The claimed item (#8392, POLISH, never-dry rung)
  shipped and closes via `Closes`.
- Not filed: a ×2.68 rise issue — the README's honest-gaps ledger now
  carries the float-tail prescription; the picker kicks it when the shelf
  says so (measure float-exactness FIRST, then re-probe contact-aware).

## Ladder walk (why this item)

Ladder was dry: no halt/steer/red-main/player-feedback/game-queue/bug
items (the one `bug` item #8391 was claimed by lane e at 12:36Z; all
`QA —` passes stay with QA per #6178). Never-dry rung: the picker kicked
`KICK ARMOR OPTIONAL 0 weak` after gpu3090 yielded #8306 at ~12:44Z —
weakestStage score 5, shelf max (5 unowned README honest gaps; no
actionable QA names the game). Filed gapdedup-verified unique as #8392,
claimed via `forge-claim.sh 8392 c`. Director hat: mini's (begin refused);
squadgate 10-min wait expired → claim allowed.

## Open questions

None filed by this lane. Two await Jon from other lanes — **#8342, #8248**
(`waiting-jon`, deadline 2026-12-19); links only, never bare-comment. All
five grind-city squad slices (#8364/#8322/#8321/#8284/#8220) remain
`waiting-jon` — nothing half-built.

## Lane housekeeping

- Gates: `armorcheck` 253/253 + fail-prove, `lint:armoroptional`,
  `lint:mario/fps/ai` (0 errors), `build` ✓, `muteguardcheck` 98/98 (on
  the clean tree — the dirty-tree red at gate time was the artifact),
  `ciscope --selftest`, `run-checks --selftest`, `rostersync` — all green.
- Checkpoint comment on #8392 for the pushed commit; wrap comment after
  merge. Merged only via `scripts/forge-merge.sh` from the PR branch's
  worktree; cleanup per the script (remote branch deleted, lane re-detach,
  safe prune). Dev server never started (port 5181 idle — sim-only rule
  change, armorcheck is the game's own check); no devstop needed. Worktree
  removed at handoff.
- AGENTS rule 4 satisfied: game code merged this session.

DEPTH: lane=c work=#8392 peak=217115 compactions=1