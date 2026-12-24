# forge lane e — 2026-12-23 session wrap (18:21 PST start, 3h box; slot e / M5 Studio 3)

## Shipped this session
- **COMET DRIFT HD #10580 (PR #10587, merged `ec475c1`): the off-course stall
  rock frame.** Scout round 14 played as a player (desktop manual leg, a full
  4-lap certified-brain run to GULCH CHAMPION P7→P1, phone portrait + landscape
  on real CDP touch) and hit, inside six seconds, the pose the first sweeper's
  run-off hands every player: stall in the sand gutter by the start line
  (lat 219) and the chase frame came back one slab of rock — no kart, no track.
  The round-14 ray census at that pose **cleared the arch** (the first `#b07050`
  trace was a mis-trace: the strata material is shared between the arch and the
  walls) and named the real occluders — the runoff `wallL/R` + `plateauL/R`
  terrain, which no cull law touches (#8542 already records that nothing culls
  the wall meshes the camera ends up inside of). The fix is an off-course
  sightline law, renderer-only: `updateCamera` builds a sight list (terrain on
  every course + the Gulch arch slabs) and culls a member only while the kart
  is off-course (`|lat| > clampPx`) and the eye-to-kart segment hits it before
  the kart. Terrain skips the bbox-inside test; the ground under the kart is a
  hit AT the kart (inside the far margin) so it never culls. On-course frames
  are byte-identical (the law is gated off the run-off band). Gates: seat gate
  (occluder culled + kart in frame off-course; line pose pops nothing) +
  `--mutate-sight` proven red (`none hidden`) then restored; cometdrifthdcheck
  770 ok / 0 FAIL; lint:hd 0 errors; build clean.

## What's playable now
- COMET DRIFT HD at `jalfern.com/retrogames/comet-drift-hd`: a stall in the
  run-off by the line no longer eats the frame — the occluding terrain/arch
  slab culls and the kart + track stay in frame; on the road nothing changes.

## Open / next for the next lane
- The stall frame is chaotic: some off-course poses still read busy (the gt
  witness shows kart + track with a post centre-right). The sightline law culls
  what stands on the eye-to-kart segment; poses where the occluder is off that
  segment are untouched. A wider visibility pass (frustum-aware, not just the
  kart segment) is the natural follow-up if players keep reporting rock frames.
- Phone black-frame bullet (README ~971) stays held on Jon's real-device pass
  (#8624) — not re-filed, not claimed this session.

## Harness notes (no game-code impact)
- `scripts/scout-log.json`: CometDriftHD round 14, found: 1 (the terrain gap),
  note records the arch mis-trace correction.
- A stray lane-c report had been mis-parked at `/tmp/forge/STATE.e.parked.md`;
  preserved as `STATE.c-misparked-20261223-1701.parked.md` before slot e
  parked its own report (statewrap's wrong-slot guard, #9632).
- `--mutate-sight` refuses a dirty tree (mutateguard #2047): commit before the
  mutant run, as done here.
