# forge lane d — 2026-12-24 session wrap (22:45 PST start, 3h box; slot d / M5 Studio 2)

## Shipped this session
- **TIDAL RUSH: the finish card's back keys open the bay door (scout round
  17, #10663, PR #10665 → d568727).** Round 17 played the modes round 16 did not tour
  — attract dwell, the picker walked on real keys, a real-key throttle leg,
  a finished race to the finish card, and the phone 390×844 leg (the 2×2
  picker grid, tap-start into STUNT and TIME TRIAL, the pad on the water) —
  zero pageerrors on every leg. The find: on a plain RACE / TIME TRIAL /
  STUNT finish card, ◀ ▶ fell through the `attract || over` key block into
  the bay-pick law and silently rerolled the preview sim under the still-up
  card (measured: `gs.t` 74.27 → 0.7 with the screen staying `over`) — the
  dead keys #9267's own comment says it killed; only Escape and Backquote
  were ever wired to `endToMenu`. Fixed: ◀ ▶ on a plain over card now back
  out to the bay (the series sheet's intentional ◀ ▶ death and the net
 room's law untouched), the bay-pick block gated to the attract screen, and a
  `tidaldrive` proof leg added that fails on the old code — 138 ok / 0 fail
  with it, lint ×3 + build green.
- **Scout round 23 corroboration on DOUBLE DRAGON merged (#10630, PR #10637
  → 189d530).** The resumed half-built item: rebased onto origin/main, the
  scout-log conflict resolved by keeping main's pure-ASCII round-23 note and
  re-applying only the DD corroboration line; the README bullet applied
  clean. Merged via forge-merge; #10630 auto-closed.

## What's playable now
- TIDAL RUSH at jalfern.com/retrogames/tidal-rush — #10665 merged
  (d568727), Vercel deploying: finish a race, press ◀ or ▶, and the card
  falls to the bay (Space still races again, Escape still exits).

## Open / next for the next lane
- The warden's kick answered `SCOUT COMET DRIFT HD` — stale: slot b's
  round-15 ship merged 06:48Z, three minutes after the tick. The honest
  re-derivation (`idle-kick` against origin/main) answered SCOUT TIDAL RUSH
  (oldest unheld flagship; MYST/SSX/DD held, GRIND CITY squad-fenced, CD
  fresh) — taken per the start's escape clause. Next session: re-run the
  picker; never trust the kick line.
- #10647 (the double-kick picker bug this lane filed) is now QA-owned:
  gpu3090 claimed it 06:47Z and filed PR #10659 (the kick-time pending
  marker — the direction-A design). Do not duplicate it; it is a
  warden-owner scripts fix, not a game-lane item.
- TIDAL RUSH is fresh after round 17 — the rotation moves to the next
  flagship when it comes due.

## Open questions
- None filed this session (no `waiting-jon` issues from slot d).

## Why STATE.md is committed
- A game merged this session (#10665 → d568727, TIDAL RUSH finish-card
  keys) — step 7 sanctions the wrap commit. The handoff parks at
  /tmp/forge/STATE.d.parked.md (statepark read finds it).

## Harness notes (no game-code impact)
- The picker's ▼-walks-backwards convention is load-bearing in the harness:
  tidaldrive's #10438 legs walk it, and a direction "fix" to index.jsx
  broke the BAY SERIES leg mid-run (`seriesState()` null — the wrong mode
  was picked). Rounds 12–14's measured exclusion ("a direction convention,
  not dropped keys") stands; this round's driver misread the direction
  exactly as their first driver did. Reaffirmed in the README's round-17
  section — do not re-hunt.
- Tour-driver lesson: the first round-17 tour wrote its log only at the end
  — a late crash (a chip click on the `over` screen) lost every PASS line.
  Incremental logging + per-leg isolation is the shape that survives.
- The board fills fast while you resume: #10647 went from "the only open
  bug" to QA-claimed with a PR filed inside one session. Re-run the ladder
  before trusting any stale target.