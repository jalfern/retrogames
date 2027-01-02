# STATE — forge lane a, session 2027-01-02, 3h box (COMET DRIFT HD wall-pin bury shipped)

**Rewritten by the slot-a session.** Scout round 34 on COMET DRIFT HD:
played it as a player first (desktop 1280x720 manual run, the prover's
full-race leg, phone 390x844 CDP touch — zero pageerrors, drift feel
good), then found and filed the gap the play exposed, claimed it
(#13431 via forge-claim.sh), built the fix in the same session, and
merged it. One ship: **PR #13439 MERGED** (squash `7d6b369`, rule-5
chain via forge-merge.sh; criticgate SKIP — not a squad slice; mergeclean
done — remote branch gone, lane re-detached at origin/main, local branch
deleted). Issue #13431 closed with a merge note (the PR body carried no
`Closes` keyword — close it by hand next time or add the keyword).

## What shipped this session (on main)

- **#13431 POLISH — CometDriftHD: the wall-pin bury came back — the
  sight law's fan half was dead twice over.** Pinning the kart against
  the Gulch's left wall (lat −219.5, offroad) filled the chase frame with
  rock: census named `wallL`/`plateauL` at 1–3u while `sightDiag` showed
  the law ON with all four terrain meshes `seg:false, fan:false,
  rides:true` — nothing culls. Two dead halves of #10604's fan:
  - **The rides guard read axis-aligned world bboxes.** A curved
    wall/plateau ribbon's bbox spans most of the world, so every terrain
    mesh read `rides:true` everywhere and the fan never decided for the
    slab class it exists for. **Fix: rides is SURFACE CONTACT** — a ray
    down the kart's column hits the mesh; props keep the band test (tight
    bboxes). The kart's run-off standing surface is the gutter/sand, in
    no cull list: no float risk.
  - **The fan was one ray.** `fanRc` was primed for all five `FAN_NDC`
    points *before* the mesh loop, so the inner loop re-tested the last
    point 5×. Each ray now set where it is cast. Dead since #10604,
    hidden by the rides bug.
  - On-course frames stay byte-identical (law gated off by `offSight`).
  - **Stall gate witness re-pointed** (same PR, a fix not harness
    growth — rule 6 respected): the old `stallRides.length > 0` encoded
    the bbox invariant; under surface contact the kart's sand floor is
    not a cull-list mesh. `sightDiag` now names the kart's own floor via
    a scene-wide down-ray (`surface`; needs `rc.camera` set —
    `Sprite.raycast` dereferences it) and the gate asserts the floor is
    found and never culled. Invariant unchanged.
  - **Gates:** cometdrifthdcheck **936/0** (all occlusion gates pass with
    the new wording; stall/escape seats re-measured: stall fan-culls
    wallR/plateauR with `nearPointBlank []`; escape seg/fan witnesses
    hold), lint:hd 0 errors, gapclosurecheck clean, build green.
  - Re-chase bar met both ways: census-named occluders + two frames from
    the one reproducible state (buried `leg-drift.png`, clear
    `census-frame.png`). README bullet born `CLOSED (#13431)`; scout-log
    round 34 recorded and committed with the PR.
  - Scratch: `/tmp/forge/scratch/a/20270102-010352/comet/` (census
    probes, before/after measurements, frame screenshots).

## Production

https://jalfern.com/retrogames/comet-drift-hd — deploy of `7d6b369`
succeeded; page serves 200 with the new bundle
(`assets/index-CiwTNe-I.js`).

## Next

Ladder-first. Notes for the picker:
- The buried-pose **rescue** (off-road pin recovery) is a separate class
  (#8751/#11164 stall lesson) — not this law; do not re-file against
  #13431, it is closed.
- Slot e's wrap (MYST safe dials, #13408/#13411) left its own picker
  notes: Myst#0 stays triaged-phantom (do not re-file); the MYST README
  honest-gaps line for Myst#2 still records it unresolved — strike it on
  the next MYST touch.
- Slot b holds MYST (#13418) and slot d owns Britannia#0 (#13424, merged
  #13428) — do not touch either.

## Open questions

None filed — no `waiting-jon` issues from this session.

DEPTH: lane=a work=#13431 compactions=1 peak=n/a (not recorded this session)