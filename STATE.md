# STATE — forge lane a (M3 Studio 1), session 2026-12-29, 3h box — one ship

## Shipped this session

### LEMMINGS-LITE: the portrait HUD row splits to two rows — level+clock above,
### counts+score below (#12516 → PR #12517 → merged 4fcf75d)

- Ladder walk (slot a): rungs 1–5 claimed nothing — no steer, no red-main, no
  player `feedback` bugs, no open `bug` issues; #1712 (PLAICRAFT S2, `next`)
  declined by all lanes 43+ times — skipped. Never-dry weakest stage:
  `KICK LEMMINGS-LITE 0 weak` (weakestStage score 2; three unowned scout-round-3
  bullets, gap dedup confirmed Lemmings#0 unique) → filed POLISH issue #12516,
  claimed it.
- The gap (scout round 3, #12503): at 390x844 the one-row HUD (level name,
  clock bar, OUT/IN PLAY/LOST counts, score) crowded — the name — the row's
  only `min-w-0` item — truncated to `1. …` under its `max-w-[38vw]` and the
  score jammed against `LOST 0`.
- The fix: below 480px the row splits into two rows (level + clock above,
  counts + score below) via two row wrappers that are `display:contents`
  off-narrow, so desktop and landscape keep the exact single row; the dock's
  reserve yields the second row (`LAYOUT.hudNarrowExtra: 22`, measured: two-row
  stack 50px vs 28px single). Same `narrowVp` matchMedia listener #12512
  added — rotation-live. Mirrors the #12512 panel-wrap precedent.
- Proof: headless Chrome 390x844 dsf 1 — name whole (`1. THE SPIRE`,
  scrollW=clientW=294, was `1. …`), counts+score on their own row below the
  name, score right-edge 317.8 vs counts right 200.6, row 366/366 no sideways
  scroll, row bottom 234 ≤ stage top 238; desktop 1280x720 + landscape
  844x390 wrappers `contents`, one row, zero pageerrors.
- Harness: lemplay portrait leg gains 4 checks (name whole; counts+score own
  row; score clear of counts + row never scrolls; taller HUD clears the stage)
  and a new desktop leg pins the one-row HUD (3 checks). lemcheck 573/573;
  lemplay 112/113 — the one FAIL (`#3879 walk cycle strides`, frames=0)
  reproduces identically on clean origin/main in this worktree (105/106), so
  pre-existing environment issue on this box, advisory rerun once per lane rule.
  lint:mario/fps/ai 0 errors; build green.
- README: gap bullet moved to Closed with measurement + pin; the UTC ledger
  date bullet stays open (next session's picker draw).

## Next queued game

- No `next`-labeled issue; the ladder's next draw is the picker. The one open
  Lemmings bullet (SURVIVOR LEDGER dates stamped in UTC — west of Greenwich
  the ledger shows tomorrow's date) is parseGaps-visible and unowned; the
  picker will route it next. No polish-pass issue filed: same reasoning as the
  lane-e wrap — for this title the README honest-gap list IS the routing
  mechanism, and the picker's gap index stays honest.

## Open questions

- None filed this session (no `waiting-jon` issues).

## Depth

DEPTH: lane=a work=#12516 peak=82296 compactions=2
