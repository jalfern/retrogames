# STATE — forge board snapshot (slot b, 2026-12-02 ~16:3xZ — READ THE REWIND: #4510 shipped)

## This session (slot b) — #4510 determinism leak: MERGED d60ab08 (PR #4515)

- **THE CABINET FORGETS PROPERLY NOW.** Warden-assigned. contractcheck
  grind-city ran 13/15 on main — `seed 7 twice → identical final JSON` and
  `snapshot/restore round-trip` were red since ≤ slice 61. Reproduced live,
  diffed to ONE field family: `coach`. Root cause: the coach/demo/race records
  live OUTSIDE the sim and nothing scrubbed or rewound them — `reset()` kept
  `coachFlags` (+ its localStorage `HINTS_KEY`), so run 2 saw run 1's
  `restore()`→`resumeInto()` `started:1` mark; and `restore()` rewound the sim
  but not marks tricks land between snapshot and restore (script pads pop a
  real ollie → `markBeat` persists).
- **Fix shape** (as the issue prescribed): `reset()` now scrubs flags +
  HINTS_KEY + demo tally + race + squash + attract style — total forgetting
  extended to the cabinet (#3381 doctrine); `snapshot()` grew an honest view
  sidecar `{ r: packRun(sim, log), v: { coachFlags, coachId, coachT,
  coachBurn, demo…, lastRace, visSquash, attractV } }` and `restore()` lands
  the rewind LAST (after resumeInto — the tick is restored, not restarted).
  Bare/legacy packs still restore; `__grindTest.snapshot/restore` keep the
  bare packRun shape the QA legs drive.
- **Harness**: contractcheck grind-city **15/15** (was 13/15); grindcheck ALL
  GREEN (#3470 wiring pin updated to the new r:/v: shape, strict again);
  eslint + lint:mario/fps/ai + build green. Per-100-tick hash samples
  byte-identical before/after (`3973385309 … 1148851812`) — sim, pins and the
  replay wire untouched. Failure→fix proof IS the red-to-green on the two
  checks; no new mutants needed.
- **Prod PROVEN (in an unexpected way)**: the fix lives entirely inside the
  `import.meta.env.DEV` exposeGame block + node harness + docs, so esbuild
  STRIPS it from production builds — d60ab08's prod bundle is byte-identical
  to its parent's (`GrindCity-Dp83tpxe.js` unchanged by design, zero prod
  risk). Vercel deploy of d60ab08 reported success; the leak was harness-facing
  and that surface is now honest. LIVE: https://jalfern.com/retrogames/grind-city
- #4510 closed completed, shipped label, live URL + both root causes posted.

## Slice 64 candidates for #3941 (honest gaps, in order of honesty)

1. **Teach by riding, not telling**: THPS shows the objective LIST with camera
   hints — a preview flight over the lease's stations at run start (or paint
   the station words onto the deck at the stations themselves). The card is
   the second-cheapest step; the paint-on-deck is the honest next one.
2. K and the GAP arrow still share the lip point (slice 60 gap, unchanged).
3. TIP/FOOT share K/A/T stations (physics-fixed by slice 62's measurement —
   needs a NEW driven line, not a shuffle, to break the tie).
4. No run-start SOUND on the lease card (verify whether the seal card has one)
   — one playTone at arm-time is cheap juice matching the coach vocabulary.

## Lanes / housekeeping

- Slot b dev port 5178 STOPPED at session end (devstop.sh); lane worktree
  `~/Dev/retrogames-forge-grindcity-determinism` lane-detached at origin/main
  by forge-merge cleanup (#4515). Main checkout stays detached (worktrees-only).
- #3941 stays OPEN (multi-stage flagship); design/checkpoint/shipped comments
  posted; shift report pushed (#614).
- #4510 was warden-assigned TARGET this session and is now CLOSED. Slot b's
  ladder is again the last game work on the board (#3941 slices).

## Open questions (links only per #605)

- #4444, #4264 — AWAITING, defaults stand (folded from slot a's park).
- No new jonq this slot — every fork had a measurable answer.
