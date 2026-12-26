# CHAIN REACTION — the classic's teeth (#7426, slice 3)

A versus chain-builder in the spirit of Puyo Puyo (Sega, 1992) — the mechanics
are the classic's, the body is ours: the JELLY SPRINGS, four invented blob
colors with crests of their own (the fin, the ears, the drop tip, the crown),
racing two wells blob-for-blob against the CPU. All art and sound synthesized
at runtime; no assets.

## The laws this slice owns

- **Falling pairs** — two blobs, one pivot: slide (hold to repeat, DAS 6),
  turn about the pivot (UP or SPACE, blocked turns are refused), soft-drop
  (DOWN — one cell per 3 ticks vs the 26-tick fall).
- **The hold pocket + the two-ahead queue** (slice 3) — the classic shows two
  pairs ahead and lets you hold one: B banks the live pair (the queue head
  drops in at the well head) or swaps a stocked slot; the swapped pair may not
  be re-held until it lands, and a hold while the well resolves is refused.
  The HUD carries the hold pocket (dimmed once spent) and both next pairs.
- **The four-pop** — a 4-directionally connected group of 4+ same color pops;
  3 never do.
- **Gravity re-settle** — after a pop the columns collapse, and whatever the
  collapse forms pops next: a CHAIN.
- **The chain table** — `CHAIN_TABLE` in `sim.js` is pure pinned data: chain n
  pays `10 × popped × CHAIN_TABLE[n]` (×1, ×2, ×4, ×8, climbing to ×512).
- **Versus** — you and the CPU race; a blocked spawn tops that side out and
  ends the match — and since slice 2 the stones can be the reason it is
  blocked.
- **The stone law** — a cleared chain sends `GARBAGE_TABLE[chain]` nuisance
  stone to the opponent (1 for a single clear — a careful seat can no longer
  outlive the pressure — up to 64 at chain 7+). Stone never pops on its own:
  it only moves when a color pop touches it, and banked stone rises between
  pairs through the lowest open column, heaving the floor. The attract demo
  sends nothing — the proof stays a proof.
- **The CPU is simple on purpose** — it wants the pop and nothing else (no
  height discipline, no chain lookahead, seeded jitter for tie-breaks). Its
  drops are deterministic per seed.

## Engine notes

- `sim.js` is the whole game in pure deterministic ticks (no DOM, no
  `Math.random` — the sim's only randomness is `rng(s)`, a mulberry32 stream
  whose state rides INSIDE `gs.rngState`, #8232: the state is pure JSON, so
  the contract's snapshot/restore round-trips byte-exact); the shell
  (`index.jsx`) paints and listens. Fixed timestep `1000/60`, catch-up cap,
  `contractHoldsLoop` for the harness clock.
- Phase machine per side: `spawn → fall → land → (pop → settle)* → spawn`.
  The sim emits events (`land`, `pop` with cells+chain+stones, `settle` with
  fall distances, `hold`, `garbage`, `rise`, `topout`); `art.js` turns them into
  squash-and-stretch, the gravity slide, the pop swell + particles, the chain
  callout, the stone's matte cracked skin (no gloss, no crest, heavy lids) and
  the rise heave + incoming-tide dots under the floor — juice never reaches
  `state()` or the hash.
- **The first-time player pass (#11597)** — the HUD labels its own glyphs
  (`NEXT` over each two-ahead queue, `HOLD` over the pocket); the chain callout
  rides the LOW rail so the attract copy keeps the board's mid-band; `KO!`
  sits at the well's foot, out of the result panel's lines (which carry real
  colours — the old grey-on-veil was unreadable); a cleared chain fires
  chevrons along the center send rail, so the stone rise that follows has a
  visible cause; and a one-line keyboard strip rides the letterbox under the
  wells for the first two landed pairs — hidden on touch screens, where the
  pad owns the bottom band.
- **The attract demo is a proof**: `DEMO_ROWS` is a hand-built well (six
  columns of triples, one trigger blob per column on row 8) and `DEMO_PLAN`
  is the scripted drop (slide two left, soft-drop). The trigger pair starts a
  waterfall: every pop drops the next trigger blob into the next triple —
  **six chains, ledger exactly 2520** (`40 × (1+2+4+8+16+32)`). The harness
  replays it tick for tick.
- The contract (`exposeGame`) seeds `makeGame(seed)`; the same seed hashes the
  same match, tick for tick (the check proves it, and proves a different seed
  diverges).
- `?lite`/phone: `VirtualControls` (dpad + TURN + HOLD as the B face, `KeyB`
  on the keyboard); tap-to-start via the shell's pointer handler.

## Verify

```bash
npm run chainreactioncheck          # 50 Node audits: laws, tables, stone law, hold law, two-ahead queue, waterfall, ledger, determinism, winnability
npm run chainreactioncheck -- --mutate   # eight sim mutants — all must die
CONTRACT_ONLY=chain-reaction npm run contractcheck   # the contract drive (browser suite)
```

## Honest gaps (the slice ladder — one playable slice each)

1. **Level gravity ramp** — the fall speeds up as the well clears; one fixed
   pace (26 ticks) today.
2. **More colors (5–6) and the color-toggle rule** — the classic's late wells.
3. **CPU difficulty tiers** — one simple brain today; the classic scales from
   trivial to cruel.
4. **All-clear bonus + the score table's deep end** — big clears pay bonuses
   the ledger doesn't yet have.
