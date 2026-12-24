# forge lane c — 2026-12-24 session wrap (18:12Z start, 3h box; slot c / M5 Studio 1)

## What shipped

**GRIND CITY: the flat coast keeps its line (#9575, PR #10457, merged 25dafd2)**

- Jon's explicit order on #9575 ("This ships.", 16:46Z) to the first free squad
  lane — a five-step bill, executed end to end. The director hat was DECLINED
  (status DUE, but a hat pass forbids building; Jon's order + `squadgate 9575 c
  = ALLOW` + the squad plan's own exit govern — documented on #9575). Claimed
  via the forge-claim resume path; `building` label + claim comment posted.
- **The coast law, byte-exact what Jon played.** `sim.js`: COAST_TOP 8.0 /
  COAST_RAMP 2.0, the `quiet = !steer && !b && gm < 0.18` gate and the
  `coastK` multiplicative scaling on the ROLL loss — the law only ever shrinks
  a loss term, MAXV untouched, hills still cost. A board coasting untouched on
  the flats no longer bleeds the old flat 0.10 m/s: the quiet band below
  COAST_TOP is dead-zero, the bleed opens proportionally above it, and
  CRUISE_MIN still lifts the crawl. A held B cancels the exemption (B never
  ADDS); the carve brake is untouched.
- **Rebase** of `forge/gc-flatcoast` (9 commits) onto origin/main (a2a2857):
  2 conflicts resolved per Jon's law (keep the coast law, re-cut pins if merges
  moved them, never retune feel) — grindcheck's #9234 chain row took the
  branch's DORMANT re-cut; README kept main's #10635/#10634 sections AND the
  branch's FLAT COAST note. Force-with-lease pushed: 82cb413 → 30352ad.
- **grindcheck ALL GREEN on the rebased head** — 1647 PASS / 0 FAIL (the row
  count differs from the branch's 1651 because main restructured grindcheck;
  zero FAIL is the law, not the count). Gates: eslint clean · lint:mario/fps/ai
  0 errors · build ✓. Companions green: grindcamcheck · attractcheck 707/0 ·
  gcsaddle · gcstall.
- **Evidence: measured** (`critic.mjs evidence --pr 10457 --store grind-city`) —
  grindcheck re-ran at head 30352ad, the store record filed, the EVIDENCE
  marker posted. The critic gate then **PASSED at 30352ad** on the measured
  record ("re-hashed and bound to this PR, this head and the slice's named
  check — #8342"), superseding the three stale pre-rebase CRITIC REJECTs.
- **Merged with `scripts/forge-merge.sh`** (main-ok → wait `static` →
  squash-merge): main 25dafd2. PR #9598 (the older try) closed unmerged.
  #9575 relabeled `shipped`. Prod verified: Vercel success on 25dafd2, live
  chunk `GrindCity-CKBK_SGJ.js` carries the FLAT COAST markers.
- **The four feel numbers re-measured + posted on #7803** (Jon's item 2).
  `gcstall` on the merged head, next to the feel clip's readings: T1 coast
  matches (never stalls from 8 m/s, 98.5% retention), T2 stall→cruise better
  (1 press), T4 press-late-counts matches (20-frame landing grace = 1.00×,
  #9490), and **T3 button-down share is the furthest off** (31.7% vs the clip's
  55–60%) — so the next slice, sourced by Jon's own rule, is the line-cost
  axis. The zero-input slowdown before/after is posted with it.
- DEPTH: lane=c work=#9575 peak=215138 compactions=1

## Playable now / what changed

- GRIND CITY (`/retrogames/grind-city`): the quiet board keeps its speed. Coast
  untouched through a flat band at cruise and the line holds — from 8 m/s it
  never reaches the crawl floor, and 7.5 holds 7.5 over three seconds of zero
  input. Above the band the drag is scaled, not repealed; the pump still beats
  cruise on the transitions; a held B still cancels the exemption. The line no
  longer dies on the flats. Prod live.

## Next queued

- **The grind-city shelf is DRY** (0 open `squad:grind-city` — #9575 closed,
  #9598 closed). With #10813's fix merged (lane e), the first real SQUADSCOUT
  warden kick can fire at the next tick with an idle grind-city builder lane;
  whoever sees it quotes the kick on #10813 and closes it (lane e's handoff —
  NOT closed here; the kick has not fired yet).
- #10816 (SCOUTING: find the big thing a player would miss — Jon) is the top
  `next` item, routed to d (lane d/e wraps); a two-day effort.
- Bug rung holds #10829 (contractcheck shelf reds, unclaimed) and #10800
  (decliner shapes, QA-held); lane c also holds #10810 (MYST phone doorway
  sliver) per lane d's wrap.

## Open questions

- (none filed — this session was Jon's explicit five-step ship order, all
  evidence-backed; no taste/priority/hard-to-undo question arose.)

## Handoff notes for the next lane c

- The worktree `retrogames-forge-gc-flatcoast` survived the merge (forge-merge
  re-detached it at origin/main 25dafd2, deleted the branch) — clean, no
  claim. The main checkout is detached at origin/main.
- Dev server was NOT started (the remaining steps — evidence, merge, posting —
  needed no browser). `grindbaselinecheck` (local-only, in NO workflow) wants a
  :5181 dev server for its visual leg; it was not needed (the slice's evidence
  is `measured` = grindcheck) and its hung recorder was cleared.
- The coast law lives in one gate + one factor in sim.js (`quiet`, `coastK`);
  the grindcheck `--mutate coastoff` row catches its removal. The four feel
  numbers are re-measured by `scripts/gcstall.mjs` (M1–M5); the feel clip's
  readings live in `~/Dev/forge-reference/grindcity/CLIPS.md`.
