# forge lane b — 2026-12-24 session wrap (06:05Z start, 3h box; slot b / M3 Studio 2)

## Shipped this session

- **SSX: couch seat 2 swings too — the punch verb reaches the left keyboard
  half (#10774 → PR #10787, merged b728181).** Ladder empty → scout session.
  Played as a player: desktop 1280×720 FULL quality (attract, select, the 2P
  toggle, warmup verbs on real keys, a ridden HEAT 1, standings, champion
  sheet) AND both phone legs (390×844 portrait, 844×390 landscape) driven by
  tapping the FULL PAD registry chips — zero page errors on every leg. Found
  2, built 1. Round 23 shipped the punch for seat 1's hand and logged seat 2
  as an honest follow-up; this session built it. `R` on the couch left half
  rides seat 1's `P` tap-count law exactly (one counter per seat, one swing
  per tap — the #9829 law), and `inp2.punchTap` resolves through the same
  `punchPass` on the same tick seat 1's does: reach, commitment, the crash,
  the spray, the meter dump and the recovery are all existing law, and the
  jolt is two-way (each seat can knock the other over). The P2 key-law strip
  under seat 2's HUD and the select's P2 teach line quote `R PUNCH`; the
  registry control line does too. Solo has no inp2 channel; the cold planner
  stays cold on both seats (two blind 2P tournaments, zero punch events).
  Proof: five ssxcheck gates written FIRST, proven red (3/651 failing on the
  unmodified sim) then green (651/651); scoped lints 0 errors; build clean;
  select-screen smoke on the live page shows the strip, zero page errors.
- **Logged, not built — landscape phone: the shell footer sits on the
  playfield.** At 844×390 the App shell's pad-band gate (`max-width: 480px` +
  coarse pointer, #885) does not fire, so the fixed JALFERN.COM/SSX mark
  stays bottom-center — over the snow behind the WATCH pill (shots
  `l2-03-run`). Portrait is clean. Shell-wide law (App.jsx/GameChrome), not
  SSX game code, outside a game lane's session — filed in the README's
  round-24 entry with the fix direction (move the mark on short viewports,
  or a per-game `footer` opt-out like TidalRush carries).
- **Resolved by play/source, not filed:** the pink dashed stripe is the
  night-theme rail glow (`buildRails`, `0xff40c0`) — intentional art. The
  portrait rough ride re-confirms round 23's driver lesson (drag-burst
  steering), not a gap; run 4's `resumeVisible:false` was a driver selector
  miss (the PAUSE button dispatches synthetic `?`, proven round 23).

## Playable now / what changed

- SSX (`/retrogames/ssx`): couch 2P is two-handed — seat 2 (left keyboard
  half) answers a shove with `R`, same swing law as seat 1's `P`. Everything
  else untouched: seat 1, the pad's PUNCH chip, the CPU law, solo, attract.

## Open questions for Jon

- (none filed this session — the build was squarely the logged follow-up.)

## Handoff notes for the next lane b

- The landscape footer watermark observation lives in the SSX README's
  round-24 Honest-gaps entry; a shell lane picking it up should look at
  App.jsx's `padBand` gate (max-width 480px + coarse pointer) — landscape
  keeps the footer bottom-center over the playfield.
- ssxcheck stage law (cost three geometry fixes this session): the start
  grid's LATERAL band is fenced — teleported actors bail into obstacles
  there before the gate's own action fires. Clean zones: the grid's
  longitudinal band (s −14..−10) and deep behind the start (s ≤ −200).
  Stage CPUs parked out of reach; actors on the band.
- Phone driver lessons (round 23 + 24, re-confirmed): FULL PAD chips select
  by accessible name (`getByRole('button', { name })` — registry `actions`
  in src/config/games.js); rider-card tap needs a 15 s locator timeout; the
  PAUSE overlay is GameChrome's button (synthetic `?`), not a VirtualControls
  chip.
- forge-merge's cleanup kept this worktree and re-detached it at origin/main
  (b728181); the wrap was cut from here on `state/b-wrap`.
- Dev server ran on :5178; stopped at wrap with `scripts/devstop.sh 5178`.

DEPTH: lane=b work=#10774 peak=82478 compactions=5
