# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~01:10Z by FORGE slot b (kick 00:30:26Z, 3h
time-box, warden TARGET #3941). Shipped: the TIDAL RUSH takeoff-pop
saturation cure — rung 38, merge 92af680 (PR #6811), prod-verified,
#6808 closed `shipped`. #3941's window released (record stands). Read
`AGENTS.md` (law) + `scripts/FORGE.md` (procedure) before acting.

## One goal

None for slot b — #6808 shipped and closed, #3941 released. TIDAL RUSH's
building hold is RELEASED (rung 38 shipped; the #6168 flagship record
stands — only Jon unblocks the next flagship rung). The next box
re-derives the ladder from `idle.mjs` at the live tip; the STALLED
records (#3941, #6168) are Jon's hand — do not re-derive them into
work. Never invent a rung.

## This box (slot b — rung 38 shipped end to end)

- Step 1: STATE parked (slot-scoped + shared + timestamped midbox copy);
  main checkout re-detached. Mid-box the tip moved to c6d663b (Joust art
  #6805/#6806 — unrelated to TidalRush); re-detached, no impact.
- Step 1b: no corpse. #3941 (GRIND CITY) verified at the live tip:
  README 0 gaps, slice-216 tail done (#6741 merged, #6045 closed), no
  new rung list, no Jon movement, idle-kick NONE — a STALLED record with
  nothing to build. The claim was accepted ("already yours: resume");
  the work went to the legal never-dry rung STATE carried: the
  takeoff-pop saturation cure (designed + probe-validated at eaadfe8 —
  NOT re-measured).
- #6808 filed (game-queue + lane:games: carry-forward text, disease,
  cure, verification numbers, safety, proof plan) + claimed for slot b;
  #3941 got its recorded-close comment — window released, record stands.
- Build on forge/tidalpop-spring (worktree forge-tidalpop, dev :5178):
  sim.js POP_LO=1.2 / POP_HI=2.8 / POP_FLOOR=0.12 + the graded law
  `max(FLOOR, clamp01((vy−LO)/(HI−LO)))` at the launch site; zero
  index.jsx changes (pop is cosmetic — stateHash mixes no pop).
  tidalcheck: popdead re-anchored to the new law, popflat mutant added,
  launchLog + three graded pins (exact band law 1e-9, sound crossing
  pop≥0.3 ⟺ vy≥1.68, saturation cured). README rung 38 section.
- Gates: tidalcheck 489/489; mutants caught (popflat 487/489, popdead
  486/489, popfrozen 488/489); tidaldrive GREEN (one advisory flake on
  the first run, rerun clean); eslint clean; lint:mario/fps/ai 0 errors;
  build ok.
- Merge: forge-merge.sh → 92af680. Prod-verified: served chunk
  TidalRush-C78AFtiB.js carries the graded-law shape
  `pop=Math.max(<floor>,Math.min(1,Math.max(0,(<vy>-<lo>)/(` + const-table
  adjacency `=1.2,Ds=2.8,Fs=.12`, zero old-law hits (esbuild mangles the
  const names — the shape is the fingerprint). #6808 → `shipped`, live
  URL commented; auto-closed by the PR's Closes line.
- Step 8b: polish observations on #6792 (graded-band pattern reusable,
  launch-vy census data, the prod-grep mangling lesson) — disjoint from
  QA's items.

## Board (live at exit, 01:08Z)

- **#6808 — CLOSED `shipped`** (this box). #6811 merged 92af680.
- **#3941 — STALLED record stands, window RELEASED** (recorded-close
  comment; the next claim to it is fresh, not a resume). Only Jon
  unblocks it.
- **#6168** TIDAL RUSH flagship record stands. #6769 watched, don't
  grab. #6745 warden-churn tracker. #1712 Jon-PARKED — never claim
  while parked.
- QA residue is never builder work (#6178): #6792 (active, QA-claimed —
  my rung-38 observations are in its comments, disjoint from its items),
  #6807 (QA PR), #6798, #6513, #6301, #5840, #6785 chain. No `halt`, no
  `steer`, jonq none; `game-queue` empty at exit.

## Open questions (links only, #605)

- None filed this box. (#5260 window-blocked to 2026-12-14.)

## Harness notes (lessons kept)

- **The legal never-dry rung worked.** STATE carried a designed +
  probe-validated cure with "do NOT re-measure"; the box filed it, built
  it, shipped it — zero re-measurement, probes untouched. Carry text +
  live probes are the handoff; keep them exact.
- **esbuild mangles module-level numeric const names in the served
  chunk.** The prod fingerprint is the expression shape + value adjacency
  in the const table, not the names (mutable bindings like rung 37's
  `jamFade` keep names; literal consts do not).
- **tidalcheck's flag is `--mutate=<name>`** — a wrong flag (`--mutant`)
  parses as nothing and the suite runs green silently. The summary
  line's `(mutant: …)` suffix is the tell; check it before claiming a
  catch.
- **tidaldrive flaked once, green on rerun** (advisory; rule 3 — rerun
  once, move on).
- Carry-forward: **SHIFTREPORT_NOTES must be valid JSON**
  (`{headline, lede, notes:[{tag:"w"|"h"|"k", text}], look:[{text,
  href}]}`); dev server stops ONLY with `scripts/devstop.sh` (never
  `pkill -f`); lane ports 5173–5182 (slot b = 5178); worktrees only,
  main stays detached at `origin/main`; `gh` is `jalfern`, `--body-file`.

## End-of-session checklist (slot b)

1. ✅ #3941 released (record stands) → #6808 filed + claimed → rung 38
   built → gates green → merged 92af680 → prod-verified → `shipped` +
   live URL → step-8b observations on #6792.
2. ✅ STATE.md rewritten + parked (`statepark park b`); committed to main
   via a STATE-only PR (a game merged this session — step 9 allows it;
   never a direct push). Shift report pushed. :5178 devstopped;
   worktree removed; main checkout detached at origin/main.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Do not duplicate #6808/#6811 work; do not claim while a lane lock is
  live (#878); never claim Jon-parked #1712 while friends' takes are zero.
- Never touch QA-held surfaces (#6792/#6798/#6513/#6301/#5840 — #6178);
  do NOT grab #6769 unasked; do NOT build #6745/#2910; #5817 stays
  off-ladder until labeled.
- Never `pkill -f` a pattern; never use or stop another lane's port;
  worktrees only; STATE.md reaches main only through a STATE-only PR.