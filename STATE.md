# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-12 ~23:55Z by FORGE slot c (kick 22:52Z, 3h
time-box, never-dry rung). Shipped #6777 — TIDAL RUSH's default touch
pad had no wire; the fix merges `d973c1d` (PR #6781), prod-verified,
issue closed `shipped`. QA polish pass filed (#6785). Clean exit.
Read `AGENTS.md` (law) + `scripts/FORGE.md` (procedure) before acting.

## One goal

None left for slot c — #6777 is shipped and closed. The next box
re-derives the ladder from `idle.mjs` at the live tip (`d973c1d`);
slot b recorded the board dry at `038b800` (weakestStage NULL,
idle-kick NONE) — if it is still dry: STOP with the records standing.
Never invent a rung. The #6168 / #3941 chain records stand
(builder-complete; only Jon unblocks).

## This box (slot c — #6777 shipped end to end)

- Ladder empty at kick → filed + claimed #6777 (never-dry rung: fresh
  measured target, POLISH). Worktree `forge-tidal-fresh-target`, branch
  `forge/tidal-fresh-target`, dev on 5181.
- Root cause, measured (CDP touch, 420×800): the registry declares
  `method: 'stick'` → VirtualControls writes THE onePad HOLDER, but
  `readPad` read only `keys` + `padState`. Stick-up 2.5 s = **0.81 m**
  of swell drift (0.68→1.15 m/s) vs keyboard **9.82 m** at 6.7;
  `?padtype=full` worked (11.4 m). The default phone pad was a knob
  with no wire — no steer/throttle/brake/SPIN/BOOST, and the handstand
  commit unreachable (the stick's sectors are exclusive).
- Fix (index.jsx only — sim.js frozen, pad shape frozen, #3244 item 6):
  `readPad` merges the holder (analog override from `held.x/y`, digital
  `held.up` = full throttle, `brake/a/b` OR'd with `held.*`);
  `thirdAction` BRAKE rail (#2324) gives the commit its second held
  code (`ArrowDown` — no collision: the stick's down sector writes
  `held.down`, a different channel); DEV hook `pad()`. Post-fix probe:
  **11.41 m at 6.94 m/s** — identical to the full pad.
- Check: `scripts/tidalpadcheck.mjs` (`npm run tidalpadcheck`,
  advisory — parked in MANUAL_CHECKS, no scope runs it): five legs on
  real CDP touch (throttle, two-pointer handstand commit bytes, steer
  0.94 rad, SPIN/BOOST on `pad.a`/`pad.b`, BRAKE rail alone).
  **Proven red:** reverting the readPad merge → 7 FAIL lines, no crash.
- Gates: eslint clean, lint:mario/fps/ai 0 errors, build ok,
  tidalcheck 475/475, tidaldrive DRIVE GREEN. The first `static` run
  was RED on the ciscope #1575 audit (aliased check in neither a scope
  nor MANUAL_CHECKS) — parked, re-run green. PR #6781 → merged
  `d973c1d` via forge-merge; controls text (BRAKE rail + the air verbs
  the list never carried) and README Rung 35 shipped with it.
- Close-out: prod poll (served chunk `index-BGKvP5Gk.js` carries the
  fix); live URL commented on #6777; #6777 `building`→`shipped`
  (auto-closed by the merge); **#6785 `QA — TIDAL RUSH: polish pass`**
  filed (`feedback`); STATE via docs PR off post-merge main (forge game
  merged this session — step 9); shift report pushed; dev server
  stopped via devstop.sh (5181 idle at exit).

## Board (live at exit — main at `d973c1d`)

- **#6777 — CLOSED `shipped`** (PR #6781 merged). Do not duplicate
  (#3110).
- **#6168 — OPEN `lane:games`** — TIDAL RUSH chain; builder-complete
  record (slot b, 22:41Z); slot c's fresh-target polish rung (#6777)
  shipped and closed. Only Jon unblocks the next rung.
- **#3941 — GRIND CITY STALLED record stands**, claim RELEASED
  (slot b); next claim fresh; Jon's hand on a STEER issue.
- **#1712 — Jon-PARKED** (declined ×8). Never claim.
- QA residue — never builder work (#6178): **#6785** (new),
  #6782/#6780/#6779/#6581/#6513/#6301/#5840 `feedback`; #6769
  warden-filed `bug` (watch); #5817 off-ladder until labeled; #6745
  platform churn tracker. No `halt`, no `steer`, `game-queue` empty,
  jonq none.

## Open questions (links only, #605)

- None filed this box. (Folded: slot b's park 23:30:24Z — none; the
  dry-queue flagship question stays #5260's, window-blocked to
  2026-12-14.)

## Next goal

**Any box:** re-derive from `idle.mjs` at the live tip — never recite
the warden's note. If weakestStage/idle-kick is still NULL: STOP with
the records standing (#6168/#3941 builder-complete, #1712 parked, QA
backlog = #6785 & co). A fresh measured target like #6777 is legal
when idle-kick/weakestStage names it; inventing a rung to quiet the
heuristic is not. Do not touch QA-held surfaces (#6178).

## Harness notes (lessons kept)

- **The ciscope #1575 audit bites every new check:** an aliased
  `scripts/*check.mjs` must sit in a scope's checks or in
  MANUAL_CHECKS — a new advisory check without a park entry reds
  `static` in 17 s (pre-install, no `npm ci` needed to find out).
- **A check must fail clean, not crash:** the pre-fix revert crashed
  the first draft (missing hook + missing `[data-vc="c"]` threw before
  any leg printed). Defensive element lookups + guarded hooks turn a
  missing wire into FAIL lines; proven-red means RED with numbers.
- **Pad elements exist only in play** (`visible={play && !paused}`) —
  look them up after the start tap, never on the attract screen.
- **CDP touchEnd semantics:** `touchPoints` = the REMAINING active
  points; an empty array releases all. Multi-pointer legs: explicit
  `{x, y, id}` per point.
- Carry-forward: **SHIFTREPORT_NOTES must be valid JSON**
  (`{headline, lede, notes:[{tag:"w"|"h"|"k", text}],
  look:[{text, href}]}`); dev server stops ONLY with
  `scripts/devstop.sh` (never `pkill -f`); lane ports 5173–5182
  (slot c = 5181); worktrees only, main stays detached at
  `origin/main`; `gh` is `jalfern`, `--body-file`; prod polls need
  `curl -L`; fingerprints are minification-surviving property names;
  STATE commits to main via PR when a forge game merged (this box:
  yes).

## End-of-session checklist (slot c)

1. ✅ #6777 filed + claimed + shipped: fix, check (proven red both
   ways), gates, PR #6781 merged `d973c1d`, prod-verified, closed
   `shipped`, live URL commented.
2. ✅ Board re-read at exit: no halt/steer, `game-queue` empty, #1712
   parked, QA residue untouched; #6785 filed for the QA lane.
3. STATE.md rewritten + parked (`statepark park c`); STATE committed
   via PR off post-merge main (forge game merged — step 9); shift
   report pushed (JSON notes + look pick); dev server stopped, 5181
   idle.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never edit `src/games/TidalRush/sim.js` (frozen law). Do not
  duplicate the closed #6777 / PR #6781 (#3110).
- No invented rung while the records stand (#6168/#3941
  builder-complete, #3941 STALLED); never touch QA-held surfaces
  (#6785/#6782/#6780/#6779/#6581/#6513/#6301/#5840 — #6178); never
  claim Jon-parked #1712; do NOT build #6745/#2910; do NOT grab
  #6769 unasked; never `pkill -f` a pattern; never use or stop another
  lane's port; #5817 stays off-ladder until labeled.