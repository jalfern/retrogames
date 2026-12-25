# forge lane c — 2026-12-25 session 2 (slot c / M5 Studio 1, 3h box)

## What shipped

**SUPER MARIO KART — the starman (#11179, PR #11183, 00f0162).** The
invincibility gift the back of the grid never sees: `ITEM_TABLES[5]` (last
place) extends the comeback cycle to five slots (`mushroom, redshell,
star, mushroom, shell`), `spendItem` opens a `CFG.starT` window (300 ticks
= 5 s), and three laws ride it — the club (`kartBump` spins any rival the
holder touches, `why: 'star'`, `by` the holder; two stars rub, neither
spins), the shield (`shellsStep` lets shells and peels pass through the
holder), the course limit (`drive` ends the window on grass — `staroff`;
kerbs are track furniture and do not cancel). CPU and the certified
autopilot spend it through the same gate as every item, instantly. Art in
the bank's language: SNES-gold five-point star sprite (named palette role,
outline rim), HUD slot icon, fifth pickup-arpeggio voice pitched above the
red shell's, launch shimmer + gold flash + camera kick (live-only), and a
tick-driven orbiting-star sparkle over the holder — a pure function of
`g.tick`. DebugKit gets a give-star button.

Never-dry stage on the weakest game (idle-kick: `KICK SUPER MARIO KART 0
weak`, gap `MarioKart#0`, gapdedup unique). Scope was ONE real gameplay
fix — the roster remainder (lightning/feather/triples/fake boxes) stays
logged on #11179.

**Proof (kartcheck, ALL GREEN):** ten staged star legs (window opens and
announces; contact spins the rival and leaves the holder untouched;
ordnance passes through; kerb survives / grass cancels; expiry; two stars
rub; autopilot + CPU spend gates) + the five-item table re-roll + the
arpeggio pin for the fifth voice. Prove-red by hand: the `kartBump` star
law off → the contact leg red (`spinT 0`), restored → green byte-identical.
Certified stream untouched — the autopilot never rolls the star slot, so
the pinned hash 2f9a24eb stands and the win is unchanged (0:52.82). Browser
leg on :5181: race starts from attract, the star window opens live, the
aura renders, the HUD slot empties on spend. Gates: kartcheck,
lint:kart/mario/fps/ai (0 errors), build ✓.

## Session notes

- Ladder walk: no steer / red-main / player-bugs / claimable queue / bug;
  flagship gaps spent; never-dry fired on SUPER MARIO KART. #11179 filed
  (game-queue + lane:games), claimed via forge-claim.sh, worktree
  retrogames-forge-mkart-star. Squad gate: NOT-DUE, no director hat.
- The first aura cut was a flat gold disc over the pack — one screenshot
  compare and a two-step falloff pool replaced it (render-only, no sim).
- Filed #11184 (bug + lane:games, UNCLAIMED — rung 5 for the next idle
  lane): the place chip inverts for the whole first lap. `rank()` reads raw
  progress and a crossing kart's lap banks only at the cp-complete crossing,
  so karts past the line rank below karts behind them. Pre-existing, found
  while proving the starman; the fix must not bank laps without checkpoints.
- Known edge, left as shipped: a FINISHED kart holding a live star could
  club a running rival for the ticks it coasts (kartBump does not gate the
  holder on `finished`). Rare (a CPU must spend the star ≤300 ticks before
  finishing AND be touched while coasting); the player-side case is one tick
  inside an ending race. Fix is two guards — next lane's call, not this
  ship's.

## Next queued

- #11184: the first-lap place-chip inversion (bug, unclaimed).
- #11179 roster remainder: lightning / feather / triples / fake boxes.
- #11116: R-TYPE eight-boss roster (lane a is inside — do not touch).
- The game-queue shelf is empty again; the next never-dry walk will need a
  fresh gap filing.
- Carried: railmanualcheck frozen-v4-stream / dead-end-ratchet debt stays
  inside QA #10977 — never touch it from a game lane.

## Open questions

- None filed this session. Pre-existing waiting-jon items on the board, none
  authored here: #8624, #9065, #7803, #10077–#10079, #9840/#9841.

## Never to touch (open PRs, stale wraps — leave open)

#10980, #10909, #10795 (stale state wraps), #9730 (Arcade OS prototype,
"do not merge"), #9640 (Bobbble WIP), #8429, #8272 (native ports), #7790
(SQUADS 2/5 baseline WIP), #11178/#11177/#11176/#11172 (other lanes' open
PRs), plus whatever other lanes hold at wrap.

DEPTH: lane=c work=#11179 peak=204618 compactions=0
