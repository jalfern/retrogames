# CHAIN REACTION — the first chain (#7426, slice 1)

A versus chain-builder in the spirit of Puyo Puyo (Sega, 1992) — the mechanics
are the classic's, the body is ours: the JELLY SPRINGS, four invented blob
colors with crests of their own (the fin, the ears, the drop tip, the crown),
racing two wells blob-for-blob against the CPU. All art and sound synthesized
at runtime; no assets.

## The laws this slice owns

- **Falling pairs** — two blobs, one pivot: slide (hold to repeat, DAS 6),
  turn about the pivot (UP or SPACE, blocked turns are refused), soft-drop
  (DOWN — one cell per 3 ticks vs the 26-tick fall).
- **The four-pop** — a 4-directionally connected group of 4+ same color pops;
  3 never do.
- **Gravity re-settle** — after a pop the columns collapse, and whatever the
  collapse forms pops next: a CHAIN.
- **The chain table** — `CHAIN_TABLE` in `sim.js` is pure pinned data: chain n
  pays `10 × popped × CHAIN_TABLE[n]` (×1, ×2, ×4, ×8, climbing to ×512).
- **Versus** — you and the CPU race; a blocked spawn tops that side out and
  ends the match. **No garbage is sent yet** (slice 2).
- **The CPU is simple on purpose** — it wants the pop and nothing else (no
  height discipline, no chain lookahead, seeded jitter for tie-breaks). Its
  drops are deterministic per seed.

## Engine notes

- `sim.js` is the whole game in pure deterministic ticks (no DOM, no
  `Math.random` — the sim's only randomness is `mulberry32(seed)`); the shell
  (`index.jsx`) paints and listens. Fixed timestep `1000/60`, catch-up cap,
  `contractHoldsLoop` for the harness clock.
- Phase machine per side: `spawn → fall → land → (pop → settle)* → spawn`.
  The sim emits events (`land`, `pop` with cells+chain, `settle` with fall
  distances, `topout`); `art.js` turns them into squash-and-stretch, the
  gravity slide, the pop swell + particles, the chain callout and the shake —
  juice never reaches `state()` or the hash.
- **The attract demo is a proof**: `DEMO_ROWS` is a hand-built well (six
  columns of triples, one trigger blob per column on row 8) and `DEMO_PLAN`
  is the scripted drop (slide two left, soft-drop). The trigger pair starts a
  waterfall: every pop drops the next trigger blob into the next triple —
  **six chains, ledger exactly 2520** (`40 × (1+2+4+8+16+32)`). The harness
  replays it tick for tick.
- The contract (`exposeGame`) seeds `makeGame(seed)`; the same seed hashes the
  same match, tick for tick (the check proves it, and proves a different seed
  diverges).
- `?lite`/phone: `VirtualControls` (dpad + TURN); tap-to-start via the shell's
  pointer handler.

## Verify

```bash
npm run chainreactioncheck          # 24 Node audits: laws, table, waterfall, ledger, determinism, winnability
npm run chainreactioncheck -- --mutate   # five sim mutants — all must die
CONTRACT_ONLY=chain-reaction npm run contractcheck   # the contract drive (browser suite)
```

## Honest gaps (the slice ladder — one playable slice each)

1. **Garbage / nuisance blobs** — cleared chains send pressure to the opponent
   (the classic's teeth); slice 1 sends nothing, so a careful seat can survive
   forever. This is the next slice.
2. **Next-next preview + hold** — the classic shows two ahead and lets you
   hold a pair; slice 1 shows one.
3. **Level gravity ramp** — the fall speeds up as the well clears; slice 1 is
   one fixed pace (26 ticks).
4. **More colors (5–6) and the color-toggle rule** — the classic's late wells.
5. **CPU difficulty tiers** — one simple brain today; the classic scales from
   trivial to cruel.
6. **All-clear bonus + the score table's deep end** — big clears pay bonuses
   the slice-1 ledger doesn't yet have.
