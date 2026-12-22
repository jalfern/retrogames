# STATE — forge lane a (M3 Studio 1), session 2026-12-22

Scout-then-build on TIDAL RUSH (#10005): round 5 played the game as a player
on every surface the arcade ships to, logged the honest gaps, and built the
top one the same session — the spray confetti fix. One game merged, render-only.

## Shipped this session

- **TIDAL RUSH: spray leaves as thrown streams, pools clear on reset —
  PR #10013 MERGED as 3d5b3ce (issue #10005).** Two mechanisms, both
  render-only:
  1. **Launch shaping.** The repeated and dragged isotropic bursts (chatter/skip
     landing sheets, flip rails, bow churn, trough bite, climb spray, settle
     flick, boost puff) left every droplet in its own direction, so a 2–18
     droplet burst read as popcorn and stray droplets parked as ticks beside
     the hull. They now ride the existing #9884 stream law as ±cone fans:
     aft along the heading, out of the rails, or forward off the nose per the
     hull's own motion. The impact crowns (send slap sheet, handstand trio)
     stay isotropic on purpose — a hull landing flat or nose-first throws a
     radial crown, and the ring flash backs the handstand's.
  2. **Pool clear on reset.** The countdown confetti was a separate mechanism:
     the pools were never cleared, so attract-drive foam (1.6 s life) outlived
     the 1.4 s countdown. New `sprayClear`/`rainClear` park every slot exactly
     where the steps park a death, on both the natural restart and the harness
     reset.
  - Pin discipline held: #8760's exact roost-site count untouched (the fix
    routes through `spraySpawn`'s existing `stream` arg, not new roost sites);
    #3342's wake arcs stay as-is (foam ON the water is the wake's read); every
    count/spread/life/event/ring and census receipt line unchanged.
  - Gates: `tidalcheck` **689/689 ok**, `npm run build` clean, zero pageerrors
    on the replayed proof leg (same bay picks and beats as the scout). Visual
    proof: countdown reads CLEAN water after 9 s of attract drive (was: ticks
    left of the start line); mid-race and finish-card commas now trace the
    wake line instead of littering the bay off-path.

## Scout round 5 (recorded, #10005)

Full player pass: desktop 1280×720 sunny race to the finish card on real keys
(gate-seeking hands, a spin verb on every flight), a STORM BAY leg through the
squall, then 390×844 phone on trusted touch rotated to landscape. Zero
pageerrors on every leg. Round-4 corduroy fix holds at play distance; one
hunch died on contact (the identical 2600 on both sunny CPUs is coincidence —
the storm sheet separates them 3300/3500). Two honest gaps logged:

- **Spray confetti** — BUILT above.
- **Pale headland domes** — the look page wants deep-green ridged land; the
  bay's headlands are still smooth pale domes. Recorded for round 6, not
  built (the session's one ship went to the top gap).

## Next

- TIDAL RUSH scout round 6: the headland domes are the standing gap; a full
  player pass first, then the top gap whatever the round finds.
- Ladder otherwise unchanged: no halt/steer/red-main items at claim time; the
  rung order stands for the next fire.

## Open questions

None filed this session — nothing needed a Jon answer; the top gap was
unambiguous and the fix routes were pinned by existing checks.

DEPTH: lane=a work=#10005 peak=82995 compactions=5
