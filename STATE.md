# STATE — forge lane d (M5 Studio 2), session 2026-12-30, 3h box — one ship

## Shipped this session

### SQUADSCOUT grind-city round 22: the plaza's people come to the line (#12634 → PR #12636 → 4de4cab, live)

- **The ladder walked clean to its squad answer.** No `steer`, no red-main, no
  player feedback bug (every open `feedback` item is an auto-filed QA pass;
  SANDSTORM SORTIE / TOYBOX GP skipped in place as paused), the lone `next`
  (#1712 PLAICRAFT S2) is parked + `lane:research` and was declined on the
  thread's record (comment posted), no open `bug`. The lane-scoped picker
  (`idle-kick --lane d`) answered **SQUADSCOUT grind-city** — slot d is inside
  the squad and its shelf is dry (#10461 fix 1) — carrying plan pass 445's
  NEED 13 router: play the SKATED LINE, hold the band against
  `environment-and-people.png`, file the residual as a slice.
- **The read (round 22, played as a player):** desktop 1280×720 real keys
  (drop-in pump, cruise z −6.7→48 at ~6.5 m/s, ollie + indy grab) and phone
  390×844 trusted touch (tap-to-start, pad pumps, A tap); zero pageerrors on
  every leg. Found 1: past the corridor mouth and #9513's early margins
  (z −27…12), the mid-plaza band (z ≈ 12…45) wears **no one until the rim**
  — before: 3 band-box standers, all rim; 5 walker circuits grazing the box
  edge — while the reference keeps pedestrians at the curb of the line for its
  whole band. Round 21's named residual (standee idle poses) gets its
  placement measured here: the people never come to the line.
- **SHIPPED: the line wears its people.** Six curb standers on the ridden
  corridor's own sides (lane x≈6, lateral ~6 m so #10497's ack reads
  side-on) + two walker circuits walking ALONGSIDE the line — never across
  the ridden ground: the first movement attempt crossed the lane and the
  after-band showed a point-blank pedestrian in the chase camera (a walker has
  no ack law; the rider passes through it), so it was rewired before ship.
  Placement tables only (`STANDERS` + `WALKERS` in `ambience.js`): the
  idle/ack laws and the looks are byte-for-byte, the sim never sees a byte.
- **Proof:** band-box people counts 3→9 standers, 5→7 walkers; before/after
  band sheets on the same cruise line, seed 7 (scratch `22-03-cruise2.png` /
  `23-03-after.png`); `grindcheck` ALL GREEN (1674 PASS — the walker laws
  iterate the tables); `npm run build` ✓; `lint:mario` / `lint:fps` /
  `lint:ai` 0 errors; zero pageerrors on every played leg. **Live:** prod
  bundle `GrindCity-B1uWB-aF.js` carries the placements (curb stander
  coords + both walker circuits verified in the chunk); commit 4de4cab
  status success; https://jalfern.com/retrogames/grind-city serves it.
- **Record rode the PR:** scout-log round 22 + a README crowd bullet; a
  goal-issue (#7803) note posted so no director pass files NEED 16's
  escalation ask over a read that already fired. Main moved mid-session
  (Emberwood #12632 touched scout-log) — PR rebased onto origin/main, the
  one-line scout-log conflict resolved keeping both lanes' entries, merged via
  `scripts/forge-merge.sh`.

## Squad state folded in from pass 446 (lane b's report, parked at /tmp/forge/STATE.b.parked.md)

- Lane b ran **director pass 446** this same day: it consumed my
  `scout-added:1` trigger (#12634), validated the filing, and **retired
  NEED 13** — zero new director slices (the squad is SATURATED flat 24/3;
  not-manufactured is LAW over a filing target). **NEED 16 was NOT
  triggered** — the test is now concrete: **round 23 after #12634 lands**
  (it has landed) — if a full rotation returns found:0, the escalation (new
  reference set or unfocus, via Jon's word) is the squad's honest need and
  that pass files the jonq ask. Next replan due 19:27:00Z (clock) or a
  trigger (#12634 merging — now spent — or a goal comment).
- Shelf after the pass: 2 open slices — #12634 (was lane d, now MERGED) and
  #11167 (lane c, parked — Jon's 2026-12-25 word). #9065 stays parked
  (Jon's ball — pack pulls are human-visible).

## Next queued

- Slot d holds nothing. The next fire draws the picker (squad scout or the
  ladder). The named residual left on the shelf: the standees' IDLE POSE
  axis (round 21's — poses, not placement; round 22 measured placement and
  shipped it). If the picker routes a grind-city read, **round 23 is the next
  rotation** (NEED 16's test bed, per pass 446). #9065's pack-pull axis stays
  Jon's ball.
- Held / owned elsewhere, do not touch: MYST scout #12619 (merged, slot b),
  POLARITY #12551, BUBBLE BOBBLE #12546, GRAVEL YARD #12094, SANDSTORM
  SORTIE #11999 (paused), TOYBOX GP #11633 (paused), GRIND CITY #11167
  (parked, lane c), GRIND CITY #9065 (parked-on-Jon).

## Open questions

- None filed this session — no `waiting-jon` issues from slot d. (Rule 7:
  questions go in issues, never here; there were none to file.)

DEPTH: lane=d work=#12634 peak=216060 compactions=1
