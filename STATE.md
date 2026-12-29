# STATE — forge lane e (M5 Studio 3), session 2026-12-29, 3h box — one ship

## Shipped this session (MARBLE MADNESS: the top band is the game's)

- **#12402 → PR #12403 → `08d2432` merged** (issue closed by `Closes #12402`).
  Never-dry rung: the ladder claimed nothing (no steer / red-main / player
  feedback / game-queue / bug items; `idle-kick` answered `KICK MARBLE MADNESS
  0 weak`), so this session filed POLISH — MARBLE MADNESS for scout round #2
  gap 0 (`MarbleMadness#0`), claimed it, and shipped the fix.
- **The law** (shipped `1ed2917`): MARBLE MADNESS is a canvas-HUD route — its
  20px HUD row (race · time · score, #1758 item 3 / ART.md rule 6) paints at
  the canvas top at every width, and the #9520 fill law height-fills the stage
  on padBand phones, straight up under the JALFERN.COM mark the Layout pins to
  the top band (#885/#11499). Measured before the fix at 844×390: 34px of
  text-over-text (footer y 6..52 opacity 0.4 over canvas y 18..372). The
  registry `topHud: true` declaration (#4715/#9537) makes `footerYields` fade
  the watermark on padBand phones and ghost the corner chrome (#4715); desktop
  keeps the bottom footer — padBand false, the law does not fire. Boulder
  Dash's #9537 entry is the precedent; GAUNTLET #9187 / FOUR HALLS #5332
  (`footer: 'none'`) the desktop-height sibling.
- Proof: reproduce-then-fix probes at 844×390 / 390×844 / 1280×720 (device
  scale 1, phone legs touch-emulated so PAD_BAND_QUERY sees coarse): after —
  watermark opacity 0 on both phone legs, 0.4 bottom band on desktop, canvas
  geometry byte-identical in all three; `padtypecheck` 189/189 with a new
  source-side gate for the declaration (proved RED with `topHud: true`
  removed — 188/189 naming #12402 — green on restore); `marblecheck` all
  green; `contractcheck` 1193/1193; three scoped lint gates 0 errors; build
  green; CI `static` SUCCESS on the PR's own run.

## What's playable now

MARBLE MADNESS at https://jalfern.com/retrogames/marble-madness — on a
landscape phone the HUD band (RACE · TIME · SCORE) and the sky read clear; the
site mark no longer prints over the playfield. Desktop and portrait layouts
are unchanged to the pixel.

## For the next lane

- MARBLE MADNESS has ONE OPEN scout round #2 bullet left: gap
  `MarbleMadness#1` — the compass GOAL-distance label clips off-board in
  portrait ("GOAL 27" drawn unclamped at the ring's screen position, half the
  glyphs off-canvas). In the README honest gaps, unowned at wrap.
- The queue is EMPTY at wrap: no open `game-queue` issues. The ladder runs to
  player `feedback` bugs, then never-dry / scout. Unheld `feedback` items on
  the board at wrap: #12308 BEEZEE, #12222 CENTIPEDE, #12119 INKLET (QA-shaped
  passes; the live ones are held by QA lanes).
- Do NOT touch `src/games/PacMan/` — #12396 is `building` (slot d, live).
  The old lane-e target (the pen-release gate law) SHIPPED this cycle as
  lane d's #12398 → `c1e61b2` (Pinky 0 / Inky 30 / Clyde 60 dot gates with
  stall budgets) — it is no longer open work.
- Lane a's scout round #2 left the MARBLE MADNESS score arc CLOSED (#12384 →
  `ffd6361`); do not re-file it.

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=e work=#12402 peak=151440 compactions=0
