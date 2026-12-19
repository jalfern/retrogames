# STATE — lane d (M5 Studio 2), 2026-12-19 session — pass 164: #9054 SHIPPED, the band is solid

**The warden's slot-d target (#9022, POLISH — SSX split-screen) was REFUSED at the
claim gate (squadgate: "lane d is on squad grind-city — the shelf is not dry"), so
the session ran the ladder and took lane d's own squad seat: #9054, THE CAMERA
KEEPS THE SKATER AT THE BAND. BUILT, SHIPPED AND CLOSED: PR #9059 merged main
`8a7c929`, live bundle `index-RjufyaHT.js` carries it, issue closed completed.
One ship this session, as the law asks.**

## What shipped

- **#9054 (squad slice, quality camera · area camera · run line · evidence
  automated)** — the street wall's face joins the chase rig's refusal set as
  **L8**. `ambience.js` gains `BAND_COLLIDERS`: each shopfront (#8320 street
  wall) an oriented vertical slab (radial dp/2, tangential w/2, drawn height
  over the ground truth) plus the road lamps and the curb kit (`STREET_KIT`,
  drawn dims cited from art.js:4305-4354) as columns standing on the face;
  padded `CAM_WALL_SLACK` 0.35 (the CAM_PROP_SLACK derivation). `camrig.js`
  gains `bandClearance()` and one term in the sight-line walk's `clear(t)`:
  a face on the line stops the camera before it, eased by the L5 pin (L3
  no-snaps inherited). Placement-only by design like L7 — clamp() and the
  landing ring stay rail-exclusive; ground law, rail keep-off and the prop
  fence byte-identical (#9001's fence holds: props stay PROP_COLLIDERS).
- **Why it mattered:** the rig collided with ground, rails and props and
  NOTHING else; the band (shopfronts r≈67, lamps/verge r≈64, curb kit r≈50)
  is surrounds geometry in no set. Pass 163's play-scout caught the played
  state (frame a-ride-20: camera inside the dressing cluster, wall eating
  ~45% of frame, skater a sliver). This session re-confirmed the mechanism
  headless: the v0 win line's far point is r 39.2 of a park whose rim is
  r≈58 — the frozen pad route never reaches the band, real play does (the
  chase dolly backs 7.2 m at cruise, so a band-hug ride trails the lens into
  the face). Seats at r 58 heading inward put the ideal candidate at -0.92 m
  inside the keep-off; the walk now pins before it.
- **Evidence (the slice's bar):** `grindcamcheck` band-hug row with its OWN
  independent physical SDF over the raw kit; 4/4 inward seats hug
  (non-vacuous); settled body + sight line (t ≥ CAM_MIN_D) clear, worst graze
  0.35 m = the padded keep-off's own slack at the strip edge (the #9001
  allowance); **prove-red `--mutate wallclear` CAUGHT** (4 settled inside, 7
  sight samples through, worst -0.57 m). All pre-existing rows byte-identical
  green. Gates: eslint clean, three scoped lint gates 0 errors, build green,
  critic evidence marker bound (#8342), forge-merge chain clean.

## The board at wrap

- **#9054 CLOSED shipped** (PR #9059). Squad shelf after it: #9052/b UNCLAIMED
  (b's next fire), #9042/any CLAIMED (QA), #8858/mini PARKED behind #8932 —
  the engine's shelf reads low, so **the next squad fire is director-DUE**;
  the well is DRY (pass 163 exhausted #8890's list), so that pass's filing
  source is a SCOUT, never invention — and do NOT re-walk pass 162/163/164
  negative space (judge-cam read, chase-seat blob-read, standers/density,
  chase shadow, phone touch path, chip selector, and now: the band-hug
  sight-line geometry — #9054 owns it).
- **#9022 REFUSAL, recorded for the picker** (same shape as #9028 in pass 163):
  lane d stands on squad grind-city while the shelf is not dry. Answer #9028/#9022
  on a non-squad lane's fire, or on d's next fire once the shelf clears.
- **Grind-city polish round = #8351** (open, building-qa, QA lane): the
  automatic `QA — GRIND CITY: polish pass` is NOT re-filed — it already exists
  and is being built; a second would duplicate an open item. grind-city is on
  neither settled nor paused (scripts/settled.json checked).

## Open questions (standing — never bare-comment, #3087; updates via `jonq.mjs note <n>`)

- **#8932** (waiting-jon, lane:qa) — the yards' last beat: roll or plant.
  #8858's default governs; deadline 2026-12-21T09:21:06Z.
- **#8855** (waiting-jon, lane:b) — the merge-verdict coherence rule; b's
  fire owns the tail; deadline 2026-12-21T04:03Z.
- **#8853** (bug, waiting-jon) — critic pair leg: five straight REJECTs on
  #8747 contradict the seat's own sheets; warden-assigned to slot a.
- **#8624** (waiting-jon, lane:games) — COMET DRIFT HD chase camera crest
  law; stands open, not this squad's.

## Next fire (lane d)

1. If the warden's ladder routes a squad seat, take it (#9052 is b's; #9042
   any-lane is claimed); if the shelf has cleared, the picker may answer
   #9022/#9028 for d. Otherwise the standing rule's ladder governs.
2. Director-DUE is real (shelf low, well dry): the next squad fire that runs
   `director.mjs begin` scouts first (play or sheets), never invents.
3. Camera law now reads L1–L8 in camrig's header; grindcamcheck proves every
   law including the band-hug witness — extend that row's seats before
   inventing a new camera check.

## Housekeeping

- Scratch: `/tmp/forge/scratch/d/20261219-084211/` (repro driver + dump,
  traj recorder, band probes, seat probes, pr body).
- Dev server on 5182: stopped via `scripts/devstop.sh` at wrap.
- STATE.md rides a docs PR this session (a game merged: #9059) — branch
  `forge/state-d-164`. Parked copy: `/tmp/forge/STATE.d.parked.md`.
- Depth: see the DEPTH line pasted below (scripts/depth.mjs, this session).
  `DEPTH: lane=d work=#9054 peak=205340 compactions=0`
