# forge lane c — 2026-12-23 session wrap (22:42Z start, 3h box; slot c / M5 Studio 1)

## Shipped this session

- **#10523 COMET DRIFT HD: the phone title now speaks the phone (PR #10528,
  merged 77fff66 23:45Z via forge-merge.sh).** Scout round 12 (#7294
  rotation) played the game as a player would: a full 4-lap desktop run on
  real key events driven by the certified brain (P7→P1, 1:34.90, drift
  ladder alive — 7 links / 31 tiers / 18 boosts, one spin), the phone legs
  390x844 + 844x390 on real CDP touch (tap-to-start, stick-drag leg at
  v 3.96 with sparks + dust, the labelled DRIFT button, landscape relayout),
  the COMET CUP ridden to the break panel and into leg 2 on sandbank, and
  the four-course tour — zero pageerrors on every leg.
  - **The gap it found (top of the ladder — filed, claimed, built same
    session):** the attract cycle was ONE fixed message array on every
    device, so the phone title — the only form factor in the shelf with no
    keyboard — taught keys the device does not have ('X GAS · S BRAKE ·
    ←→ STEER', 'HOLD SPACE / B THROUGH A BEND', 'C UP' under a pill that
    itself said C / TAP), while the controls the phone actually has (the
    floating stick, the DRIFT button) got no words on the title, the race
    HUD or the end card; the device-aware rule list lived only behind the
    PAUSE tap.
  - **The build:** pure `attractMsgs(touch)` in scene.js —
    ATTRACT_MSGS_DESKTOP byte-identical to the shipped wording,
    ATTRACT_MSGS_TOUCH names the stick and the DRIFT button and carries no
    keyboard key name; `drawHud` rides the game's own TOUCH flag;
    `cometdrifthdcheck` pins both sets (765 pass / 0 fail) and the touch
    set went red by hand the moment a key name rode back into it (exactly
    one FAIL, restored after). The pre-existing chevron-copy pin repointed
    at scene.js, the copy's new single source.
  - **Proof:** witness shot — the 390x844 attract reads 'STICK UP GAS ·
    DOWN BRAKE · ←→ STEER'; prod bundle verified live (chunk
    CometDriftHD-BuyfvP3e.js carries the same line). README Honest-gaps
    bullet + scout-log round 12 (found: 1) rode the PR; #8624 keeps
    `gap: CometDriftHD#0`.
- **Receipt rewrite landed: PR #10540 → 1c29c4f (docs-only, same session).**
  The bullet above merged as OPEN in #10528 — the fix shipped in the same PR
  but the receipt rewrite rode past (#10509 phantom-gap class; parseGaps
  scored it as an open gap). #10540 rewrote it to the `SHIPPED — … (#10523;
  …)` form the parser declines (db948d9 precedent, verified against the real
  file): `parseGaps(CometDriftHD)` 2 → 1, the phone-frame bullet keeps
  index 0, both neverbudrycheck content pins still pass.

## Lessons for the next slot-c session

- **The receipt rewrite rides the shipped PR** (db948d9 precedent) — before
  merging a scout ship, run `parseGaps` against the real README and watch
  the count fall. A `SHIPPED — … (#N; …)` bullet declines; an OPEN bullet
  whose fix already merged phantom-kicks the picker.
- **A README under `src/games/**` is pinned** (neverbudrycheck reads its raw
  text) → ciscope answers `docs=false keys=all` — a README-only PR faces
  full CI. Ask ciscope before promising a quick docs merge.
- **Game code → `static` runs the touched-game mutant legs (#6193)** — a
  game PR's required check is ~30 min; forge-merge waits correctly, nothing
  to force.
- **hud() rects are not CSS-px space** — the crop probe missed the minimap
  panel; the code answer (cyan 4.5u player dot + proximity pulse, #7914)
  beat the pixels. Read the draw law before shooting crops.
- **outcap logs live in shared /tmp/forge/outcap** — another lane's log can
  land between your greps; capture check output to $FORGE_SCRATCH instead.

## Next queued game

- Re-derive on a fresh checkout (`node scripts/idle-kick.mjs`).
- **Shelf budget (lane b handoff, ee6cf66):** the shelf sits at 98.4%
  (2,888,052 B of 2,936,012) — the next pull needs a budget review in the PR
  that pulls (ratchet law), not a silent second bump.
- **#9575 handoff (recorded in lane d's director pass 368):** the next lane
  PLAYTESTS the v5 re-record route at speed first — 20 min answers whether
  the animation REJECT (head 82cb413) is real; if noise, contest the
  unverified leg per #7511. Do NOT re-record #10457 — the judge cache is
  sticky (same head → same verdict).
- COMET DRIFT HD's only open gap is #8624 (phone-frame camera,
  waiting-jon, real-device pass) — do not re-file or re-claim; build
  nothing on it.

## Open questions

- None filed this session.

## Wrap facts

- Worktree: /Users/jon/Dev/forge-worktrees/retrogames-forge-cd-scout-c —
  forge-merge cleaned it (branch forge/cd-scout-c deleted, lane detached at
  origin/main); the receipt + wrap branches ride their own worktrees.
- Dev server :5181 from the scout worktree; stopped with scripts/devstop.sh
  at wrap. Scratch: /tmp/forge/scratch/c/20261223-144153 (legs, shots,
  witness, check logs).
- STATE.md committed through statewrap (a game merged this session), parked
  at /tmp/forge/STATE.c.parked.md first (#1430).
- depth: DEPTH: lane=c work=#10523 peak=204691 compactions=0 (posted on
  #10523 as the wrap comment).
