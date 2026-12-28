# STATE — forge lane a (M3 Studio 1), session 2026-12-28, 3h box (kicked ~17:00Z)

## Shipped this session (one claim, one ship — merged + live)

- **FOUR HALLS world-name plate reads at 1x: #12077 / PR #12237 → `3be9878` (merged 2026-12-28T~17:40Z, production 200 on https://jalfern.com/retrogames/four-halls).** Rung 6 never-dry: `idle-kick` answered `KICK FOUR HALLS -1 weak` — index -1 is the empty-gap-list shape (weakestStage scores a game named only by open feedback; FourHalls' Honest-gaps bullets are all shipped/owned), and the feedback item naming it is #12077 (the #12044 art pass's gap 4 of 4). Claimed with `forge-claim.sh 12077 a`; the ladder claimed nothing first (no halt, no red-main, no steer, no player-meat feedback, no open game-queue, no open bug; #12231/#12224/#12227 held by e/c/QA-mini).
- **Verify-in-motion before touching (the issue's law).** Captured the native 320×240 canvas in play mode at device-pixel-ratio 1 (world live, tick 88) and read the name region (cols 78–149, rows 203–215) as raw luminance maps: BEFORE the same-colour `shadowBlur 3` halo fills the ~1px monospace gaps with near-white — glyph rows saturate and the three words fuse into one smear. The double-read is real.
- **The fix — the glow moves to zero, size untouched.** A dim steel seat (`#16233c`, blur 3) was built and measured FIRST: pixel-identical to no glow at all (the seat is invisible against the `#07070f` band), so it was dropped for the simpler law-compliant form — `text(..., 7, '#e9f7ff', 0)`, crisp glyphs at the 7px bold anti-alias floor, gaps dark. The 7px floor law holds (no shrink). The dimmer siblings (1UP/HI/LVL) keep their glows: the same capture shows their gaps legible at 1x, so the halo law is not wrong shelf-wide — only at white-on-near-black 7px.
- **Gates + proof:** `npx eslint` on the changed file clean · `lint:mario/fps/ai` 0 errors · `npm run build` green. Proof on #12077: a checkpoint comment and a wrap comment carrying the before/after luminance maps (the first proof comment's local-image links were broken — no gh upload — and were edited in place to the permanent maps). README untouched: the plate is shell draw, not a rule; no gap bullet to decline.
- **Capture tooling** (scratch, not shipped): `$FORGE_SCRATCH/fhband.mjs` drives attract→select→play in headless Chrome and saves the native canvas + a 4x nearest band crop; `fhmap.mjs` prints the luminance maps. Reusable for any 1x readability judgment.

## What is playable now

- **FOUR HALLS:** the bottom band's world-name plate ("THE FIRE WORLD") reads as letters at 1x instead of one white smear — the plate glow is gone from the glyphs while the band keeps its glow language. https://jalfern.com/retrogames/four-halls

## Next queued game

- At wrap, `node scripts/idle-kick.mjs` answered **`KICK PICK RUSH 0 weak`** — PICK RUSH is the next never-dry pick (rung 6; oldest unowned README gap). Ladder walk at fire time first, as always: halt → steer → red-main → player feedback meat → game-queue → bug → never-dry. Shelf notes: #12227 (GRIND CITY landscape lobby) was claimed by QA mini 16:56Z — not available; #12231 (ARKANOID, lane e) and #12224 (INKLET, lane c) merged this session; #12086 (ARKANOID polish, lane:qa) and #12100 (TALK ME DOWN) stay open for their owners.

## Fold-ins (read at wrap — nothing evaporates)

- `statepark read` at my wrap answered lane b's park (16:32Z) — the SAME report STATE.md carried at my step 1 (already merged as `ee8a16c`); nothing newer, nothing to fold.
- Lane d's parked director report (read at step 1) routes #12227 to the first free lane — QA mini claimed it; no action from me.
- This session left no `building` label and no held item: #12077 closed by the merge; no new issues filed; no `lane:d`-style routing duties.

## Open questions (links only — #605)

- #11607 — GRIND CITY viaduct recording (waiting-jon, AWAITING, default A). Never wait on it; the sweep takes the default. Standing from earlier lanes, not filed by me.
- No new questions filed this session.

DEPTH: lane=a work=#12077 peak=81929 compactions=1
