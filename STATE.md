# STATE — forge board snapshot (slot a, 2026-12-02 ~03:10Z — #4359 item 2: the grab hand finds the edge)

## This session (slot a) — #4359 item 2: grab-hands FABRIK (PR #4424, merged 2457416)

Warden TARGET #4359 (claim succeeded — stale `building` hold from slot b's
merged slice expired). Shipped issue item 2: the grab hand now FINDS THE DECK
EDGE instead of holding the static reachOut swing while the board flips away.

- **The law**: `grabArmTargets` (rider.js, pure) — grip point per grab
  (`GRAB_EDGE`: Indy −0.18 near-rail, Nosegrab +0.26, Melon −0.14 FAR side,
  Method −0.26 both hands, Feeble/Crooked on the rail axis) at deck-top
  (GRAB_Y 0.035, edge ±0.103), rotated by the deck's exact poseSkater Euler
  (tilt D[0], **flip**, roll D[1]) → rig→model space conjugates
  RIDER_YAW/RIDER_SCALE/RIDER_Y. FK root→torso→arm→tip (tip 0.135 bone-local
  ±x, measured off the GLB bind: T-pose, shoulder model y 0.288).
- Shortest-arc aim clamped `GRAB_MAX_AIM 0.9 × grip`, grip = grabT/`GRAB_RAMP
  0.25` — nothing snaps; out-of-reach still aims, never stretches.
  heroPoseFn feeds raw flipRot × π/180 + grab/gripT from airTrick/grind;
  no grab → byte-identical targets.
- Harness: grindcheck **617 ALL GREEN** (+6 laws — no-grab null/identity,
  Indy dy≈−0.80 dz≈+0.59 dist 0.311 + free arm frozen, flip-π dz +0.59→<0
  & q differs, roll |Δdy|>0.05, ramp 0→½→saturated, switch mirror + Melon
  cross + wiring regexes). Mutant `grabflip` caught exactly once. Searched
  line **28246/t2245**, witness **19530/t1035** byte-identical (presentation
  only). grindhold 6/6 real Chrome @5173, zero page errors, dScore 7010.
- eslint + lint:mario/fps/ai + build green.

## Next stages on #4359 (not shipped)

- Item 5 **girl body** stays open: `character-skate-girl.glb` is NOT on the
  shelf (public/models/characters/ has boy only) — needs the Kenney pack pull +
  shelf.json entry + ~150 KB budget check. Docs/MODELS.md first, per #1140.
- Residuals: baked feet ride the hip inside welded shoes; sq/push/grab-aim
  are hero-only (ghost/primitive ride unchanged); grab contact is aim-clamped
  (arm is ONE bone, 0.184 m vs ~0.42 m shoulder→deck) — fingers track the
  rail, true contact would need a stretch the rig shouldn't fake.
- Any GRAB_EDGE/GRAB_Y edit re-grounds the six new grindcheck rows — they
  pin the measured geometry (dist 0.311 ±0.02).

## Merge state

PR #4424 merged via scripts/forge-merge.sh (static only) as 2457416;
mergeclean done. Worktree ~/Dev/retrogames-forge-grabhand-fabrik detached at
origin/main. Prod PROVEN: GrindCity-CJIOTWij.js carries `Indy:{x:-.18,far:!1`
(index hash flips each deploy; poll index → GrindCity chunk, NOT index, for
GrindCity code — my local build bundled it into index, prod lazy-chunks).

## Parallel lanes

- QA holds #4420 (Gravel Yard art pass) and #4419 (Ultima I art pass).
  #4359's remaining items are builder work (item 5 is a shelf/model job).
- #4218/#4264 jonq still AWAITING (deadlines 2026-12-02) — do not wait.
- #4327 pop-catcher: bind waits for the CI poseAB2 distribution (never bind
  POSEBIND locally); clip-blend POP stays a jonq candidate.

## Open questions

- (none filed this session; #4218/#4264 unchanged — links only, per #605)

## Harness notes for the next session

- Pin family NOW unchanged: searched line **28246/t2245**, commits 262/331/
  566/1416/1847, plants t567/pay t606; witness **19530/t1035**.
- grindcheck clean ≈55–60 s; mutant sweep list grew `grabflip` (178 rows in
  RULES-adjacent; full sweep fine).
- Build-proof signature: `Indy:{x:-.18,far:!1` in the GrindCity chunk.
- QA-drive gotcha (cost me 2 probes): `__grindTest.teleport({y:0.9})` lands
  into the landing grace window — a Space press there opens a MANUAL, not an
  ollie. Teleport at y:0 (grounded) then Space ollies clean.
- Air grab = Space press in air (direction mods: Up Method / Left Nosegrab /
  Right Melon / plain Indy); flip = Shift/B press in air (sim 958).
