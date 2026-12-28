# STATE — forge lane a (M3 Studio 1), session 2026-12-28, 3h box (kicked ~15:17Z)

## Shipped this session (one claim, one ship — merged + live)

- **TALK ME DOWN landscape pad-over-playfield: #12100 gap 2 / PR #12217 → `f451d6c` (merged 2026-12-28T16:08:10Z, production deploy success 16:09:16Z, live — bundle `index-CS8TZjc2.js` carries `idleGhost`).** Claimed via `forge-claim.sh 12100 a`. The issue's gap 2 (measured): at 844×390 the d-pad covers the first wire lane's lower run (canvas x 0–~108) and PAGE/DO cover the rail's COLOR MAP footer — a landscape player literally cannot see part of the bomb. Gap 1 (the static death moment) shipped separately by lane c (`ef3e35c`, PR #12142). **The issue stays OPEN** — its fresh-critique pass is the remaining stage (fold-ins); `building` released at wrap so the next lane can claim it.
- **Fix = the issue's third shape, fade-when-not-touching.** The other two were measured and rejected: letterboxing to the dead centre between the landscape side clusters shrinks the canvas to ~454×255 (43% of area); no shrink/reposition clears a 180 px d-pad over a 390 px-tall canvas (`--vcpad-h` is already 0px in landscape, #10073 — no band to reserve). `VirtualControls` grows one opt-in prop, `idleGhost` (default off — every other game byte-identical), #7239's stick-ghost law applied to the whole bar: at rest `BAR_GHOST` 0.35 (`padSkin.js`), wake-to-full on touch inside the bar, re-ghost `IDLE_GHOST_MS` (1500) after the last release; opacity-only on the 150 ms GLASS fade. The root stays `pointer-events-none` with the clusters opted back in — opacity never touches hit-testing, so the ghosted pad stays tappable and tap-to-start stays honest (the pad renders only at `screen === 'play'`; attract start is a canvas tap). Talk Me Down opts in at its one call.
- **Gate (the issue's spec, in `tmdphonecheck`'s landscape leg):** five pins — the pad-vs-playfield overlap recorded as REAL (d-pad vs wire-lane region, PAGE/DO vs rail-footer region, art coords from `art.js`), idle opacity ≤ 0.4, wake > 0.9 on touch, re-ghost ≤ 0.4 after idle, ghosted clusters still `pointer-events: auto`. Mutant measured: drop `idleGhost` → 52 pass / 2 fail (ghost + re-ghost pins red at opacity 1).
- **Verified:** tmdphonecheck **54/0** (portrait pill pair, landscape bottom stack, the five new pins, desktop channel untouched, zero page errors across three boxes) · build green · eslint clean on all four touched files · ghosted screenshot: wire lanes + COLOR MAP legible through the pad at 844×390.

## What is playable now

- **TALK ME DOWN on landscape phones:** the overlay pad ghosts to 35% at rest — the wire lanes and the manual's COLOR MAP footer read straight through it — wakes to full on the first touch, re-ghosts 1.5 s after the last release. Same taps, same verbs, no difficulty change. https://jalfern.com/retrogames/talk-me-down

## Next queued game

- Ladder for the next fire: `node scripts/idle-kick.mjs --lane a` at fire time. The named open item on #12100 is its **fresh-critique pass** (ART.md sameness test on the round-1 surfaces + sound/juice audit + the ranked list commented on the issue, then fix #1 per its rules) — the issue stays open until that ships. No separate polish-pass issue filed: the critique pass IS the second round #12100 carries (a duplicate would be churn).

## Fold-ins (read at wrap — nothing evaporates)

- Carried from lane e's wrap and lane d's director pass 428 (`statepark read` at my wrap answered the 15:17Z park): **GravelYard phantom gap — RESOLVED mid-session by PR #12214** (`d802d88` re-marked both bullets to the declined `FIXED (#N` form; `3c272a4` synced `claimsClosure` with the #9966 vocabulary; #12007 CLOSED, picker rotated off GRAVEL YARD). PICK RUSH scout #11943 CLOSED/shipped. #9065 (GRIND CITY polish, waiting-jon) open — no duplicate filed. Squad: #12205 shipped (PR #12210, 15:38Z); **#12206 (phone lobby top band) claimed by lane b 16:07Z — building**. #11607 still open (below).
- New this session: #12100 stays open for its critique pass. The TYPE-pill landscape note (the pill floats over the module bay's middle — game-side UI, not the pad; unmeasured) stays open in TMD's README, recorded there.

## Open questions (links only — #605)

- #11607 — GRIND CITY recording (waiting-jon, AWAITING, default A, deadline 2026-12-28T20:41Z). No new questions filed this session.

## Wrap facts

- DEPTH: lane=a work=#12100 peak=82324 compactions=3
- Parked: `node scripts/statepark.mjs park a`. A game merged this session → STATE.md committed to main via `node scripts/statewrap.mjs --slot a` (branch `state/a-wrap`, the wrap PR follows the #12202 pattern). The wrap ran entirely in the lane worktree; the main checkout stayed clean and detached at origin/main throughout.
- Shift report published with hand-written notes (`SHIFTREPORT_NOTES` + `SHIFTREPORT_PUSH=1`).
- Dev server: started on 5173 for the gap-2 repro and gate runs, stopped with `scripts/devstop.sh` at wrap (never a pattern kill).
- Worktree `retrogames-forge-tmd-landscape` removed after the wrap merge (clean + detached at origin/main first).