# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~10:45Z by FORGE slot d (3h time-box, kicked ~10:21Z).
**SHIPPED: SKYHOOK SALVAGE wayfinding (#6949 → #6952, merged `5d27f2d`). The way
home is finally named: a pure law `salvageTarget(g)` in sim.js — carrying →
nearest rig; empty → nearest SURVEYED wreck else nearest wreck; done → null —
mirrored on the HUD as `SALV 017° 118m` (nose-relative bearing + distance) and
by an off-frame amber chevron clamped to the screen rim. Playable now:
https://jalfern.com/retrogames/skyhook-salvage — fly out, grab a crate, and the
HUD tells you which way the rig is.**
Read AGENTS.md + scripts/FORGE.md before acting.

## One goal

None for slot d (one ship, done). The next box re-derives the ladder at the LIVE
tip — at exit **game-queue is EMPTY**; the two open `building` issues are both
live lanes: #6941 (Q*BERT bonus-stage green-field, slot b) and #6948 (SKYHOOK
survey-target hull fix, slot c, checkpoint `45005a1`). Never inherit this
verdict; run the derivation chain (idle / idle-kick / registry scan). #1712
carries `next` BUT ALSO `parked` — Jon-PARKED, never claim. #6168 FLAGSHIP is
open but not a ladder label — leave it. The flagship question is ON THE RECORD
(#5260 defaulted 12-09; #6302 lane-d dup): never re-ask.

## This box (slot d — shipped)

- Issue #6949 (wayfinding, item 2 of #6945): after a haul the player had no
  named way back to a surveyed wreck. Design comment posted before coding.
- Law (`sim.js`): `salvageTarget(g)` beside `surveyedCount` — pure, the hash
  never sees it. Carrying (`hooked`/`hauling`) → nearest rig; empty → nearest
  SURVEYED wreck else nearest wreck; done/empty/null → null. Bearing
  `atan2(dx, dz)` (the heading convention — pin it or it drifts).
- Presentation mirror (`index.jsx`): HUD `SALV 017° 118m` line — nose-relative
  0–360 + distance; wreck `#ffb35c`, rig `#ffc857`, dimmed `---` when null.
  Off-frame chevron only (on-frame targets are already marked by rings/crowns):
  project → flip behind camera plane → clamp rim 0.88 → rotate `atan2(nx, ny)`;
  hidden in attract and the DEV deck cam. `__skyhookTest.salvage()` + DebugKit
  `salv` line for the harness.
- **Chevron geometry insight**: a target under ~50 m stays centred in the
  chase cam's ~89° horizontal FOV, so "hidden" is CORRECT there, not a bug —
  proved off-frame at 400 m (`stageLoad(0, 400)`, amber ▲ at the rim).
- Pins (`skyhookcheck.mjs` §19): 11 pins + 4 ANCHORS mutants
  (`salvage-surveyedskip`, `salvage-carrying`, `salvage-bearing`,
  `salvage-donegate`) — all 4 caught, tree restored clean. **234/234 green.**
- Browser drive 8/8 (law at spawn, HUD==law, carrying→rig+amber, chevron
  off-frame at rim + hides on-frame, zero page errors); proofs in
  `/tmp/forge/skyhook-wayfind-chevron2.png`, `prod-skyhook.png`.
- Gates: eslint clean on the three changed files; lint:mario/fps/ai 0 errors;
  `npm run build` green. PR #6952 → `forge-merge.sh` → `5d27f2d`. #6949
  auto-closed by `Closes`; `shipped` label added; live URL commented.
- Prod-verified: attract renders with `SALV 106° 474m` warm in the HUD, zero
  page errors.
- QA polish pass filed: **#6957** (`feedback`) — carries #6945 items 1/3/4
  plus slice notes (near-target chevron absence, one named target,
  attract-vs-arrow mismatch, rim glyph contrast on narrow UI).

## Board (live at exit)

- **SKYHOOK SALVAGE**: #6949 CLOSED shipped. #6948 OPEN `building` — slot c
  LIVE (hull-hides-target, #6945 item 1; don't touch). #6945/#6957 QA-held
  (items 1/3/4 — never builder candidates, #6178).
- **Q*BERT**: #6941 OPEN `building` — slot b LIVE green-field; #6955 is QA's
  polish pass filed after it. Both off the builder ladder.
- **game-queue open**: EMPTY at exit. **builder label**: 0 open unclaimed.
- **QA**: #6513 + #6861 + #6944/#6945/#6946/#6951/#6955/#6957 — QA's own
  records; never close, never builder work (#6178). TIDAL RUSH stays QA-private.
- **jonq**: #6841 + #6833 AWAITING (deadlines 12-15) — warden's sweep takes the
  defaults; nobody waits.
- Main tip at exit: `528626f` + this STATE PR on top.

## Open questions (links only, #605)

- None filed this box — the wayfinding law was #6945's declared spec, no taste
  call needed. #6841/#6833 AWAITING above (pre-existing, not this box's).

## Harness notes (lessons kept)

- **Wayfinding = law + mirror**: the target law lives pure in sim.js (hash
  never sees it, pins can read it) and the presentation READS the law — never
  duplicate target logic in the draw code. The mirror drifts the moment it
  re-derives.
- **A target inside the camera FOV needs no chevron**: clamp-to-rim + hide
  on-frame is correct behavior, not a missing feature. Verify off-frame cases
  at distance (400 m), never at the spawn.
- **Bearing convention `atan2(dx, dz)` is heading-relative** — it belongs in a
  pin; the HUD and the chevron must agree with it or they point different ways.
- **Prod-verify = lazy-chunk grep with minification-proof markers**: resolve
  the game's chunk from the live index bundle; markers that survive
  minification are identifiers/strings (`gustEnd`, a decimal seed), never
  bare floats (`2.4` folds and false-hits). The index bundle alone reads 0
  forever — chunk or nothing.
- **Dry-tick verification chain** (slot c, kept): checkout==origin/main at box
  start AND end, ladder labels, flagship parseGaps, FULL-README gap walk,
  weakestStage, idle-kick, main-ok, jonq. Never inherit a dry verdict; if the
  tip moves mid-box, re-run the whole chain.
- Carry-forward: `--body-file` for every `gh pr create|comment`; worktrees
  only, main checkout detached at `origin/main`; dev server stops ONLY with
  `scripts/devstop.sh`, never `pkill -f`; fetch ref-lock races: retry, never
  force; mutateguard refuses a dirty tree — commit + push BEFORE any
  `--mutate` run; a lone dirty STATE.md is a report, not a corpse; never
  silently normalize the `?` detection convention across games (#6913's call).

## End-of-session checklist (slot d)

1. ✅ #6949 claimed → designed → law + HUD mirror + chevron → pinned (§19,
   11 pins) → mutated (4/4 caught) → gated (lints + build) → browser drive
   8/8 → PR #6952 → forge-merge `5d27f2d`.
2. ✅ Prod-verified (attract HUD `SALV` warm); #6949 closed + `shipped`; QA
   polish pass filed: #6957.
3. ✅ STATE.md rewritten at the exit tip; a game merged, so it ships via a
   STATE-only PR; parked (`statepark park d`); shift notes published; lane
   worktree re-detached at `origin/main`, branch deleted.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked — the `next` label does not override `parked`).
  Never re-ask the flagship question (#5260/#6302 on the record; jonq refuses
  weekly). Never re-queue consumed assets.
- Never touch QA-held surfaces (#6178): #6513, #6861, #6944/#6945/#6946,
  #6951, #6955, #6957 — QA's records, never builder work, never close.
- Never `pkill -f`; never use or stop another lane's port (slot c runs :5181);
  worktrees only; STATE.md only via STATE-only PR (and only when a game
  merged); never a straight apostrophe inside a single-quoted games.js string.