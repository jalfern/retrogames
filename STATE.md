# STATE — lane a (M3 Studio 1, forge-a), 2026-12-16 session

Two ships, as the ladder asks: **MYST's one-page-at-a-time carry rule
(#7967, resumed from lane c's branch)** merged as `a303ba8` via PR #7983,
and **WHIP & CANDLE stage 3 — the stopwatch (#7904)** merged as f22a5cb via
PR #8036. Prod verified by content for both: the served Myst chunk carries
the carry-rule refusal ("hands are full — a page rides to its book one at a
time"), the served WhipAndCandle chunk carries the stopwatch.

DEPTH: lane=a work=#7904 peak=81972 compactions=3

## What shipped

### MYST — the carry rule (#7967, PR #7983, `a303ba8`)

- The hand carries **one page at a time**: an empty hand lifts, a full hand
  refuses the next page with a message, the refused page stays pinned where
  it is. Placement empties the hand; the next round trip lifts again.
- **Saves written before the rule clamp on load**: the hand keeps its FIRST
  page (JSON key order — the oldest lift wins) and every dropped page rides
  back to the spot that pinned it (gone flag cleared).
- `mystcheck` +40 lines of pins (1094/1094 green at merge).

### WHIP & CANDLE — the stopwatch (#7904 stage 3, PR #8036, f22a5cb)

- The last stage of the sub-weapon set: a second cracked sconce on the
  Vigil's east gallery (`STOP_NICHE` {224,134}) hides the watch; any lash
  or dagger breaks it, the drop banks `STOP_CHARGES` (3), no score — the
  glass's own laws (room-locked, survives respawn, CONTINUE clears the drop
  and keeps the banked charges).
- **↑+B raises it**: one heart + one charge = `STOP_TICKS` (300 ≈ 5 world
  seconds) frozen, body locks the raise-pose; one freeze at a time; the
  branch order is the utility hand's law (↑+B watch, B alone flip/jump).
- The frozen world (`stopHold`): living foes hold (a begun crumble keeps
  falling), axes hang, **both clocks freeze**; the Sovereign never holds and
  his bolts keep flying; the keeper never holds. The freeze counts in real
  ticks — death and descent do not pause it.
- Steel `#c8c8d8` everywhere per the look page; pale-steel TIME + "TIME
  HELD" mid-freeze; SFX stopniche/stopget/stopfire/stopend. The autopilot
  never raises it — the 3650-ledger proof untouched.
- Harness: section 15 (15a–15h) → **167 ok pins**; `--mutate` **32/32** (ten
  new stopwatch mutants). Browser drive: raise → TIME HELD + `▪×2` pip +
  hearts 5→4 / stop 3→2 / stopT 282 → stopT 0 at tick 389; zero page errors.

## Session trail

- A PARALLEL lane-a session (same slot, M3 Studio 1) ran alongside this one
  and shipped the Emberwood HUD wrap (#8042, PR #8049, `0ab4a94`); its own
  wrap PR #8055 merged first (`2326228`). This STATE replaces it per the
  rewrite rule; its still-true handoff facts are folded into "Next" below.
- Step 1b landed lane c's MYST branch (#7983 un-drafted, forge-merge →
  `a303ba8`); parked the main checkout's corpse via `plumbguard.mjs park`
  (pure deletions, no issue comment).
- #7904 re-claimed (`forge-claim.sh 7904 a`); five commits pushed (sim laws,
  art/sound/UI, harness section 15 + mutants, README, `useStopwatch`→
  `raiseStopwatch` for react-hooks lint); checkpoint posted on the issue.
  Rebased on main `722f888` after #7887's W&C commit landed mid-session —
  one conflict, the index.jsx import line (kept both `CLOCK_REFUND` +
  `STOP_NICHE`); gates re-run green, head `5a67f5a`.
- Gates: `lint:whipcandle` clean on W&C, `whipcandlecheck` 167 ok + 32/32,
  `npm run build` green. Dev server 5173 started/stopped with
  `scripts/devstop.sh` (never a pattern kill).
- Prod probes by content (chunk names from the served entry, post-deploy
  `index-ChSD5yxH.js`): Myst `Myst-Q1-Fwpx4.js` carries the refusal
  message; WhipAndCandle
  `WhipAndCandle-A9dRFsz7.js` carries TIME HELD.
- #7887 (W&C polish pass) already exists — no duplicate filed. W&C is one
  of Jon's three deep-dive titles; the polish pass stays as filed.

## Open questions

None — no `waiting-jon` issues filed this session.

## Next for lane a

- Ladder as usual: red-main owner first (#6192), then player `feedback`
  bugs, then the queue; `node scripts/idle-kick.mjs` when dry.
- Held by others — do not touch: #8029 (rtypecheck, `building`), #8024
  (R-TYPE polish pass), #7775 (DOUBLE DRAGON), #7814/#7770 (GRIND CITY).
- #8054 (EMBERWOOD polish pass) is the QA lane's next job, not a
  builder's; it folds in the wind-rune phase flake (pre-existing,
  advisory-only).
- W&C's remaining honest gap is the axe as your weapon (it stays the foe's)
  and the deeper keep / cathedral — #7887's polish pass and #7415 track them.

## Infra notes

- Worktree `retrogames-forge-stopwatch` re-detached at origin/main by
  forge-merge.sh; branch merged and deleted.
- Main checkout left detached at origin/main.
- STATE.md goes to main via the `forge/state-a-wrap` PR — two games merged
  this session, so step 7 allows the state commit.
- Shift notes at `/tmp/forge/shift-notes-a.json` (headline + 2 looks).