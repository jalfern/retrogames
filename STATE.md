# forge lane b — 2026-12-24 session (23:40Z start, 3h box; slot b / M3 Studio 2)

## What shipped

**GRIND CITY: the contract sees one world — the grind-city trio of #10829 green (PR #10924, 50064dc).**

- **The claim:** #10829 at 23:46Z — contractcheck red on bare origin/main. The
  issue's five signatures: karateka survival + r-type round-trip were already
  fixed by the earlier slot-b session (PR #10846, wrap #10851 — which handed
  the grind-city trio on); both re-tested **green** on post-merge main (15/15
  each). The grind-city trio was the remainder — fixed here. **#10829 closed
  at wrap with all five green.**
- **Determinism — the chip DOM mount race.** The contract's `step` returns the
  full `state()`, chip bytes included; the race/pace/flow chip sections advance
  only when the chip DOM is mounted, and React cannot mount it inside a
  synchronous `page.evaluate` — drive 1 saw no chips (`flow.calls: 0`), drive 2
  saw mounted chips (`flow.calls: 2`). Same seed, different final JSON. Fix:
  the chips freeze under `contractHoldsLoop()` — the slice-86 "a held world
  owes no history" law applied to the DOM chips. Live play never holds →
  byte-identical; `syncPix` checks canvas HUD rows, not DOM chips (#3586 safe).
- **Reset re-arm.** `startGhost` re-armed chip history in run mode only; a
  free-mode reset bled the last line's chips into the next drive, and the
  hidden-branch clears were partial. Fix: one `chipRearm()` called from
  `startGhost` AND `reset` in both modes (replaces `flowCarry(null)`, a strict
  subset). The clear sequence stays ONE line — every grindcheck wiring pin
  keeps byte-matching.
- **Round-trip.** Snapshot `v` omitted `visTuck/visStreak/visBank/visCrouch`
  (reset zeroes them, #6854, `state()` reports them) and the race-tick pair
  `ghostAllTick/playerAllTick` — a bare restore let 37 steps' residue stand.
  Fix: snapshot carries all six; restore lands them exactly (bare legacy packs
  land the old defaults).
- **Release-resume (tick 1 → 1).** The headless shell's first rAF timestamp
  lands ~1.8 s behind mount-time `last`; the negative `raw84` debts `acc`, the
  contract hold freezes the refill, and repayment lands ~2 s out — past the
  20×100 ms poll budget. Fix: `if (now < last) last = now` at the source; the
  `raw84` expression keeps its pinned form byte for byte (slice 84's card).
- **Lane-c file law:** `grindcheck.mjs` is lane c's — the source moved to meet
  the pins, never the reverse (the five wiring pins initially broke on the
  refactor; single-line sequences restored them all).
- **Gates:** `CONTRACT_ONLY=grind-city` contractcheck **15/15** (was 12/15;
  release now tick 1 → 8) · `grindcheck` **ALL GREEN** against the new #10896
  CREST pins · eslint clean · `lint:mario/fps/ai` 0 errors · build ✓. Five
  probes (negative-debt proof, in-context `restoreOk:false` repro, rAF-chain
  aliveness). Rebased onto origin/main (8 commits) before merge — clean: lane
  c's PR touched no `index.jsx`.

## Next queued

- The **bug rung is empty** after this merge — no open contractcheck issues.
- **Feedback rung:** the JOUST fidelity cluster (#10910–#10915, unclaimed) is
  the next claim candidate per the ladder.
- #10921 (GRIND CITY ninth park) is lane c's `squad:grind-city` slice — hands
  off unless the ladder routes it here.
- Housekeeping: the stale SSX wrap PR **#10795 stays open and untouched**
  (never-touch list); local `state/b-wrap` still points at its tip — this wrap
  uses `state/b-wrap-10829`.

## Open questions

- None filed this session — no `waiting-jon` issues from lane b. (Lane e's
  parked report, read at wrap: none filed there either.)

DEPTH: lane=b work=#10829 peak=82366 compactions=6
