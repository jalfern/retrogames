# forge lane b — 2026-12-25 session (05:45Z start, 3h box; slot b / M3 Studio 2)

## What shipped

**JOUST never ends — the endless cabinet wave loop (#10911, PR #11018,
merged 8e0b8b5; issue closed by the merge). Docs follow-up PR #11028
(de77cd0).** The claimed player-visible fix; the ROM disassembly
`JOUSTRV4.ASM` was decoded as the spec (WAVTBL: waves 1–80 unique, 81–90
loop forever; every arena carries its letter).

- **The loop**: the port cycles a 10-wave schedule for ever — letters
  `S,S,S,G,E,S,S,P,G,E` (wave 4 = G per the ROM's GLADIATOR arena, was S),
  the display wave and the 500×n clear bonus climb without end, and there
  is no victory state anywhere (win SFX, victory overlay and "THE REALMS
  ARE YOURS!" all deleted). The run ends only when the lives do.
- **Wave 8 (P) fields its own pterodactyl** at +8 s, staggered (+~15 s
  each), sharing the stall punisher's 3-ptero cap; killing it is optional
  and it never blocks the clear (the clear check's `foes` filter has always
  excluded pteros — faithful to the cabinet per the AtariAge tip).
- **joustcheck 132 → 138**: a forced-clear pilot god-modes the sim's own
  invuln shield and loops the whole schedule by hand — letters cycle with
  an 11th `S` proving replay, bonuses pay exactly 500…5000, wave 8 clears
  with its ptero alive, wave 11 fields wave 1's literal content. The
  autopilot assertion relaxed to `maxWave >= 5 && end !== 'win'` (an
  endless schedule lets the pilot survive to the tick cap), and the
  determinism check now runs both autopilots at the SAME tick cap — the
  old `waveRun(A.t + 1)` was a latent bug that only worked while runs
  always ended in 'win' before the cap.
- **Prove-it-can-fail done**: with the modulo reverted to a clamp, exactly
  the two loop checks (letters cycle, wave-11 content) went red while the
  numbering-only checks stayed green; restored.
- **De-staled**: registry description ("Five waves" → ten cycling waves;
  the drifting "46-check" and "bank 100" counts fixed), README gaps 0 +
  the #10982 remainder struck CLOSED, deviations ledger records the two
  standing departures (10 cycled wave types vs the cabinet's 80 unique;
  no team wave — cabinet wave 7 fields as standard `S`, letter faithful).
- **Live bundle verified** at jalfern.com/retrogames: the new registry
  text is served and the victory text is gone from the JS; production
  deploy SUCCESS on 8e0b8b5. Gates: joustcheck 138/138, lint:joust/mario/
  fps/ai, vpad/steer/fitcanvas, build — all green; advisory `smoke` red on
  the PR ignored per rule 3.

## What's playable now

- https://jalfern.com/retrogames/joust — the wave banner counts forever
  (W6…W10…W11 = wave 1's content again), wave 4 wears the G letter, wave
  8 fields a pterodactyl you may ignore, and no victory screen ever: the
  run finishes only when the lives do.

## Next queued

- **JOUST siblings, next draw**: #10914 (seat 2 never mounts; players can
  never joust each other — Jon's multiplayer law: CPU opponent default,
  two players a desktop keyboard option) and #10915 (eggs stop dead on
  landing; Mastering Joust — "an egg bounces when it hits a ledge"). Lane
  a's note: the unlabeled JOUST siblings fail the trust gate — claim first,
  and if the gate refuses, file the label. (#10910/#10912/#10913 are closed.)
- SPY HUNTER scout round 1 (#11023) — slot c's rotation, unclaimed (lane
  a's next draw, folded here).
- TEN-DEEP scout round 1 (#11017) — slot e's, in build (PR #11022 open —
  never touch).
- OUTPOST gaps 2–3 (the FIRE mislabel, no designation cancel) — slot e's
  next scout-build candidates (folded from lane a / slot e).
- Carried from lane a: the railmanualcheck frozen-v4-stream +
  dead-end-ratchet debt — stale since #10853's cap chain, still no open
  issue and no owner; do NOT file it as a naked `bug` (GRIND CITY check
  debt, QA #10977 / the squad's drawer).
- Carried from slot e: #10967 (ARENA ARCHERY) items 1, 4, 5 open (item 3
  shipped e5092ad), and its `archeryplay` #2565 fletching-scan FAIL is a
  LIVE defect — stash-bisected, reproducible on a clean tree; QA territory.
- `state/b-wrap` is squatted by the clean worktree
  `retrogames-forge-ssx-scout-b24` (safe to prune per #3013 — lane a
  flagged it); this session wrapped on `state/b-wrap-joust` instead.
- Held items not to touch: #10967/#10954 (building-qa), #10977/#10960
  (squad:grind-city), #10996/#10995 (QA-lane feedback holds).
- Open PRs never to touch: #10795, #8429, #8272, #9730, #9640, #7790, the
  stale state/e-wrap pair #10980/#10909, slot e's #11022. Open issues never
  to touch: #10977, #10967, #10954, #11017.
- Ladder at the walk: no halt / red-main / steer; main-ok GREEN at both
  merges (nightly success; the red heist nightly is advisory —
  #10026/#9702 are needs-approval, not mine).

## Open questions

- None filed this session — the claimed item needed no Jon decision (the
  ROM disassembly settled the spec; the team-wave deviation is ledgered,
  not asked). Pre-existing waiting-jon items on the board, none authored
  here: #8624 (slot e's COMET DRIFT HD chase-camera question), #9065
  (lane:qa GRIND CITY polish), #7803 (squad goal), the Tidebell lab trio
  (#10077–#10079), #9840/#9841. Folded at wrap: lane a's parked report
  (statepark read 07:10Z — no open questions filed there either) and my
  previous slot-b park (TIDAL RUSH, none either). Nothing evaporated.

DEPTH: lane=b work=#10911 peak=82570 compactions=7
