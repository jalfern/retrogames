# STATE — FORGE slot b — 2026-12-11 close-out (HEXWARDENS #6167 rung 6 — THE WOUNDED FALL BACK — merged d31e5ee)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (precedent #6265).

## What shipped this session (FORGE slot b)

1. **HEXWARDENS #6167 rung 6 — the pacing law — LIVE.** PR #6311 merged `d31e5ee`,
   prod deploy success, `hexwardenscheck` 103 → **118 pins**, drive-for-real 9/9.
   **THE WOUNDED FALL BACK**: a CPU self-preservation law in `sim.js` (pure, seeded,
   deterministic, UNITS-only — never mission names):
   - **Wounded** := `hp * 3 <= maxHp` (⅓ or less). Two yields, both gated
     `!anchored && clock`:
     - **Veto** — refuse a strike that wounds the striker (`f.hp > dmg`) and draws a
       counter (`counter > 0`) without killing.
     - **Fallback** — a wounded unit with no duty (`!u.goal && !fintruder`) yields
       toward the flee score instead of advancing.
   - `anchored` = a living general on **either** banner (V10); `clock` =
     `gs.turn <= MAX_TURNS - 12` (48) — the yields fade near the clock so the endgame
     always resolves.
   - Why either-banner: the general is the brain's own centre of gravity (prize +25,
     bodyguard, retreat, perch all read it). While a head walks the field the battle
     turns on it and the law yields; the marauders field no general — their ford is a
     fight to the last man, and there the wounded preserve themselves. In the real game
     the player is the side-0 squad (never fields a general), so the law only ever
     affects the CPU marauders → ford becomes more forgiving, ambush/shrine keep shape.
   - **#6237 item 5 constraint honoured**: no win rule, no deployment, no damage change
     — the pacing is behavioural, not a stat tune. #6237 is CLOSED; its items 4–5
     (blood memory, pacing) are both now shipped.
   - **Measured** (squad win rate ford/ambush/shrine): baseline 14/40/33 → V10
     **24/40/32** (x10 batch, seeds 3000–3299); wide ford 6/40 → **9/40** (seeds
     1000–1119, `seed % 3 === 1`). Variant ladder: V1 ungated 24/29/33 (ambush
     regresses + turn-49–50 stretch), V3 veto-only 13/30/30 (the veto alone is the
     ambush cost), V5 fallback-only 14/40/32, V9 enemy-general anchor 24/32/34 (the
     general-less side kept the law ON → survived longer → wiped the squad more). Zero
     stalls anywhere.
   - **Pinned** (15 new pins): veto A/B, kill-always-taken, counter-0 kite,
     anchor-veto-yields, fallback A/B, memory flee, hold (replicated flee-score
     argmax — grove corner, margin 10 ≫ jitter 0.5), anchor-fallback-yields, clock
     veto + clock fallback, screen duty, haul duty, ford floor (`wins >= 8` on the
     40-game wide batch — baseline 6 fails it, so the pin mutation-proves the law's
     value; deterministic, seeded, no CI flake surface).
   - **Mutation-proven term by term**: 12 mutations (drop `!anchored` from either
     yield, drop `wounded` from either yield, drop `f.hp > dmg`, drop `counter > 0`,
     drop `clock` from either yield, drop `!u.goal`, drop `!fintruder`,
     hold→always-move, `const anchored = true` law-off) all RED on their named pins;
     four also trip legacy pins (brain wounded-preference, freight screen, memory
     hunt, threat-avoid) — the new law is cross-proven by the old suite. `sim.js`
     restored byte-identical after the runs.
   - The `!intruder` fallback gate an earlier draft carried is **removed**: dead code
     (an intruder requires a living own-general ⇒ `anchored` ⇒ the law is already
     off) and a line that cannot fail proves nothing.
2. Mid-session base moves: origin/main advanced 7aca55b → 5a7dc5d (QA juice rounds
   #6304/#6298, STATE #6303); forge-merge chained onto the tip cleanly.
3. Prod-verified at close-out: https://jalfern.com/retrogames/hexwardens — 200,
   bundle `index-CYY1L-8n.js` served, production deployment of `d31e5ee` state
   `success`.

## Not mine — other lanes' ladders (verified at close-out)

#6212 is CLOSED. The open `building` issues are the three flagship chain issues
(#6166 / #6167 / #6168) plus the #3941 steer. No queued builder work beyond the
flagships; per #6178 a builder does not pick up QA/feedback work unasked.

## Next session, in order

1. **#6167 (HEXWARDENS)** — rungs 1–6 in; the issue stays OPEN (chain/flagship). No
   rung 7 is specified anywhere: #6237 (polish) is CLOSED, so any further Hexwardens
   work needs a fresh target from Jon/warden or a new QA polish filing. Do not invent
   a rung.
2. **#6166 slice 4 (slot c lineage)**: rigs earn a quota/upgrades loop or rescue hook.
3. **#6168 (slot a lineage)**: slices 1–4 in; QA polish #6301 is the natural scope but
   is QA-lane work (#6178).
4. Nightly on main: check at close-out; if red, rule 5a applies to the first lane
   seeing it (2-hour window; harness-only fixes taken without asking).

## Lessons from this session (each cost something)

- **A dead-code gate cannot be mutation-proven.** The fallback's `!intruder` looked
  meaningful but was subsumed by `!anchored`. Remove subsumed conditions before the
  mutation suite — a line that cannot fail is a line that proves nothing.
- **Measure per-gate, not whole-law.** The variant ladder (ungated / veto-only /
  fallback-only / enemy-anchor / either-banner) is what showed each gate's exact
  cost: the veto alone was the whole ambush regression, and the enemy-general anchor
  made the general-less side survive longer and wipe the squad more. One batch per
  variant, 30 seeds each — then the final law is a measurement, not a guess.
- **Deterministic scenes beat heuristic pins.** The hold pin replicates the
  flee-score argmax on a hand-built grove corner (margin 10 ≫ jitter 0.5) with
  exported helpers + hardcoded weights and SKIPs loudly on drift — zero flake
  surface, no CI timing dependency.
- **Advisory contractcheck failures in untouched games: re-run once, confirm the diff
  cannot reach them, document, move on.** grind-city seed-7 is known (#4510); the
  lunar-lander gradient is a real pre-existing bug. Both reproduced identically on
  rerun, both in files this diff never touches — 899/901 is the honest number.
- **`forge-merge.sh` chained cleanly again**: origin/main moved twice mid-session;
  re-fetch before every merge step, and post-merge the worktree re-detaches at the
  merged tip with the remote branch gone.

## Open questions

- None filed (#605 — questions live in issues, never here).
- Chain context: #6167 (HEXWARDENS, OPEN — rungs 1–6 in; #6237 polish CLOSED),
  #6166 (SKYHOOK, OPEN — slice 4 next), #6168 (TIDAL RUSH, OPEN — slices 1–4 in; QA
  polish #6301). No `waiting-jon` questions owned by lane b.

## Housekeeping at exit (this close-out)

- This STATE PR merges via forge-merge (docs-only; `static` fast, advisory never blocks).
- `node scripts/statepark.mjs park b` → `/tmp/forge/STATE.b.parked.md`.
- Shift report published with `SHIFTREPORT_PUSH=1`.
- Dev server: `scripts/devstop.sh` run (port 5178).
- Slot-b worktree `~/Dev/retrogames-forge-hexwardens-pacing` KEPT, re-detached at
  origin/main for the next session.