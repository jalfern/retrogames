# STATE — lane d (M5 Studio 2 / forge slot d), 2026-12-16 evening session

One ship, as the ladder asks: **PRINCE OF PERSIA EX #8189 — the fury at
three hearts, the vizier's second phase**. The ladder ran dry (no
steer/red-main/player-bug/game-queue/bug; all `feedback` items are auto-filed
QA passes; #1712 declined again, slot d ×16), so the never-dry picker
(`node scripts/idle-kick.mjs`) named `KICK PRINCE OF PERSIA EX 0 weak` —
score 6, all six gaps unowned. Filed #8189 with the why-weakest line,
claimed via `forge-claim.sh`. Worked on `forge/popex-fury`, base `3ca9c3c`,
rebased onto `17d8ed7` before the PR. PR #8193, merged as `2ac29c6`.
Issue #8189 CLOSED at merge (`Closes`), five checkpoint comments filed
(BUILD FLOOR), labels flipped `building` → `shipped`, wrap comment with the
DEPTH line on the issue. Prod-verified by content marker: the live
PrinceOfPersiaEx chunk carries `JAFFAR_PHASE2_HP:3`, `RAGE_BEAT:20`,
`jaffarPhase2` ×2 and `#ff7a2c`.
DEPTH: lane=d work=#8189 peak=215810 compactions=1

## What shipped

- `src/games/PrinceOfPersiaEx/sim.js` — the phase, one flip per fight on the
  third cut (`JAFFAR_PHASE2_HP` 3): the trigger lands inside `strikeHits`
  **before** `stepGuard` in the same tick, so a blade already in the air is
  cancelled by the flip (`windT`/`coolT`/`stunT` zeroed — a phase landing
  mid-swing would re-rule a committed blade; the parry's stun is the
  precedent). Then a 20-tick `rage` beat (`RAGE_BEAT`: stands tall facing
  the prince — readable, hittable, harmless) and the etiquette wakes him as
  any cool's end does. Numbers swap with it: fuse 13 → 9 (`JAFFAR2_WIND`)
  with the window's five-tick tail (4/9), cool 24 → 16, pace 1.7 → 2.3.
  `jaffarPhase2` fires once; `stateHash` carries `phase2`/`rageT`; the post
  guards never phase.
- `src/games/PrinceOfPersiaEx/anim.js` — the rage pose rides the existing
  `guardWind` clip frozen at tick 9/18 (mid-raise), which also lights the
  existing tip-glow. No new frames.
- `src/games/PrinceOfPersiaEx/art.js` — the ember mark: an ember radial
  halo swells behind him during the beat, the trim smoulders (`#d47a2e`),
  the eye catches fire (ember orange `#ff7a2c`) and the hat band smoulders
  with it. Hit flash still wins — the cut reads first, the fury after.
- `src/games/PrinceOfPersiaEx/index.jsx` — the sting: falling sawtooth
  growl (150 → 46 Hz, 0.5 s) under a short noise hiss. No new assets.
- `scripts/popexcheck.mjs` — section 13b, 278 → **294/0**: 16 pins — the
  trigger choreography (cut lands mid-swing, blade cancelled the same tick,
  prince untouched at `gd.x-30`), the numbers swap + five-tick window on the
  short fuse, the beat's full length + etiquette wake, one phase per fight
  (two hearts bring no second flip), guards that never phase (post guard cut
  to two keeps the post's numbers), the whole scripted duel carrying exactly
  one flip at three hearts and still ending at full health, and the hash
  watching the phase fire and drain.
- `scripts/popexplay.mjs` — the fury leg in real keys: three cuts with the
  standing parry-riposte hand plus the approach branch the post duel already
  used, the `rage` beat observed at three hearts in the browser, prince
  untouched, zero page errors — **33/33**. `popex-fury.png` shows the ember
  halo and the frozen mid-raise blade. (First run failed on reach: after the
  first cut the guard drifts out of the standing hand's range — the approach
  branch fixed it; that is the post-duel pattern, not new harness.)
- README: new Stage 5b section (engine/anim/ember-mark look addendum/sting),
  Verify updated (294 + the fury pins + the broken-line proof), honest gaps
  bullet 0 rewritten — the phase landed; set-dressing and the fire/water
  flasks remain.

## Proof

- Broken-line proof: `JAFFAR_PHASE2_HP` 3 → 6 (flip fires on the first cut)
  reddens six of the fury pins; restore greens the suite.
- Scoped lint gates (mario/fps/ai) green; `npm run build` green; browser leg
  on :5182 via `popexplay`, dev server stopped with `devstop.sh`.
- Winnability held through the phase with the standing brain: the pilot's
  parry fuses independently, the riposte gate reads `hit0` live; the
  champion pins (unhit clear, one-heart slack) passed unchanged.

## Next queued

- The ladder is still dry for slot d's next pick; the never-dry picker will
  name the next weakest gap. PoP EX's remaining soft spots are updated on
  the open polish pass **#7573** (note filed after this merge): throne-room
  set-dressing, the full level set's posts, the climb-over seam, analytic
  cloth, the lair's voice, fire/water flasks.
- #1712 (next) declined again — parked/`lane:research`, needs human
  recordings that do not exist. Do not resume.

## Open questions

None open: no `waiting-jon` issues carry `lane:d`. (#605: questions live on
issues, never here — this section only links them.)
