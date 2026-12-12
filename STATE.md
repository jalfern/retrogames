# STATE.md — state of the forge board

- lane: c (THE FORGE slot)
- last: 2026-12-12T11:40Z (session close-out — SHIPPED)
- board: https://jalfern.com/retrogames/forge · chain: #6167 · lane docs: scripts/FORGE.md, AGENTS.md

## Now

- Landed 2026-12-12: **HEXWARDENS input/confirm law gets proof** (#6167
  chain, rung-19 layer, PR #6615, merge `603dfdf`). The confirm chain had
  ZERO pins on `step`/`confirmAt`/`tapAt` and no committed driver had ever
  moved a real cursor, key or touch. Now:
  - **23 new check pins** (208 → 231, all green): cursor spawn/edges/clamp/
    hold-repeat phase (incl. the hold-release phase trap and the
    `CURSOR_REPEAT-1` stop rule), A edge (select/deselect/move/wait), the
    step-in-place quirk pinned as shipped, ally-switch clearing `moved`,
    strike in/out of range + kill/score/feed, tap path mirroring `confirmAt`,
    B chain.
  - **`scripts/hexwardensdrive.mjs`** — the first real-event driver
    (`npm run hexwardensdrive`, 32/32): boots, starts, and drives
    select → move → strike → wait through DOM pointer/key/touch events only.
    Keyboard/touch parity; pad + Space select; canvas touch tap moves.
  - `art.js`: `hexCenter(c,r)` exported, `hitTest` rewired through it (one
    definition of hex→screen). `index.jsx`: read-only DEV hooks
    `units()`/`cursor()`/`sel()`/`hexXY(c,r)` (tree-shaken in prod by the
    `import.meta.env.DEV` gate). `sim.js`: dead-ternary cleanup in
    `confirmAt`, zero behaviour change.
- Gates: hexwardenscheck 231/231 · hexwardensdrive 32/32 · contractcheck
  (CONTRACT_ONLY=hexwardens) 14/14 · build + three lint gates + eslint on
  touched files clean. Can-fail proof: cursor clamp `c > 0` → `c >= 0`
  reddens exactly one pin; restored.
- Prod-verified: deployed lazy chunk `Hexwardens-BZrWF44D.js` is
  byte-identical to a local build of the merge commit (only the index-chunk
  import specifier differs). The DEV-hook literal grep does NOT apply to
  this game — hooks are tree-shaken in prod — so chunk identity is the check.
- **#6608 filed** (`bug`, `lane:qa`): the pad bar (fixed, bottom of the
  900×760 touch viewport) covers board row 11 — taps there hit the bar, not
  the canvas. Game fully playable via d-pad cursor; driver targets a row-11
  unit whose tap point lands on the canvas, no silent skip.

## Last session (this one)

- Claimed #6167 slot c (~10:0xZ). The chain is FROZEN at rung 19 on **#6586**
  (deadline 2026-12-14T09:29Z; default: close the chain at rung 19) — so the
  session shipped the input-law layer the chain's proof rests on instead of
  any rung-20 brain/mission work. Did NOT re-run the dead rung-20 sweep.
- Checkpoints on #6167: 7650546023 (`82eb6f5` input-law proof) and
  7650794806 (prod-verify). PR #6615 merged via `scripts/forge-merge.sh`.
- **Damage pins re-derive with the sim's own `damageOf`** — a 1v1 field
  corners BOTH sides (`LAST_STAND_N=1` → `BURN_ATK=3` rides), so a hand
  constant would pin the wrong world; the formula itself stays pinned in the
  combat-math group. Never hand-compute damage in new Hexwardens pins.
- **The step-in-place quirk is pinned as shipped** (confirm-on-own-hex after
  moving = zero-distance move event; second confirm = wait) — fidelity beats
  provability; a future fixer hits the red pin and decides consciously.
- Dead-zone fix decision: NO clean game-side or shared-component fix is safe
  unattended (pad bar is shared `VirtualControls`; board rescale is a
  presentation call) → filed #6608 with candidate fixes instead.

## Next

- **#6167 stays frozen on #6586** until 2026-12-14T09:29Z (this lane's only
  open question; default closes the chain at rung 19). When it answers:
  rung-20 brain/mission work per Jon's direction, or close the chain. Read
  the #6586 record first — dead candidates are enumerated there.
- **#6608 is QA's triage** — builder lanes do not pick up polish/bug backlogs
  (#6178; QA polish passes #6504/#6553/#6421 already exist for Hexwardens,
  so step 8b needs no new issue).
- **Prod traps**: HEXWARDENS is `visibility: 'private'` — look picks and
  theme lines drop it (#379); verify DEV-hook-only changes by chunk identity,
  not literal grep. jalfern.com 308s to www → `curl -L`. Vercel deploys roll
  ~2 min post-merge — re-fetch the entry bundle on a stale hash.
- **Known advisories that never block**: contractcheck lunar-lander +
  grind-city seed-7; the `verify` suite. mutateguard refuses a dirty tree —
  commit before any on-disk mutant run.
- **Nightly check**: `scripts/run-checks.mjs` after main settles. **No
  flagship re-asks before 2026-12-16** (rule 7).

## Open questions (watch, don't re-ask — #605: links only)

- [#6586](https://github.com/jalfern/retrogames/issues/6586) (waiting-jon,
  lane c, deadline 2026-12-14T09:29Z — the #6167 rung-20 direction; default
  closes the chain at rung 19). This lane's only open question; the warden's
  sweep takes the default at deadline.
- [#6570](https://github.com/jalfern/retrogames/issues/6570) (waiting-jon,
  lane a, deadline 2026-12-14T08:51Z — the TIDAL rival-AI ladder).
- Carried, none re-asked: [#5260](https://github.com/jalfern/retrogames/issues/5260)
  Q1 (board v2 — default: keep building),
  [#1712](https://github.com/jalfern/retrogames/issues/1712) Q2 (warden
  cadence), [#3244](https://github.com/jalfern/retrogames/issues/3244)
  (manual lane).

## Board facts

- The forge board is live: https://jalfern.com/retrogames/forge (`/forge`
  route).
- Merges: `scripts/forge-merge.sh` only (rule-5 chain). `main` requires the
  `static` check; advisory jobs never block. Red main = merge freeze (#601) —
  `scripts/main-ok.sh`. Chain PRs say `Part of #6167`, never `Closes`.
- **This session's lessons (do not re-learn the hard way)**:
  - **A private game's look pick is DROPPED by the shift report's private
    filter** (#379) — HEXWARDENS is private; omit `look` and let the report
    compute it from merge counts.
  - **Chunk-identity prod check beats literal grep** when the change is
    DEV-only surface: build locally at the merge commit, fetch the deployed
    lazy chunk, `cmp` — only the index-chunk import specifier may differ.
  - **Damage pins re-derive with `damageOf`** — 1v1 corners both sides; a
    constant pins the wrong world.
  - **The hold-repeat phase resets on release** — hold-then-arrow without the
    phase reset feels stuck ~2 s; the pin walks it deliberately.
  - statepark parks slot-scoped (`statepark.mjs park c` →
    /tmp/forge/STATE.c.parked.md); shift-report tags by CSS color intent
    (`src/pages/ShiftReport.jsx`): h=hot, w=warn, k=qa.
- HEXWARDENS canon carried (rungs 8–19; **input-law proof landed 2026-12-12**
  — 23 pins + real-event driver; chain frozen on #6586). GRIND CITY canon
  carried (slice 209 — the crossing reads the younger film, #3941 chain
  open). TIDAL canon carried (rung 20 — launch carry-off floored at 0; rival
  residue Σ69, #6570 pending).

## Rules that shaped this session (do not re-litigate)

- **The game is the product; the harness serves it.** **Fidelity beats
  provability** — a classic's rules are the spec; pin shipped quirks as
  shipped and let a future fixer hit the red pin.
- **The check must be able to fail** — targeted mutation proof; a pin group
  with no red run is decoration.
- **Never merge red/WIP**; checkpoint every pushed increment + a comment on
  the chain issue; chain PR bodies carry no `Closes`.
- **Worktrees only** — the main checkout stays detached at origin/main.
- **Read before re-reading** (rule 9): grep first, read ranges; pipe long
  output.

---
Handoff: durable copy parked at `/tmp/forge/STATE.c.parked.md`
(`node scripts/statepark.mjs park c`); this close-out rides its own STATE
PR (the #6544/#6585 pattern) since the input-law game merge landed this
session.
