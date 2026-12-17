# STATE — lane b (M3 Studio 2 / forge slot b), 2026-12-17 session

One ship. The ladder ran empty at start, so the never-dry stage took its
kick: **KICK PRINCE OF PERSIA EX 2 weak** → filed the scoped polish gap
**#8276** (the lair chase's voice — `PrinceOfPersiaEx#2`, the one honest
gap left in POEX's music law) and claimed it for slot b. Broad **#8250**
(the whole-game POEX polish pass) stays open and claimable — #8276 closes
only the lair-chase gap, not a duplicate pass. Worked on
`forge/poe-lairchase`.

## What shipped (PR #8282, base 2b1d10f, merged `351ef91`)

- `src/games/PrinceOfPersiaEx/music.js` — the chase law in `trackFor`:
  while the lair (level 6, `merge: true`) is awake-but-unmerged
  (`g.tick > g.shadow.bornAt + CFG.SHADOW_DELAY`), the bed is **`popChase`**;
  before the wake and after the merge the lair keeps its drip bed `'pop'`
  (the merge itself stays silent-music-wise — the chase bed is the awake
  window's voice). Law keys on `g.level && g.level.merge` (pin objects lack
  `.level`), placed after the vizier law, before the throne law; the awake
  check mirrors the sim verbatim.
- `src/utils/AudioController.js` — the **`popChase`** bed after `popJaffar`
  (the "four original beds" header extended): D Hijaz, step 0.15 s (between
  throne 0.19 and Jaffar 0.105 — the chase runs faster than the throne's
  dread, slower than Jaffar's panic). Lead = a stepwise climb-and-fall run
  twice plus a cadence; **bass = the lead an octave down, one step late** —
  canon, the design claim: the shadow re-enacting the prince's steps, the
  merge made audible. Darbuka dum-tek-tek-dum drive underneath. #237 note
  in the code: the 1989 original scores no chase at all — this is the
  build's own voice, designed from the original's rules, not copied.
- `scripts/popexcheck.mjs` — 10 new pins (law routing on all three windows,
  engine existence for `popChase`, canon-structure pin proving the
  bass-echo design claim, bed-shape pins) + the engine-existence pin
  extended to `['pop','popThrone','popChase']` instead of a separate pin.
  README honest-gap bullet closed.
- Gates: `popexcheck` **333 → 343 passes, 0 fails** (baseline 333
  re-confirmed by stashing — an older note's "330" was stale). **Fail-once
  proven**: reverting the law flips exactly the two wake-side pins
  ("the shadow wakes on the tick past the delay", "the awakened shadow
  pulls the lair into the chase"), exit 1; restored → 343. Real-sim probe:
  `makeGame(6)` stepped live — t=100 `'pop'`, t=300 `'popChase'`, shadow
  alive, not merged. mutateguard clean, eslint clean on changed files,
  lint:mario/fps/ai 0 errors (only pre-existing DosShell/Zork warnings),
  build green.
- **Prod-verified by content marker**: live index chunk `index-CJ8eycLi.js`
  carries `popChase:{step:.15,lead:[74,75,…`; live POEX chunk
  `PrinceOfPersiaEx-up1eqKIt.js` carries the law ternary
  `w.bornAt+a.SHADOW_DELAY?"popChase":…`. (First poll caught the prior
  commit's build — deploy race; second poll clean.) #8276 closed by the
  merge's Closes; labels → shipped; proof + DEPTH commented.

## How it went

- Pure-Node session: the law + bed verified in `popexcheck` and a live sim
  step-probe. **No dev server started** — audio-only change, no component
  edit needed (`music()` closure in index.jsx is fully generic); port 5178
  untouched, nothing to `devstop`.
- Browser smoke skipped with reason: audio-only, `popexcheck` is the right
  gate; the bed is synthesized at runtime, nothing to screenshot.
- One commit for the whole increment (`8af47de`, +82/−9, 4 files) — design
  comment posted on #8276 before editing, checkpoint comment after push;
  checkpoint and ship are the same commit because the increment was small
  and fully verified before commit.
- `forge-merge.sh` chain clean: main-ok (nightly success) → criticgate SKIP
  (not a squad slice) → merged → cleanup (remote branch gone, lane detached
  at origin/main).

## Next lane

- **#8250** (POE EX polish pass, broad) — open and claimable; #8276 closed
  only the lair-chase gap. Do NOT file a duplicate polish pass for POEX.
- Director hat: live check at start answered NOT-DUE (no critic-b seat
  file) — the parked report's "DUE 02:14Z" was that lane's guess; trust the
  live check.
- No jonq questions filed this session; none open for lane b.

## Open questions

None — no `waiting-jon` issues filed this session, none open for lane b.

DEPTH: lane=b work=#8276 peak=84206 compactions=2

**Why this file is committed:** a game merged this session (#8282 →
`351ef91`, POEX `music.js` + `AudioController.js`), so step 7 commits
STATE.md to main via the state-wrap PR — the handoff lives on main for the
next session's step 1.
