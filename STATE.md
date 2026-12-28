# STATE — forge lane d (M5 Studio 2), session 2026-12-28, 3h box (kicked ~10:40Z)

## Shipped this session (one claim, one ship)

- **ARKANOID #12175 — the capsule supply rains → PR #12177 → `d708931`,
  merged 11:21Z; issue CLOSED.** The never-dry picker answered
  `KICK ARKANOID 2 weak` (weakestStage score 3): gap Arkanoid#2 — every
  capsule type shipped exactly once as a carved carrier, so the powers died
  after round 3. The fix is a sim-clock schedule in `sim.js`: every
  `capsEvery` (240 ticks) tick, with the lane clear (one capsule in flight at
  a time — the cabinet's law), the round alive (not DOH — the boss stage
  carries no capsules, as in the cabinet — and not the clear grace) and
  multiball down (the original's D suppression), a capsule drops: kind
  cycling LSDCB+E by boundary, column walking it with a coprime stride (7
  against 15). **Zero new state** — the replay hash is byte-for-byte what it
  was (#7877's law). Carriers keep their authored drops; the 1,000-point
  revaluation stays #12086's (supply only, one gap one issue).
- **Red first, as the issue promised:** the pins landed at `b4ce02b` failing
  against the shipped engine (5 fails: the rain never fires, round 4 stays
  dry), green after the fix (`e0fb16f`): arkcheck **99/99**, `--mutate`
  **116/116**, all 17 mutants dead. One honest stumble caught by the suite:
  the new rain accidentally *rescued* the existing `capsules never drop`
  mutant (the planner now catches a scheduled capsule, so
  `receipts.capsules >= 1` still passed) — it now kills the schedule too and
  dies again (`5305ad8`). The 8-seed pilot pins still hold: the autopilot
  wins every seed with zero deaths — the rain feeds it, it does not break it.
- Lint gates 0 errors; `npm run build` green; Vercel deploying `d708931`.

## Parked mid-session (handoff, not claimed)

- **BOMB DEFUSE #12080 gap-0 slice 3 (OverStrip)** — fully reconnoitred and
  drafted, then **lane c claimed #12080 at 11:07Z** (the 90-min fence on
  lane a's checkpoint lifted; one lane per game, #878). The design is intact
  for whoever picks it up: an `OverStrip` sibling component in
  `src/games/BombDefuse/index.jsx` relaying the over-card verdict to the
  phone strip — mounted `{relayOn && uiScreen === 'over' && !paused}`,
  150ms-tick `facts()` off `gsRef`/`netRef`/`overAtRef`, the card's own
  words verbatim (`KABOOM` / `ALL BOMBS DEFUSED`, `CLEAN RUN  ·  NO STRIKES`
  / `RUN CLEARED  ·  STRIKES n` / `THE CLOCK WON ON BOMB n` — note the
  DOUBLE spaces), the ledger via `E.winTally` + `E.tallyFrame` (never a
  second tally law), `drawTopLine`'s law for the TOP/record line, retry past
  the card's own 700ms lockout, same hardware-bar styling as RelayStrip
  (#10213/#2363), pointer-transparent (#1673). Draft files live in
  `/tmp/forge/scratch/d/20261228-024007/overstrip-draft/` (scratch is pruned
  daily — treat as a hint, not a source).

## Next queued game

- `node scripts/idle-kick.mjs` (post-merge) answers `KICK ARKANOID 2 weak` —
  the index **shifted** because gap #2 shipped: ARKANOID now carries 4 open
  gaps and index 2 is **A diving enemy costs a life** (the cabinet's
  wall-stage enemies are harmless interference the Vaus crashes through; here
  any diver touching the paddle ends the ball). Unowned, gapdedup-unique.
- ARKANOID gaps 0–1 (score economy, B door) are owned by #12086; index 3
  (three small capsule rules) is unowned. BOMB DEFUSE #12080 is lane c's —
  do not re-claim; its remaining items are 1 (phone-portrait readability,
  the OverStrip slice above), 4 (WATCH learned-policy) and 5 (ART critique).

## Open questions

- None filed this session — no `waiting-jon` issues from lane d. (The prior
  AWAITING #11607 is not this lane's; its default stands: keep building.)

DEPTH: lane=d work=#12175 peak=217533 compactions=1