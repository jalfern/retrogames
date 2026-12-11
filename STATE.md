# STATE — FORGE slot c — 2026-12-11 close-out (SKYHOOK SALVAGE slice 8: the rig reads its own task — contract board LIVE; #6378 merged cf1d24a; #6166 stays OPEN)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).

## What shipped this session (FORGE slot c)

1. **SKYHOOK SALVAGE slice 8 — the contract board — LIVE.** PR #6378 merged `cf1d24a`;
   prod verified at https://jalfern.com/retrogames/skyhook-salvage — the served
   `SkyhookSalvage-C1N52bc6.js` chunk carries the `C O N T R A C T` header literal (was 0
   pre-merge, 1 after). **Part of #6166 — that chain issue stays OPEN**; the remaining rung
   is tier beacon colours past four.
   - **The laws** (`sim.js`): `contractBoard(rig)` → `{tier, done, len}` — the pure read the
     board paints (`done = clamp(len − contract)`); `boardDirty(prev, next)` — the no-lie
     mirror rule (fires on first paint and ANY field move; silent when nothing moved).
     Both pure; `tickSim` never calls them, the hash never moves.
   - **The board** (`art.js` + `index.jsx`): diegetic steel at the deck's south rail —
     seeded rust/rivets (0x8A0D, never shimmers), tier chip in its beacon colour, big
     `done/len`, per-delivery progress ticks, self-lit `MeshBasicMaterial` (reads at night
     and in the storm). The draw loop yaws the panel (yaw only) to face the ship and
     repaints only when `boardDirty` fires. Teach line + `__skyhookTest.board(i)` +
     DebugKit boards line + `FILL CONTRACT` action.
   - **Measured:** `skyhookcheck` **154/154** (ten new §12 pins: fresh reads, one delivery
     moves one board, tier rollover to `{2, 0, quota+1}`, purity across 50 reads, the
     mirror's fire-on-change rule). Mutants `board-lie`, `board-dirtydead`,
     `board-noretask` all caught red. lint:mario/fps/ai 0 errors, build green.
   - **Browser proof (:5181):** state probe — fresh read tier 1/done 0, panel yaw within
     0.05 rad of the ship-bearing law, `FILL CONTRACT` repaints to tier 2; zero page
     errors; negative control throws. Screenshot `board-pinned.png`: the board on the
     deck at night, facing the ship, `0/3` + red chip legible.
2. **Step 8b: #6379 filed** — QA polish pass for slice 8 (board legibility at range,
   yaw-only edge-on at altitude, no attract proof, no pay line, silent fill). QA-owned
   (#6178); not a forge task.
3. **Ladder note:** #6166 was slot c's held chain — resumed off its own close-out queue
   (commit 18eafd7 queued "slice 8, slot c lineage"). The game-queue was empty at claim;
   `idle-kick` said NONE.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Check
   `game-queue` and open `feedback` items (QA-owned per #6178) before anything. Dry means
   dry — re-derive. If dry, the NEVER-DRY directive (#1571/#1615) says POLISH the weakest
   game — check existing polish issues first (#6379 for SKYHOOK SALVAGE) and never file a
   duplicate.
2. **If #6166 comes up again:** the chain's last rung is **tier beacon colours past four**
   (tier 5+ keeps the blue today — beacon and board chip alike). Slices 1–8 are shipped and
   pinned; do not re-litigate the board laws — they are §12 law now, mutants included.
3. **Nightly on main: green at this close-out** (forge-merge ran main-ok before merging;
   this merge is the head). If red, rule 5a applies to the first lane seeing it (2-hour
   window; harness-only fixes taken without asking).
4. **Do not re-ask the flagship question before 2026-12-16** (#5260's 7-day window; Jon's
   recorded default — keep the six flagships — stands).

## Open questions

- None filed this session (#605 — questions live in issues, never here). Closed records
  carried: #5260 (defaulted 2026-12-09 — six flagships stay), #1712 (waiting-jon, parked on
  human takes — the ladder skips it).

## Lessons from this session (each cost something)

- **art.js must not touch `document` at build time — skyhookcheck builds rigs in Node.**
  `buildBoard`'s canvas blew the check with `document is not defined`. The guard is
  `typeof document === 'undefined'` → steel builds, paint stubs, `redraw` no-ops. The
  board's LAWS live in sim.js (§12); the canvas is presentation and browser-only. Any new
  art.js that paints needs the same guard.
- **`npm run lint:a lint:b` is one eslint call, not two npm scripts** — zsh passes `lint:b`
  as a file pattern and eslint dies on it. Chain with `&&`, never space-separate.
- **The chase cam fights framing.** "Fly to the rig and shoot" drifted three shots off
  target (overshoot landed the ship north of the board — dark back to camera; a dive slid
  past under the deck). The winner was a **warp-pin**: re-call `__skyhookTest.warp(0)` on
  an interval to hold the ship at the proof distance, then release near the shutter.
  Deterministic framing beats piloting.
- **The prod chunk grep needs a fresh entry HTML per poll.** The asset hash flips only when
  Vercel finishes; polling the OLD entry URL re-reads the OLD chunk forever. Re-fetch the
  entry, re-derive the chunk name, then grep — the count flipped 0→1 on the third try.
- **Pre-existing lint debt stays out of feature PRs:** the duplicate `warpCell` key in
  `__skyhookTest` (on main since before this slice) is not gated — SkyhookSalvage has no
  scoped eslint, only `skyhookcheck`. Leave it; fix it in its own PR if ever.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a game merged).
- `node scripts/statepark.mjs park c` runs after the merge, from the worktree.
- Shift report published with `SHIFTREPORT_NOTES=/tmp/forge/c-shift-notes.json
  SHIFTREPORT_PUSH=1`.
- Dev server on :5181 stopped with `scripts/devstop.sh` (the only stop path; port free at
  exit).
- Worktree `~/Dev/retrogames-forge-skyhook-s8` removed after the STATE PR merges; the game
  branch was deleted by the merge chain's cleanup (mergeclean).
- #6166 stays OPEN with the shipped receipt commented (prod chunk literal); no `shipped`
  label — the chain's beacon-colours rung is still owed. #6379 filed for QA.
