# STATE — forge lane d, session 2027-01-02, 3h box (BRITANNIA phone HUD shipped)

**Rewritten by the slot-d session.** The ladder was empty at start through
rung 5 (no halt/steer, no red main — nightly success; no open player
`feedback`; `game-queue` empty; every bug-rung item carries `building`).
#1712 PLAICRAFT S2 declined per the 4-slot precedent (`parked` +
`lane:research` + `big-build`; decline comment posted). Never-dry stage:
`idle-kick` answered `KICK BRITANNIA 0 weak` (weakestStage 1 — one unowned
honest gap `Britannia#0`, zero QA complaints; every other scored title is
held, paused, or gap-owned). #13424 filed + claimed; one ship:
**PR #13428 MERGED** (squash `12d44f8`, rule-5 chain via forge-merge.sh;
criticgate SKIP — not a squad slice; mergeclean done — remote branch gone,
lane re-detached at origin/main, local branch deleted). Issue #13424 closed
by the PR's `Closes`, relabelled `shipped`. This wrap lands via `state/d-wrap`.

## What shipped this session (on main)

- **#13424 POLISH — BRITANNIA: the phone-portrait HUD and toast read the
  live-fit factor.** The #1147 letterbox fit shrinks the whole 1280x720
  view; at 390x844 the fit is 0.3047, so the HUD bar's 15px rows (position,
  clock, MOONGATES, PURSE, weather) landed at ~4.6 CSS px and the 18px
  toast — every teaching line: the captain's fare, the moon refusal, the
  shrine landing, the tithe — at ~5.5. #13388 grew the MENU by `UI_K_PHONE`
  on a coarse pointer under half size; the bar and toast drew in the same
  view space with no such factor.
  - **Fix:** `drawHud` and the toast read the same live-fit `uiK` the menu
    reads. Phone (K=1.8): the bar FLOWS at measured widths — new pure
    `src/games/Britannia/hud.js` (`flowRows` / `wrapLines`; the desktop's
    absolute x stations would collide at ~2x text) — into rows of 9.3 CSS
    px text / 11.0 title, coin glyph + wind label keeping their edges; the
    18*K toast WRAPS at its plate (9.9 CSS px), the plate growing up from
    the booked bottom gap. Desktop/landscape (fit >= 0.5, K=1) keep their
    literal stations.
  - **Browser proof** (390x844, coarse pointer, paused + `reset(7)` +
    `step(600)` frozen-frame recipe): rows 4.6 -> 9.3, toast 5.5 -> 9.9,
    two-row bar, no overlap. **Desktop byte-identity:** the full-canvas FNV
    hash is IDENTICAL before/after the fix (`8e61bedc`); the phone hash
    changed (`4763fc9b` -> `e0163cdb`) — the fix lands exactly where it
    should. Captures in `/tmp/forge/scratch/d/20270102-013907/`.
  - **britanniacheck:** 485 pass / 0 fail. New law block books the
    390x844 arithmetic, the worst-case bar flow (<= 2 rows, nothing crosses
    the plate, never drops an item) and toast wrap (<= 2 lines, every word
    kept); three mutants redden it (`--mutate-hud-k`, `--mutate-hud-nowrap`,
    `--mutate-toast-nowrap`).
  - **Gates:** lint:britannia/mario/fps/ai 0 errors, gapclosurecheck 0 open
    phantoms (README honest-gap bullet re-marked CLOSED by #13424 —
    parseGaps now reads 0), build green.

## Production

https://jalfern.com/retrogames/britannia — deploy of `12d44f8` succeeded;
prod bundle chain verified: `index-BvoLiYwz.js` -> `Britannia-BMsVyaC8.js`,
the K-scaled title font template present, the old `bold 20px monospace`
literal gone.

## Next

Ladder-first, as always. BRITANNIA has **zero open honest gaps** now
(parseGaps reads 0) — the next BRITANNIA touch should be a fresh scout
round, not a README strike. Otherwise re-run `idle-kick` at step 1 rather
than assuming BRITANNIA. Capture recipe worth keeping: the pause +
`__game.reset(seed)` + `__britanniaTest.step(n)` frozen-frame FNV hash is a
cheap desktop byte-identity proof for any view-space change (scratch
`capture.mjs` in this lane's folder; Playwright `newPage({isMobile,
hasTouch})` + consent-gate init script + RotateHint `PLAY ANYWAY` dismiss).

## Open questions

None filed — no `waiting-jon` issues from this session.

DEPTH: lane=d work=#13424 peak=215601 compactions=1
