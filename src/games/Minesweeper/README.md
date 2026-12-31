# Minesweeper

`/minesweeper` — the arcade's logic-only title. Three difficulties
(COLT 9×9/10, SAPPER 16×12/18, GENERAL 22×13/26, ~12% density) plus a Custom
field (#10954 — WIDTH/HEIGHT/MINES steppers), every board
**guess-free by construction**: the generator only ships a board after a solver
playing *only the rules the player learns* proves it closes with zero forced
guesses — and re-proves it with the shortcut (chording) **forbidden**, the
slack gate. Cursor-play (arrows/WASD + Space to dig/auto-chord, `B` to flag),
tap-to-dig on the canvas, attract autopilot, `?` pause, mobile pad. The
marquee wears its doors (#11036): four tap targets — COLT / SAPPER / GENERAL /
CUSTOM — ride the copy stack, so a phone reaches every field the keys open.

## Look (docs/ART.md Rule 1)

- **What the player should remember seeing.** A slate tile board under a
  blinking cursor — every dig either a flood of open soil or a red flag claim,
  on a field that never lies (guess-free by construction).
- **Technique:** flat 2D shapes on a 2D canvas at device resolution — bevels,
  seams and grain painted per tile; no sprites, no assets. Clue digits are
  7-segment glyphs drawn as ink bars, the same LED family as the HUD counters.
- **Palette and light:** night desk — ground `#0c101f`, slate tiles in the
  `#333f5f` family, soil voids `#0b0e1d`. The three carriers: the cursor's
  amber `#ffd23e`, the flag's red `#ff5d6c`, the clue's per-digit colours.
  One cool overhead light — bevels shadow top-left, catch-light bottom-right.
- **The one thing that gets real care:** the cursor. It blinks on the sim beat
  and flips hue with the mode — amber/white when it digs, flag-red/white in
  flag mode (#10944) — so the verb you are about to commit is legible at a
  glance, and the mode you are in never has to be remembered.
- **What it must not look like:** not Galaga's neon space (no glow or scanlines
  over the field), not IronKeep's torchlit stone (no warmth on the board) —
  Minesweeper is a cold, exact instrument panel.
- **Ours:** the 1990 office classic is the feel bar; the tiles, grain and LED
  face are this shell's own painting.

### The Custom surface (#10954)

The fourth marquee door — `4` / `C` — opens a setup
surface, not a fourth difficulty. Three stepper rows (WIDTH / HEIGHT /
MINES) in the shell's own instrument language: the selected row wears the
cursor's amber, its value is an LED-bar glyph pair like the HUD counters,
and the unselected rows sit in the slate family one step down. Left/right
steps the row (shift = 5), up/down walks the rows, Space digs in, Escape
returns to the marquee — the pad's arrows and A carry the whole surface, so
phone and desktop drive one instrument. A live density readout (mines /
cells, percent) sits under the rows in the same amber-on-night; the board
behind the surface stays the frozen demo field, exactly as the over screen
leaves it. The surface must not look like a form: no text inputs, no
browser chrome — it is the cabinet's own panel, and it blinks on the sim
beat like everything else that means "you are here".

The marquee wears its doors (#11036): four chips — COLT / SAPPER / GENERAL /
CUSTOM — ride the copy stack in the same slate-and-amber family as the
steppers, and the surface answers a tap on its way out (◀ MARQUEE). A phone
tap and a desktop key drive the same door, from the first tap to the last.

The door you last went through wears the amber (#11047) — the same
"you are here" the Custom surface's selected stepper row wears, never a
different instrument: `border-amber-300/80` + `bg-amber-300/10` +
`text-amber-300`, the unselected chips one step down in slate. The cue
rides the run, not the screen visit — opening Custom and backing out
leaves the last field's chip amber — and a cold cabinet checks COLT,
the field any key or tap starts, exactly as the original's menu checks
Beginner. No blink: the cursor's sim-beat pulse is reserved for the cell
under the cursor; the marquee's answer is the steady amber, like the
stepper row.

## The contract that keeps it honest

The solver is the gate, so **the solver must not be its own referee.** That
line is the whole design, and every bug this title has had is the game crossing
it.

- `minefield.js` is pure `(state, input)`: generator, rules (`dig`/`flag`/
  `chord`/`step`), the zero-guess solver (`solve`), the attract autopilot
  (`nextDigs`), and `stateHash` for the determinism check.
- **Every derived cell carries a witness.** `plan` entries are `{x, y, rule}` —
  `single-mines` / `single-safe` / `subset-mines` / `subset-safe` / `chord` /
  `pocket-safe` / `pocket-mine`. A dig with no rule is a bug the witness audit
  catches.
- **The rule set is closed under worlds (#12756).** Single-square + subset can
  run out while the covered pocket is still DETERMINED — the scout's stall left
  cells safe in EVERY consistent world that the pair rules could not crack. At
  the fixed point (no safe cell derived, nothing opened, the next pass
  identical) `solveOn` enumerates the worlds the visible clues allow —
  constraint components, capped DFS, a mine-budget DP — and derives what every
  world agrees on. Every stage is capped; any abort FAILS OPEN to the old rule
  set. Story: "The board that said 'file it'" below.
- **The solver throws when it derives a lie** (a mine proven safe, or a safe
  cell proven mine). An earlier version certified boards the autopilot then
  lost on, because the fairness gate and the generator ran the *same* unsound
  subset rule and corroborated each other. The throw is the fix: the referee
  can no longer lie quietly.
- **Guesses are forbidden by definition, not by cheating.** When derivation
  stalls, `solve` returns the stuck state and counts a guess; it never opens a
  cell it did not derive. An earlier guess branch opened a *possible mine* and
  kept solving, which desynced `open[]` from `clue[]` and poisoned every later
  derivation — the exact `single-mines fired on a safe cell` bug. Stopping is
  the fix, and the generator repairs toward solvable rather than guessing.

## Stale-scratch is a class of bug (the second referee bug)

The subset rule reused one scratch array (`ua`) across every clue in a pass, so
cells from the *previous* clue kept a fresh membership mark: a pair "nested"
against cells its own clue never covered and filed a real mine into the
difference. The brute-force oracle caught it (`dm=1` vs a two-cell diff). The
lesson is general: **a scratch array wants one owner per iteration**, and a
"reuse to avoid allocation" micro-optimisation is a correctness cliff unless the
reset is on the same line as the loop header.

## The harness can fail — and one that can't is a lie

`sweepcheck` (Node, in the CI `static` gate) has nine anchored mutants, each a
previously-fixed bug put back or a fresh ceiling stripped. All nine die, and
**two are caught by an independent oracle, not the solver's own assertion:**

The oracle enumerates every mine assignment the *visible clues* allow for a
mid-game pocket (player's-eye — only the flags are hard facts) and convicts any
solver dig it cannot certify safe, or any flag safe in some consistent world.
It never asks the solver anything. Two earlier versions generated **zero**
fixtures: the first trusted the solver's derived ledger (collapsed every fair
board to one world); the second snapshotted only between dig-batches, and a
flood fill opened whole regions and skipped the small enumerable pockets. A
green oracle that tests nothing is worse than none.

`sweepplay` (Chrome, **real key events only**, in the `verify` suite) grades
what Node cannot see: the real input path, canvas readback (not a WebGL black
void), determinism, and it **plays a COLT board to 71/71 by walking the cursor
with arrows and pressing Space**. This is the harness that caught the shipped
**first-click-was-dead** bug: `newGame` sits in `screen:'idle'` and `dig()`
guarded `!== 'play'` *before* its own `plantAt` branch, so the browser could
never plant its first click — a game no human could start, that a pure-model
battery passed because it calls `plantAt` directly.

## The chord that ate its own flags (#3009)

`chord()` used to open **all** covered neighbours of a satisfied clue — flags
included — so a *correctly* flagged mine detonated under the click. It claimed
fidelity ("flags are a claim, not a shield") while contradicting both the
original and this module's own solver, whose chord rule reads `!s.flag[c]`.
The original's chord clicks covered **unflagged** cells only: correct flags are
never fatal; wrong flags kill the original's way — they satisfy the clue while
the real mine sits unflagged, and the chord opens *that*. `sweepplay` caught it
at `end=dead opened=71/71` (every flag on a mine, board swept, bot dead — #3008;
repro 2/10 locally), and the engine now skips flagged cells. sweepcheck anchors
both original cases (correct flags shield, wrong flags still kill through the
unflagged mine) plus the post-win lock (#3008's ready-made assertion: a fully
swept board is WON the instant `opened` hits the safe total, and every verb is
refused after it). Lesson: when the engine and the referee disagree about a
rule, the referee was written first for a reason — but the ORIGINAL decides
which one was wrong.

## The rejection that teaches (#3011 — QA polish on the chord shield)

The shield shipped (#3009); this pass made players *understand* it.

- **The tap path was deaf to its own no.** `actDig` re-computed chord
  satisfaction before calling `chord()` — and when the ring was short, it
  fell through to `dig()`, whose generic dry-dig blip was the only sound a
  phone player ever got. The engine's distinct nope (with its deficit) was
  unreachable from real input. Now every tap on a live clue goes to
  `chord()`; the engine owns the verdict, the shell owns the sound.
- **Rejection says WHY.** The chord's nope event carries `deficit` (missing
  flags), and the shell paints it as amber pips under the clue for ~0.8 s,
  blinking with the cursor's beat. The nope tone moved from 0.03 (the
  quietest sound on the board — under phone volume it read as silence) to
  dig level. `sweepcheck` pins the event (exactly one nope, correct deficit,
  nothing opens); the `mute-deficit` mutant — a bare nope — dies in
  `probeMutant`'s chord fixture.
- **One burst per strum.** A chord freeing several zero-regions stacked one
  flood sweep per region in the same tick — a machine-gun stutter on phone
  speakers. `handleEvents` now collapses a drain's floods into a single sweep
  (sum of dug still rides the pitch; single floods keep their exact old voice).
- **`?` is a note, not a claim.** The three-state park (#1883) painted
  `#9fb0e8` — as bright as a flag — and phone players counted it into
  chords, which the engine has never read (`s.flag` decides). Now `#77819f`,
  darker and grayer than the flag red.
- **Post-win silence is pinned refused-but-quiet**: refused verbs push *no
  events*, so no dry-dig blip can stack over the fanfare while the flag
  march owns the screen (`sweepcheck` g6 block).
- The first-dig toast wording (`FLAGS PROTECT YOUR CHORDS`) is a taste call —
  proposed on #3011, not shipped blind.

## The counter that counts negative (#3021)

The original's VFD mine counter keeps counting **into the negatives** when the
player over-flags (−05 = five flags wrong somewhere) — a game-wide warning the
original never hid. Our HUD painted `Math.max(0, totalMines - flags)`, so the
warning silently vanished at 000 while the engine (`s.flags`) had counted
honestly all along. `mineCounter(s)` now lives in `minefield.js` next to the
counts it derives from — signed, floor −99 (the 3-glyph display's leftmost
representable value, like the original's hardware readout), pure read: no
events, `stateHash` untouched. `drawNum7` gained a minus glyph in the same
7-segment stock (positive renders byte-identical). `sweepcheck` pins the sign,
the −1 signature, the floor and the purity; the named mutant `counter-clamp`
(the old clamp back in the rule) dies in `probeMutant`. `sweepplay` over-flags
through the shell's own flag verb and reads both the value (probe) and the
pixels (the minus must light the leading glyph slot). Over-flagging stays legal
— it always was; now the counter says so.

## The hall of fame (#3026)

The original remembered: a best time per field size, kept forever, behind a
3-glyph VFD that stops at 999 because it has no thousands digit. Our title
printed the win and forgot it — the shelf keeps local bests for a dozen titles
while its signature logic game had none. Now:

- **`TIME_CAP = 999` lives in `step()`** — the engine owns the ceiling (same
  law as #3021's signed counter: the value the score math uses and the value
  the digits paint must be one value). Probe leg 5 in `probeMutant` exists
  because stripping the cap breaks nothing else — a mutant whose only sin is
  running to 1000 needs a leg that watches the clock.
- **`bestKey`/`readBest`/`recordWin`** are pure helpers in `minefield.js`
  behind an **injected get/set pair** — Node audits the whole round-trip (first
  record, slower tie *not* a record, floor 1s for degenerate forceWin closes,
  corrupt values read as absent and heal on the next win, throwing stores
  neither crash nor lie). The tab injects `localStorage`; engine state and
  `stateHash` never feel the book.
- **Honesty gate:** a win the WATCH seat drove (`wasSeated`, read *before* the
  racer-rule release in `finish`) never writes the hall — the referee's sweep
  is not the player's record. The attract demo needs no gate (`demoG` never
  reaches `finish`). Sweepcheck pins both the seat gate and the single
  play→over reveal (`toOver`, so the record jingle can't be bypassed) as
  source-pins.
- The over screen celebrates `NEW RECORD — {DIFF}!` (three rising notes on the
  reveal) or taunts with `BEST {DIFF} {n}s — beat it`.

`sweepplay` grades what Node can't see: the keyboard-driven win actually writes
`minesweeper.best.COLT`, the verdict object matches the shelf, and the over
screen really shows the record line.

## The press feel (#3032)

The original answered the press and committed on release; ours dug on
mousedown. Now — mouse only; touch already committed on release, because the
long-press flag has to be cancellable:

- **Press** sinks the tile (bevel flips: shadow swaps sides) and opens
  nothing. The shell's `press` is presentation + input timing; `minefield.js`
  and `stateHash` never feel it.
- **Chord preview**: pressing an opened number flattens its whole covered
  ring — flags included — to the open look, so the player sees exactly what
  the release will open.
- **Release on the same cell** commits (`actDig` — same dig/chord verdict the
  engine always gave, one pointer-up later). Release anywhere else cancels;
  dragging off also un-flattens the ring, so the cancel is visible before it
  commits.
- **The concentrating face** lives while a cell is held (dashed eyes, flat
  mouth) and returns to its usual mood on release.
- Housekeeping: any keyboard/DEV/seat dig clears the pending press visual at
  the top of `actDig`; a new board, pause, `pointercancel` and game-over all
  clear the press too.

`sweepplay` grades it in pixels and against the referee: the tile shows the
exact sink fill mid-press, the face carries ink at the mouth bar and light at
the shades gap while held, the ring flattens to the open background and
restores on drag-off, and a cancelled release leaves `stateHash` untouched.
`probe().press` exposes `{x, y, inside, preview}` and the DEV hook gained
`clueAt` so the browser legs can find preview candidates without re-deriving
the board. While here the `?` leg hardened too: the mark is graded by counting
dim-`?` ink pixels in the cell instead of a centre-pixel diff — the exact
centre of a "?" lands in the curve/stem gap at some font sizes, which made the
old check a seed/antialias lottery (red once, green once, same code).

## The board that said 'file it' (#12756)

Scout round 2 played MINESWEEPER as a player and followed the game's OWN hint
order — `nextDigs`, the step-by-step re-solve the WATCH seat, the attract demo
and every prognose ride — and the board died at 69/71 opened. Two cells left,
both safe in EVERY consistent world (the scout's brute force: exactly one
world fits the visible clues), and the game's own DebugKit answered the
question a player would ask: `NEEDS A GUESS from here: guesses=0 stuck=2 (the
gate would have rejected this board — file it)`. The marquee says EVERY BOARD
IS PROVEN GUESS-FREE; the game's own prover said guess. In Node the split was
stark: the gate's one-shot certified plan won 36/36 boards, the step-by-step
walk stalled on HALF of them (13/36) — diverging from the certified order at
step 4 and losing derivability the one-shot order never lost.

The root cause is order, not luck: **derivability under single-square + subset
is not monotone along safe play.** The gate certified one order; the hint path
walks another; a certified board can hand the walker a pocket the pair rules
cannot crack even though logic has already decided it. One plan's promise is
not the marquee's promise.

The fix makes the rule set closed under worlds: when a pass derives no safe
cell — a true fixed point, nothing opened, the next pass identical — `solveOn`
enumerates what the visible clues allow and derives the agreement. The covered
set splits into constraint components (cells linked by an opened clue); each
component is DFS'd on its own — cells take 0/1, partial clue sums prune — and
a mine-budget DP stitches the components: a cell is forced when NO combination
of the others' achievable mine counts plus the forced cell reaches the board's
total. A cell safe in every world is dug as `pocket-safe`; a mine in every
world is ledgered as `pocket-mine` (mines never open, so they never hold
`acted` true). Logical consequence is monotone in INFORMATION — opened cells
only ever remove worlds — so a board certified under this closure stays
closable under any order of safe play.

The enumeration is exponential in the worst case, so every stage is capped
(COVER_CAP 40 covered, COMP_CAP 30 per component — int32 masks — NODE_CAP 60k
nodes, ASSIGN_CAP 20k assignments) and any abort FAILS OPEN: the completion
derives nothing and the old rule set's behavior is byte-for-byte unchanged. A
fixed point the completion cannot crack now exits as ONE GUESS instead of
spinning the 324-pass ceiling with `acted` held true by subset-mines
re-derivations — which is why planting got FASTER, not slower (71ms/board vs
291 in the scout's battery: the gate repairs toward solvable boards more
often, and each stuck candidate dies in one pass).

Proof: sweepcheck's HINT-PATH CLOSURE section walks the scout's stall class
(3 difficulties, edge/corner clicks, offset seeds) and requires every board
to close with witnessed digs; the `pocket-blind` mutant (world check stripped
— the completion becomes a guess in a prover's coat) dies on the throw-guards;
the guess-dig probe pins the ambiguous end (3 consistent worlds → `guesses=1`,
empty plan — the completion made the other legs inert against the poisoned
path, so this synthetic board is the only leg it can still fire on); the Node
battery ran 101/101 hint-path wins, customs included.

## Conventions / gotchas

- The solver is fast but not free: GENERAL can plant in ~0.7 s on a slow box
  (the fair re-plant is the price of the guarantee). Attract mode stays on
  COLT/SAPPER so the marquee never stalls mid-shuffle.
- `(seed, firstClick)` determinism is the contract both harnesses lean on; the
  first-click 3×3 is guaranteed mine-free.
- `nextDigs` (attract + the harness driver) uses the CORE rule set only —
  single-square + subset, no chord — so the demo can never show a shortcut the
  gate did not certify.

Verify: `npm run sweepcheck` (and `-- --mutate`) for the engine,
`npm run sweepplay` for the browser.

## Minesweeper

**MINESWEEPER** (`/minesweeper`) is the arcade's logic-only title: three
difficulties (COLT/SAPPER/GENERAL), every board **guess-free by construction** —
the generator ships a board only after a solver playing *just the rules the
player learns* (single-square + subset-pair, a world-enumeration completion
when the pair rules run out, chord as a strippable shortcut) proves it closes
with zero forced guesses, then re-proves it with chord
**forbidden** (the slack gate). Cursor + tap play, attract autopilot.

The one contract that keeps it honest: **the solver is the gate, so the solver
must not be its own referee.** Two solver lies found and killed; the browser
harness then found a third the Node battery structurally could not see (a first
click gated behind `screen:'play'` that `dig()` itself was refusing to set —
planting was unreachable in the app, while `plantAt` called directly passed every
Node check). Full notes — the stale-scratch bug, the oracle that had to stop
trusting the solver's ledger to become able to fail, and the two green-tested-nothing
oracle versions — are in **[`src/games/Minesweeper/README.md`](src/games/Minesweeper/README.md)**.
Verify with `npm run sweepcheck` (`-- --mutate` = 9/9 mutants die, incl.
`flag-devour` — the #3009 chord bug put back — and `timer-cap` — the #3026
VFD ceiling stripped; in the `static` gate) and
`npm run sweepplay` (Chrome, real keys only; in `verify`).

## WATCH (#1637 batch 16) — the referee sweeps its own field

Y / the ▶ WATCH pill seats the fairness gate's OWN autopilot: `nextDigs` is fed
into the real dig path (`actDig`, auto-chord intact) every sim tick, cursor
first, one dig per 6 ticks. The first action digs the center — the original's
guaranteed-safe click and the spot `plantAt` certifies the board around — so the
route is honest from tick one: the gate proves every board closes zero-guess
under exactly this solver's rules (subset-core, chord-forbidden), and
`sweepcheck`'s seq-play witness says the same rules win for real. A mine under
the seat is therefore impossible unless the referee lied; the watchcheck pilot
asserts it (`end !== 'dead'` while seated, FIELD SWEPT by the ceiling). Any
driving key or canvas tap hands back with the shared blips (the player's own
dig lands too); the win releases the seat silently (racer rule). The seat never
flags — flags are the player's claims, and the win condition never needed them.

Verify: `npm run watchcheck -- --only minesweeper` (207 gates incl. 9 source
pins; mutant: cut the seat feed -> exactly 6 red).

## Honest gaps

Scout round 1 (#10816, slot a, 2026-12-24) — played as a player: attract, a full
desktop run on real keys (first dig, the flag/? cycle, chord with deficit pips,
pause, the boom with the wrong-flag X and the dead face, the win flag-march and
the record screen), then phone 390x844 (tap-to-start, tap-dig; long-press flag
proven by `sweepplay`'s own touch section). Held against Windows Minesweeper
(1990) and `docs/ART.md`. The mechanics arm came back clean at scout time
(`sweepplay` 60/60) — the gaps below are interaction, not rules:

- **SHIPPED (#10934) — the smiley was inert; a board could not be replaced
  mid-play.** In the original the face IS the New button — click it and a fresh
  field drops at the same density, mid-run included. Here the face reacted
  (smile, shades, dead) but answered no click, and the only restart in the game
  was the over screen's `R`: a player who wanted a new field halfway through a
  board had to die or win first. Now the face answers a click (mid-play
  included; a dead reveal restarts too; the win march skips like any tap on the
  field), `R` runs it back in play as the keyboard face — the same verb the over
  screen already offered — and the marquee's `1` means COLT like the controls
  list always promised (only 2/3 were wired). `sweepplay`'s FACE BUTTON and
  MARQUEE 1 sections prove it (65/65 at ship time).
- **SHIPPED (#10954, QA gpu3090) — there was no Custom density.** The
  original's menu carries Custom — arbitrary width, height and mine count.
  This game shipped three fixed densities only (COLT/SAPPER/GENERAL), so a
  player who wanted a 30×16 monster or a 4×4 warm-up could not ask. Now the
  fourth marquee door — `4` / `C`, or the CUSTOM tap chip (#11036) — opens a
  setup surface: three stepper rows (WIDTH / HEIGHT / MINES) in the cabinet's
  own instrument language, a live density readout, and an envelope MEASURED
  against the generator (≤ 24×13 at a 10% mine cap — every board plants 8/8
  seeds inside the solver's budget; a true 30×16 monster needs a faster
  plantAt, engine work of its own). `sweepplay`'s CUSTOM section proves the
  steppers, the clamps and the planted spec on real keys; its TOUCH DOORS
  section proves the doors by tap (#11036).
- **SHIPPED (#10944, QA gpu3090) — there was no flag-mode toggle.** The
  original's F2 flips the cursor into flag mode for one-button flagging; here
  a flag was only a held verb (right-click / long-press / B). Now a real F2
  arms the mode on the play screen: the dig verb (Space/Enter/E) claims at the
  cursor — riding the same flag/?/empty cycle — the cursor blinks flag red
  instead of amber so the verb is legible at a glance, F2 again (or a fresh
  field) hands it back to digging. Mouse verbs never change. On the marquee F2
  is just another start key — it arms nothing; a dead board ignores it until the
  over screen. `sweepplay`'s
  FLAG MODE section proves the arm/disarm, the rerouted verb, the cycle and
  the cursor hue on real pixels.

Scout round 2 (#12756, slot c, 2026-12-31) — played as a player: attract on
desktop 1280x720 (tagline cycles, zero pageerrors), a careful real-keys run
through the solver's own order (the stall above — 69/71 on a board the
marquee calls guess-free; the game's own prognose said "file it"), the death
reveal + juice, chord-short deficit pips, F2 flag mode, pause, the WATCH seat
+ takeover, SAPPER/GENERAL plant timing, cursor clamps at the board edge;
then phone 390x844 on trusted CDP touch (tap-to-start, tap-dig, long-press
flag on a COVERED cell, the pad's FLAG/DIG faces, the CUSTOM chip by tap) and
the 844x390 landscape reseat. Found 2: the hint-path stall (BUILT same
session — #12756, essay above) and the landscape reseat below (built —
#12775). Ruled out by play, not filed: the attract copy's
mouse/keyboard verbs and the over-card grammar (wording), the pad faces (FLAG
and DIG both land by tap), portrait readability (382px canvas, 17.4px cells —
fine).

- **SHIPPED (#12775, forge slot e) — landscape phones collapsed the board to
  a stamp.** At 844x390 the canvas reseated to 165x97.5px (measured):
  GENERAL's 22x13 field landed at ~7.5px cells — clues illegible — while the
  D-pad and the FLAG/DIG faces owned the corners and the middle band sat
  empty. Root cause: `resize()` measured the pad element's RAW height
  (~188px of reserve) and never asked the shell what the band was worth. In
  the landscape SIDE layout the clusters pin the margins and VirtualControls
  already publishes `--vcpad-h: 0px` over the dead centre (#10073's release
  law, measured on DOUBLE DRAGON at 3.03x) — the game was reserving a band
  the side pad never sits under. Now `resize()` reads the published band
  (#8920's law, the same one IronRing/Pinball/Tetris ride): portrait keeps
  its 212px band byte-honest (the raw measure under-reserved it by the chip
  lane), landscape takes 0 — and the board is clamped into the gap between
  the edge clusters (the same chains #10073 measures), so even a wide custom
  field never sits under the d-pad or the faces. The publish lands ~1 rAF
  after the pad mounts (#12648), so the frame watch reads it too — a rotation
  re-fits instead of stranding the stale reserve (#10367's trap). Measured:
  GENERAL 440x260 @ 20px cells inside [202,642] of the [192,646] dead
  centre; a real CDP tap on a solver-safe cell digs; rotating home re-reserves
  the band and lifts the board above the pad (#1353 stands). Portrait's
  382px canvas / 17.4px cells are untouched. `sweepplay`'s LANDSCAPE section
  proves it (7 pins; 109/109 at ship time; fail-once: cut the published-band
  read -> the legibility pin alone goes red at 7.05px cells).
  (#12756, scout shot p06-general-landscape.png.)

- **SHIPPED (#12780, QA lane gpu3090) — the touch page was told mouse verbs,
  and the landscape copy sat on the board.** Two measured faults on a phone at
  844x390: the first-dig toast said `CLICK TO DIG · RIGHT-CLICK TO FLAG` to a
  finger that has no right button, and the bottom-anchored attract copy stack
  crossed the demo canvas — seven of eight copy lines intersected its rect
  (measured: canvas {284,110,277,208}). The toast's `top: 26%` also landed 13px
  inside the HUD bar in short landscape. Fixes, all measured at call time and
  written only on change: (1) `attract.js` splits the verb lines — MOUSE keeps
  the two mouse lines verbatim, TOUCH says `TAP A TILE TO DIG IT` / `HOLD A TILE
  TO PLANT A FLAG` / `TAP A NUMBER TO CHORD THE REST` (the tap-chord is real:
  #3011), and the three input-neutral fact lines ride BOTH lists verbatim so
  the cycling facts never drift; the `MESSAGES` export picks by a window guard,
  so the Node audit stays on the MOUSE list. (2) The first-dig toast picks its
  verbs at the say site — the desktop line is byte-identical (sweepplay's
  `/RIGHT-CLICK TO FLAG/` pin stands), the touch line says TAP/HOLD. (3)
  `reseatToast()` drops the toast 6px below the HUD bar's measured bottom when
  the rects intersect, else restores `26%` explicitly (an empty string would
  clear React's inline style); it rides the per-frame `syncHud` while the toast
  is up and every `resize()`. (4) The attract overlay keeps its dim gradient;
  the copy stack becomes its own measured child (`data-sweep-attract-stack`),
  and `reseatAttract()` — on attract entry (one rAF; nothing resizes then,
  `gs` is null so `syncHud` is dormant) and on every `resize()` — scales the
  stack into the wider clear side band when a line's rect hits the canvas
  (no pad clusters mount during attract, both bands are clear chrome; a band
  too narrow to hold readable copy, scale < 0.55, leaves the stack alone;
  portrait is untouched — ruled out of the issue). Proof: `sweepplay`'s
  LANDSCAPE section carries the issue's three legs verbatim — no attract copy
  line crosses the canvas (0 of 9, transform landed), the touch toast carries
  no `CLICK`/`RIGHT-CLICK`, and the toast rect [120,148] does not intersect
  the HUD bar rect [82,114] — 112/112 at ship time. Ruled out by the issue,
  not fixed: attract verbs beyond the two mouse lines, over-card grammar, pad
  faces, portrait readability.
