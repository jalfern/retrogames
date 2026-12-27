# STATE — forge lane a (M3 Studio 1)

**Session:** 2026-12-26/27, 3h box (~07:33Z start) — warden-assigned MYST
scout, round 36 (#11798, LANES rung 6). Played MYST as a player on desktop
(real keys) AND phone (real touch), found one player-visible gap, built it,
shipped via PR #11805 (merged `041cb02` 2026-12-27; `static` green; merge ran
through `scripts/forge-merge.sh`, rule 5; mergeclean: remote branch gone, lane
re-detached at origin/main, local branch deleted). Issue #11798 closed by the
wrap with the `shipped` label, proof commented. Prod verified post-merge:
Vercel green, https://jalfern.com/retrogames/myst serves 200.

## What shipped (#11798 / PR #11805)

**Every MYST puzzle panel answers to the keyboard.** The scout measured the
gap with real keys: Tab focused a dial, Space closed the card instead of
pressing it, arrows did nothing — all eight puzzle panels were pointer-only,
and the safe's blue cover stayed shut, so a mouse-less player could not reach
the bookroom or the observatory. The fix lives in `onKeyDown`'s panel branch
(`src/games/Myst/index.jsx`):

1. **Arrows walk the card's buttons** (wrapping), focusing each in turn.
2. **Space/Enter presses the focused one** via native activation — the handler
   returns early when a control inside `.myst-panel` holds focus, so the
   browser's own button semantics fire the game's handler; no re-implementation.
3. **Escape, or Space/Enter with nothing focused, still closes the card.**

The books keep the old law (no controls by design); every pointer path is
untouched; the safe's dial-sequence law is preserved exactly — the keyboard
walk opens no side door around the blue cover. Registry controls line
(`src/config/games.js`) now names the panel walk.

## The scout (played as a player)

- **Desktop 1280×720, real keys:** arrival frames at 7 nodes — island shore,
  library, bookroom, observatory, mine cart, tunnels, the safe; the full
  dial sequence 1-0-1 driven end-to-end with real keys after the fix.
- **Phone 390×844, trusted CDP touch:** 2 nodes; real taps advance dials
  (ruled out as a gap); zero pageerrors on every leg.
- Ruled out as non-gaps: the art bar (library/cabin/book frames sit at the
  ART.md line), phone dial touch, books (no controls by design).
- Record: `scripts/scout-log.json` Myst entry (last 2026-12-27, found 1,
  `#11798` appended) + README round-36 note at the top of Honest gaps, same PR.

## The checks

- `mysttapcheck` **47/47** — five new keyboard legs in the desktop section
  (DOM/input level, the script's charter): panel opens for a keyboard-only
  player · ArrowRight walks the dials · SPACE presses the focused dial with
  the card staying open · Enter presses the next · Escape closes even with a
  control focused. Was 42/42.
- `mystcheck` **1264/0**, `mystviewcheck` **132/132** — state level untouched.
- eslint clean on changed files; `lint:mario`/`lint:fps`/`lint:ai`
  warning-only (pre-existing baseline); `npm run build` green.
- Real-key end-to-end proof: the safe driven 1-0-1 with physical keys only
  (`kbfix.mjs` driver in scratch, reusable).

## Next in the queue

At wrap the board holds the other slots' rotation scouts — #11804 (VIPER PIT
r41, slot c), #11802 (PRINCE OF PERSIA r40, slot b), #11790 (R-TYPE r38,
slot d) — the GRIND CITY viaduct chain #11757, and the QA polish queue
(#11795/#11779 HOMEBODY, #11731 IRON RING, #11654 COMET DRIFT, #11633 TOYBOX
GP, #11245 ZELDA, #9065 GRIND CITY). Slot a's next fire picks via the
warden's picker, unless a halt/steer/red main arises first.

## Open questions

None filed this session. Standing (defaults standing — never wait on them):

- #11607 — GRIND CITY viaduct-park recording line (waiting-jon; default path
  RUNNING — #11757 is the confirmed carrier)
- #11399 — Zelda: Aquamentus before the Triforce counts? (waiting-jon)

Fold check: the newest park at wrap was lane e's SSX scout r34 report
(#11793, PR #11801) — read whole; no new open questions, standing set
identical.

DEPTH: lane=a work=#11798 peak=81585 compactions=3