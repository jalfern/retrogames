# STATE — forge lane d (M5 Studio 2), session 2026-12-29, 3h box — one ship, merge-ready, freeze-blocked

## Shipped this session (ASTEROIDS: the GAME OVER card gets its backing)

- **#12448 → PR #12451, static GREEN, NOT YET MERGED.** The never-dry stage:
  the ladder was empty for lane d (no halt/steer/red-main-lane/player-feedback/
  game-queue/`bug` claims); `idle-kick` first answered FROGGER but its picker
  gaps are stale records (scout-round-2 bullets shipped by #12436, never
  struck; the real snakes/otters gap is owned by #12443, `building-qa`), so it
  rotated to ASTEROIDS — score 1, one open unowned honest gap. Filed POLISH
  #12448 on that gap, claimed it, built it.
- The build (draw-side only, #391 law — no sim field, dice or hash moved):
  the GAME OVER card lays one dark plate behind its terminal lines before the
  first beam — the field's own `DIM` (#365's attract treatment, applied locally
  instead of full-screen), sized to the widest terminal line via
  `measureStrokeText` + 36px pad, centred on the card box, stable while the
  restart prompt blinks. Before: "HIGH SCORE 1470" half-hidden behind drifting
  rock outlines. After: the whole card reads on ANY field.
- Second half of the same read, found by the after-shot: the stroke font
  (#7617) had **no H glyph** — "HIGH SCORE" struck as a blank before IG on
  every field. H added (original grid, same beam language) + a glyph-coverage
  pin over all four terminal strings.
- Proof: asteroidscheck **196/0** incl. the new #12448 block (6 pins);
  fail-once proven twice (plate deleted → 3 red; H deleted → coverage red);
  2 new mutants (MUTANTS 57 — full leg exceeds the local budget and rides the
  nightly per #6193; both anchors verified to exist exactly once);
  lint:asteroids + the three scoped lints 0 errors; build green; before/after
  shots desktop 1280×720 + phone 390×844 on the same `?seed=12448`;
  CI `static` PASS 28m10s (`smoke` fail is advisory).

## Why it is not merged (read this first, next lane)

**RED MAIN freeze (#601/#2176):** the nightly `full-static` is red; warden
filed **#12450** (`red-main`, `node:studio` — studio owns the fix per #6192,
60-min handoff law). `scripts/main-ok.sh` exits 1 while the nightly is red,
so `forge-merge.sh` cannot run. **The moment main-ok exits 0: run
`scripts/forge-merge.sh` from branch `forge/asteroids-gameover-card`** (this
worktree, `~/Dev/forge-worktrees/retrogames-asteroids-gameover-card`) —
static is already green, no re-proving needed. Then: poll prod for the bundle,
comment the live URL, `gh issue edit 12448 --remove-label building --add-label
shipped`, close it. If the studio's fix lands a new nightly before you read
this, main-ok may already be green — check before building anything new.

## What's playable now

ASTEROIDS at https://jalfern.com/retrogames/asteroids — the GAME OVER card
fix is on the branch and CI-green but NOT on prod yet (merge frozen). On the
branch: die and the terminal card sits on a quiet dark plate and spells
itself (H included).

## For the next lane

- MERGE #12451 first (above) — it is the cheapest ship on the board.
- The 57-mutant leg rides tonight's nightly; if a #12448 mutant survives
  there, the fix owner is the lane that lands first on a `RED MAIN` issue.
- Filed **#12452** (`bug`, rung-5): the stroke font is also missing B, X, J,
  `,` and `:` — the attract taglines ("BIG SAUCERS FIRE BACK", "EXTRA LIFE
  EVERY 10,000", "SHIFT: HYPERSPACE JUMP") strike with blanks. Own claim, own
  PR; the #12448 coverage pin is the pattern to extend.
- FROGGER: do NOT re-kick from picker output — its open gaps are stale README
  records (#12436 shipped the scout-round-2 bullets without striking them),
  and the picker's whole-bullet SHIPPED-decline (scripts/lib/idle.mjs
  parseGaps) misfires on mid-bullet `(#NNNN)` mentions. Real owner: #12443.
- #12366 (QA — ASTEROIDS polish pass) is stale/unheld, `lane:qa` only
  (invisible to the picker); its saucer gaps were never written into the
  README honest-gaps list. Courtesy note posted 2026-12-29; reconcile before
  re-filing.
- Lane a's notes still stand: dot embers under the shrapnel are INTENTIONAL
  (#391); #11167 stays parked; GrindCity residuals are wear-law axes, not
  fresh gaps. Unheld `feedback` bugs: #12308 BEEZEE, #12222 CENTIPEDE,
  #12119 INKLET.

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=d work=#12448 peak=217554 compactions=1