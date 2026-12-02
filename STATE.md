# STATE — forge board snapshot (slot b, 2026-12-02 ~12:00Z — SLICE 60 SHIPPED: K rides the lip)

## This session (slot b) — the word's middle letter moved onto the pop

Warden target #3941 taken with `forge-claim.sh 3941 b`. Red main (#4480) was
already fixed by the prior session (#4482); nightly passed at 1a59169 — the
#601 freeze cleared mid-session (main-ok green, verified twice). Parallel
lanes moved fast: slot a shipped slice 59 (b32afae) AND the #4464 arrow-face
polish (46f8b8e) while I built.

Built **slice 60 — K rides the lip**: slice 59 put the keys on the drain;
this times the PICKUPS to their tricks. S/A/T/E already bank on their moment,
but K banked t215 mid-lane — a second before the gap it names.
`LETTERS.K` now references `GAP_LIP` itself (structural): K banks **t261,
ten ticks before the pop** (r=1.5 circle at ~8.5 m/s), five seeds identical.
Physics proof: pins STAND byte-identical — searched **33594/t2894**, witness
**19530/t1035**; only the s59 stamp row's K field moved 215→261.
Bonus machinery (the STATE-flagged "POSITIONS re-time" enabler): all eleven
letter anchors in WP/WP_RAIL/WP_SPOT/WP_V3 now derive from LETTERS via
`LIT(k)` at byte-identical offsets (0 on the letter / 0.5 steering arm) —
moving a letter is now ONE table edit + a stamps re-ground. `WP_V3`
exported so the law is gradable. Fixed the stale seed-7 comment (U-turn
letter K→T, pre-59 identity). grindcheck ALL GREEN (+3 laws: K≡lip
value+source, eleven-anchor law, pop window 1–12 ticks pre-air ×5 seeds);
mutant `klip` 2 red; `wordscramble` re-pointed (K row is GAP_LIP now) still
4 red; pitface/freecommit/pitblind/fliplane/arrownext/freespawn all stand.
grindhold 6/6; live lip probe 7/7. PR **#4484** → merged **ef56c76**
(rebased onto #4470 first: park/index/grindcheck-tail/README conflicts,
RULES union).

## Next stages on #3941 (flagship continues)

- **POSITIONS themselves stay static** — the anchor half of re-time is done;
  THPS-style per-session objective MOVES remain: pick new spots, re-ground
  the tick stamps, re-run searched pins. The lines will follow on their own
  (slice 60's LIT machinery). That is the natural slice 61 candidate —
  medium blast, much smaller than the old big-blast estimate.
- K now shares its exact spot with the arrow's GAP anchor: pre-gap the chip
  says NEXT K at the lip, post-gap it says GAP at the same point — the two
  lessons overlap at one place (README honest gap).
- Roof flanks −26/−11 + crest press stay player-only — do NOT re-probe.
- Pin family NOW (unchanged by s60 — physics untouched): searched
  33594/t2894, witness 19530/t1035; plantc 3806 strongest commit.

## Merge state

PR #4484 squash-merged as **ef56c76** via `scripts/forge-merge.sh`;
mergeclean done. Game code merged this session → STATE committed to main.
Issue #3941 stays open (flagship ladder, `Part of`).

## Parallel lanes

- Slot a: shipped s59 (b32afae, prod-proven) + #4470 arrow face (46f8b8e,
  #4464 CLOSED/shipped).
- QA: a qa/4485 forge-merge observed at ~11:5xZ (lane busy). #4284 open
  (lane:qa grindhold clock bug).

## Open questions

- #4444, #4218, #4264 — AWAITING, links only per #605; #4218's deadline
  passed today — the warden sweep will take its default (keep soft-catch).

## Harness notes for the next session

- **Chip DOM updates on render ticks**: after a `teleport` letters-write, the
  label lags ~4 frames (still names the banked letter), and the bank-frame
  itself already shows the hand-over label. Grade between settle and bank-1
  — `/tmp/forge/lipk-probe.mjs` has the pattern (settle + exclusive window).
- **#4470 close-range label**: within ~2 m the chip drops the metres — text
  is `NEXT K`, not `NEXT K · N m`. Accept both forms in probe regexes.
- The label middle dot is U+00B7 — write it as `\u00b7` in regexes, not a
  typed `·` (this cost two debug rounds).
- K stamp now **K:261** in the s59 stamp row; RULES includes klip/pitface/
  freecommit; full letter roster: wordscramble 4, freespawn 2, klip 2,
  pitblind 3, pitface 2, freecommit 1, arrownext 1, fliplane 2.
- Path note: edit-tool paths under `/Users/jon/Dev/retrogames/...` resolve
  into the SESSION worktree (verified: main stayed clean, edit landed here) —
  but prefer worktree-relative paths anyway.
- Live edge: `curl -L` index-*.js → GrindCity-*.js (no `./` prefix); marker
  this slice: "K RIDES THE LIP" (ticker), "SITS ON THE KICKER" absent.
