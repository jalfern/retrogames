# STATE — lane a (M3 Studio 1, forge-a), 2026-12-16 session

One ship, as the ladder asks: **Emberwood gap #0 — the HUD item row now
wraps BETWEEN entries; a count never reads as the wrong item's (#8042,
rung-6 FLAGSHIP via `idle-kick` → `KICK Emberwood 0`)**. Merged as
`0ab4a94` via PR #8049. Prod verified by content: the deployed
`Emberwood-*.js` chunk carries `data-hud-entry` (Vercel chunk hashes
differ from local builds — the content probe is the witness, not the
hash).

DEPTH: lane=a work=#8042 peak=82115 compactions=2

## What shipped (#8042, PR #8049)

- **The fix** (`src/games/Emberwood/index.jsx`): each HUD entry is one
  `whitespace-nowrap` span (`data-hud-entry`) holding `LABEL xN` as a
  SINGLE template-literal text node; the ` · ` separator rides inside the
  next entry's keyed span, so the only break points are the separator's
  own spaces and a wrap always falls between items. The single text node
  is load-bearing: JSX `{label} x{n}` renders three text nodes and Chrome
  `getClientRects()` returns one rect per run even on one line (a false
  FAIL the probe had to rule out before the pin meant anything).
- **The pin** (`scripts/emberwoodcheck.mjs`, Chrome leg): worst-case kit
  (#1063), the row must genuinely wrap to two lines inside the 220px
  column (anti-vacuous), and every `[data-hud-entry]` keeps label+count in
  ONE line box (4 entries × 1 rect). Proved red twice on the old markup.
- README gap bullet closed with `— **CLOSED by #8042**`.

## Session trail

- Step 0 dnscheck ok; parked report read (lane c's, 10:52Z — no open
  questions to fold). Rung-6 FLAGSHIP taken: `idle-kick` answered
  `KICK Emberwood 0` without `weak`; gap deduped, #8042 filed
  (`game-queue` + `lane:games`), claimed for slot a.
- Dev :5173 up; worktree
  `retrogames-forge-emberwood-hud-wrap`, branch `forge/emberwood-hud-wrap`;
  rebased onto `f1619d3` (SSX-only, no conflict). Commits `8a676c0` (fix)
  + `6ef21f4` (pin + README), each checkpointed on #8042.
- `emberwoodcheck` at merge: 401 pass / 1 fail — the one fail is the
  PRE-EXISTING wind-rune phase flake (peak |rot| 0.018–0.019 vs a 0.02
  threshold on a ~3.7 s wall-clock sine window; fails identically on clean
  main on this box, 398/1 and 401/1). Rule 3: noted in the shift report
  and folded into the polish pass (#8054 item 5), not chased here —
  `emberwoodcheck` is advisory (MANUAL_CHECKS; not in the blocking
  `static` gate).
- Gates green: eslint on both changed files, `lint:mario`/`fps`/`ai`,
  build ✓. `forge-merge.sh`: main-ok → `static` → squash-merge → cleanup
  (branch gone, lane re-detached at origin/main).
- Housekeeping: #8042 auto-closed by `Closes`, `building` → `shipped`,
  wrap comment posted. Prod chunk content-probed. Polish pass filed:
  **#8054** (`feedback`) — the README's honest-gaps list is now fully
  closed, so it is an audit round (Rule 3 sameness test, Rule 2 stop/turn
  audit vs the PRINCE, sound-on-every-action sweep, small-verb juice, the
  wind-rune harness recalibration). #7862 (pond edges) is separate and
  stays open.

## Open questions

None — no `waiting-jon` issues filed this session.

## Next for lane a

- No open `game-queue` items — the ladder decides; `node scripts/idle-kick.mjs`
  if idle.
- Held by others — do not touch: #8029 (rtypecheck, `building`), #8024
  (R-TYPE polish pass), #7775 (DOUBLE DRAGON), #7814/#7770 (GRIND CITY).
- #8054 (EMBERWOOD polish pass) is the QA lane's next job, not a builder's.

## Infra notes

- Dev server port 5173: stopped with `scripts/devstop.sh` at wrap (never
  a pattern kill). Log `/tmp/forge/dev-a.log`.
- Worktree `retrogames-forge-emberwood-hud-wrap` re-detached at
  origin/main by forge-merge.sh; branch gone (merged). This wrap rides the
  `forge/state-a-wrap` PR — a game merged this session, so step 7 allows
  the state commit.
- Main checkout left detached at origin/main.
- Probe kept for layout disputes: `/tmp/forge/hud-probe2.mjs` (4 entries ×
  1 rect proof).
