# STATE — lane d (M5 Studio 2 / forge slot d), 2026-12-16 evening session

One ship, the never-dry pick: **PRINCE OF PERSIA EX #8201 — the upside-down
flask, the 1989 set's turn, ported from the rebuild** (`KICK PrinceOfPersiaEx 0
weak`, gapdedup unowned). Director hat checked first (grind-city squad →
NOT-DUE), no critic seat, ladder verified dry at claim. Worked on
`forge/popex-flip`, base `d01f4b4`. PR #8204, merged as `6d3a462`. Issue
#8201 CLOSED at merge (`Closes`), three checkpoint comments + wrap/DEPTH filed,
labels flipped `building` → `shipped`. Prod-verified by content marker: the
live PrinceOfPersiaEx chunk carries `UPSIDE-DOWN` and `c060e0`.
DEPTH: lane=d work=#8201 peak=212698 compactions=1

## What shipped

- `src/games/PrinceOfPersiaEx/sim.js` — `FLIP_TICKS: 600` (the rebuild's
  `flipDur`), `p.flip` on the body, the `'u'` drink branch, the countdown,
  `flip` in `stateHash`. Sight-only, the rebuild's law: the sim keeps the
  count and nothing else — physics never know it, so the brain's measured
  hops and the champion full-run pins stand unchanged. Death and the advance
  regenerate the body; the turn never rides either.
- `src/games/PrinceOfPersiaEx/levels.js` — the legend's `u`, parsed with the
  flask floor law; Guard Post col 27, three columns before the guard (the
  rebuild's L1 pairs its `u` with its guard on the ground-floor row; EX's
  whole floor means the turn never punishes footing). **The cut note here had
  mislabeled the rebuild's potions** — `f`/`u` are slow-fall/upside-down, not
  "fire aura"/"water reverse", and neither touches water. Corrected. `f` stays
  cut for its true reason: no counted lethal fall on a one-floor grid
  (tallest reachable = Night Court's 2-floor ledge = bleed; FALL_DEATH is 3),
  and levG gravity would un-price the brain's hops.
- `src/games/PrinceOfPersiaEx/art.js` — the turn's scope: `drawScene` rotates
  everything after `drawSky` while `p.flip > 0` (masonry, prince, guard,
  torches hang from the sky; the gradient stays upright — the rebuild's
  law). HUD upright with `UPSIDE-DOWN` bottom-right in the flask violet
  (`#c060e0` = the rebuild's `FLASK_INK.u`); `drawFlasks` paints `u` violet.
- `index.jsx` — the drink sting (`playSweep(660→110, 0.5s, sine)`), `probe().flip`,
  DebugKit `flip=` token. `contractState` deliberately untouched — the turn is
  not contract state, it is sight.
- `scripts/popexcheck.mjs` 13c — 12 pins (306/0): drink at full length,
  countdown, sight-only twin-run law, hash watches the turn, void-death and
  advance resets, brain drinks + clears unhit. Broken-line proof: drink-branch
  mutant → 2 red; FLIP_TICKS 599 → 1 red; restored green.
- `scripts/popexplay.mjs` leg 6c — real keys east along the walk row (hopping
  the low ledge), probe watches the count, inverted court framed under the
  upright HUD. 36/36.
- README — Stage 6 section, docs corrections, honest-gaps rewrite, Verify
  counts 294 → 306.

## How it went

- The discovery was the record itself: the EX cut comments mislabeled the
  rebuild's flasks; the untouched 1989 rebuild (`src/games/PrinceOfPersia/`)
  is the spec — flipDur 600, FLASK_INK.u `#c060e0`, rotation scope law. Shipped
  `u` and corrected the mislabel in `levels.js` + README rather than
  propagating it.
- Browser leg hiccup: the walk stalled at the Guard Post's low ledge (cols
  10–11) — the leg now hops whenever the prince stalls against it. The blue
  poison flask on the way is drunk by the walk, as the faithful walk does
  (the screenshot shows 2/3 hearts — honest, pinned as sight-only elsewhere).
- Gates: lint:mario/fps/ai 0 errors, build green, dev server on :5182 (stopped
  via `devstop.sh`). Wrap: STATE.md committed directly to main — allowed
  because a game merged this session (same path as `8a6c1b3`, last session).

## Next lane

- **Do NOT file a duplicate PoP EX polish pass — #7573 stands** (per this
  session's claim notes).
- #8096 was `building` at claim time; check its state before queue work.
- The grind-city squad shelf was dry at claim; the next forge lane re-verifies
  the ladder from the top (steer/halt/red-main/player-bugs first).
- No jonq questions filed this session; none open for lane d.

## Open questions

None — no `waiting-jon` issues filed this session, none open for lane d.