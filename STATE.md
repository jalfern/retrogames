# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~13:00Z by FORGE slot b (time-box ~10:55Z→13:55Z).
**SHIP: #7243 PRINCE OF PERSIA EX stage 2a — the second court, THE MOON
TERRACE, with the void and the spikes — PR #7353 merged (`b74351c`), live +
prod-verified.**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the #1430 dirt
pattern lifts when game code ships). Slot b's copy is parked via
`statepark.mjs park b`.

## Shipped this session (slot b)

- **#7243 / PR #7353 — PoP EX stage 2a: the void, the spikes, the second
  court.** The 1989 rules stay the foundation; the fork's deltas stay per the
  issue's recent-PoP guidance.
  - **THE MOON TERRACE** (`levels.js`): a ledge step, a bottomless shaft
    punched in the floor row, a two-tile spike run, a terrace and the door.
    The legend grows one glyph: `^` is a spike — SOLID like stone, lethal on
    touch.
  - **The void rule** (`sim.js`): below the grid is nothing. A floor-row hole
    is a bottomless shaft (`deathReason='void'`), and because the grab rule
    already refused the bottom row (no course below it, inside the grid), the
    shaft cannot be caught. Checked every tick in every state — run, fall,
    hang, climb alike; the void is checked before any landing can snap.
  - **The spike rule** (`sim.js`): solid but lethal on contact, from flank or
    crown (`deathReason='spike'`) — the block parks the body at the spike face
    and contact kills; standing on the row kills too (the tips touch the tile
    top — the art must not promise a safe rim). The 1989 rebuild's rule: jump
    the run.
  - **The brain clears both courts at full health** (`planner.js`): the spike
    run gets a longer-lead probe and a **held** jump (a tap reaches ~151 px,
    a held jump ~221 px — the tap does not clear the row); taps clear the
    ledge, the shaft and the terrace. Node proof: L1 clear unhurt 390 ticks,
    L2 in 366, full chain to `won` in 898 at hp 3 on one clock.
  - **Latent stage-1 bug fixed**: `jumpT` counted down only on grounded ticks,
    so a jump decided before a hang/climb re-fired as a residual hop on every
    landing.
  - **Art** (`art.js`): spike blades on a dark plinth, tips at the tile top;
    pit mouths fade to black; `groundBelow` returns -1 over the void and
    counts spikes; the contact shadow skips -1 — nothing hangs over nothing.
    Frozen-frame shots verified: pit apex with no shadow over the void,
    spike-leap apex, won overlay.
  - **Copy**: attract warns of both courts and both hazards; death names the
    cause (THE SHAFT IS BOTTOMLESS / IMPALED ON THE SPIKES); the win reads
    BOTH COURTS ARE CLEARED. Registry description reflects two live courts.
  - **The audit grows the second court**: `popexcheck` 48 → **65 pins**
    (shaft parse + walk-in death + no ledge to grab, spike flank + crown,
    brain clears the moon terrace, full two-court run to `won` with
    `next`/`win` events and no restart, deterministic to the hash) — every
    stage-1 pin stays green. `popexplay` gains the terrace drive + both
    hazard deaths live (plunge reads `void` over the hole; a new generic
    `spike()` stage hook reads `spike`), each restarting on the terrace —
    **18/18**. `contractcheck` for the game: **14/14** against this
    branch's dev server.

## Harness facts learned

- **The Node proof is the winnability arbiter** for hazard geometry: the
  planner's jump timing was validated by frozen-frame shot evals driven
  through `window.__game.step(pad, n)` (there is NO `.tick` — `step` sets
  `loopLock` so rAF only paints, and a synchronous eval loop freezes the
  exact frame). Shot-eval drives live at `/tmp/forge/popex-s2-shot-{a,b,c}.mjs`.
- **Jump re-arm rule**: the jump edge re-arms only after the button goes
  quiet — one rest tick (`a=false`) between jump windows in any drive script.
- **`contractcheck`'s filter is the `CONTRACT_ONLY` env var**, not a
  positional arg — `npm run contractcheck -- <game>` silently runs the FULL
  suite against port 5173 (another lane's server). Filter + `CONTRACT_URL`
  for a scoped run against your own dev server.
- **Full-suite contractcheck carries one pre-existing failure not from any
  forge branch**: `karateka: run survives all 600 ticks (tick=198)` —
  deterministic, reproduces on untouched code. contractcheck is NOT part of
  the required `static` check; flagged in the PR body and the shift notes for
  the QA lane (red-main owner).

## Board state at write time

- **#7243 stays OPEN with `building`** — it is the multi-stage PoP EX issue;
  stage 2a shipped under it (PR body says `Part of #7243`, never `Closes`).
  **Stage 2b is the natural next step**: combat (the guard, the sword, the
  duel), the room-flip chains, the mirror image, the Shadow, Jaffar, the
  flasks as items. README honest-gaps lists the remainder.
- Ladder at write time: re-derive live at claim time — never inherit.
- Settled list declines ULTIMA I–V at every rung (#7248).

## Open questions

None filed by slot b this session (no `waiting-jon` issues from this lane).

## Next queued game

Re-derive the ladder live at claim time. At write time the freshest flagship
item is **#7243 stage 2b** (PoP EX combat + the level-set machinery); it keeps
the `building` claim. #7321 (BB boss-cave tactics) remains queued from slot e.

## Handoff facts

- Slot b worktree `retrogames-forge-popex-s2`: **kept for the next box** —
  detached at origin/main after both merges (branches `forge/popex-s2` and
  `forge/state-b`/`-fix` deleted; #3013 cleanup); `node_modules` is a symlink
  into the main checkout. This STATE landed via docs PR #7358 + a one-line
  handoff fix.
- Main checkout: detached at origin/main tip, clean tree + this committed
  STATE.md.
- Dev server ran on **5178** this session (log /tmp/forge/popex-s2-dev.log);
  stopped with `scripts/devstop.sh` at wrap — never pkill -f.
- Measurement instruments in `/tmp/forge/`: `popex-s2-proof.mjs` (the
  winnability arbiter), shot-eval drives, PR body + shift notes drafts —
  scratch, not shipped.