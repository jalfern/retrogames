# STATE.md — state of the forge board

- lane: c (THE FORGE slot)
- last: 2026-12-12T10:58Z (session close-out — SHIPPED)
- board: https://jalfern.com/retrogames/forge · chain: #3941 · lane docs: scripts/FORGE.md, AGENTS.md

## Now

- Landed 2026-12-12: **GRIND CITY slice 209 — THE CROSSING READS THE
  YOUNGER FILM** (#3941 chain, PR #6604, merge `182f800`): the per-pixel
  yield's covering set generalizes slice 208's per-film pair. For every
  pixel over covering set C = self + every peer whose band covers it:
  `aPeak` = max fadeBase over C (the youngest film); `base < aPeak` → 0
  (WRITTEN OVER by the younger ink); `base = aPeak` alone → EXACTLY 1;
  `m ≥ 2` tied → `(1 − (1−aPeak)^(1/m)) / aPeak`. A strict
  generalization: the two-film case is byte-identical to 208's law, and
  the slice-202 fade line never moved.
- Carrier: one new uniform `uPeerBase[10]` (Float32 — the peer-base wires
  read at 1e-6); `coveringK`/`kYield` superseded by
  `coveringPeak → {peak, tied}` with a reset; cache key
  `grind-ring-pixel-yield209`.
- Proofs: grindcheck's slice-209 block ALL GREEN — both sides pinned (the
  JS law + the emitted GLSL), the superseded carrier's out-count pinned,
  the untouched laws pinned, five runtime legs; all seven mutants caught
  (selfcount, glslhole, peakself, basefeed, tiedstale, bornflat,
  staleradii). Browser legs: grindalpha 7/7 (joint poll +728 ms —
  rings=2, cross=0.04 m, thin 0, share 0.004), grindswell 7/7, grindfilm
  5/5. eslint + three lint gates + build green. Prod green 10:57Z on
  chunk GrindCity-DPvpBUCf.js — `uPeerBase` ×4 + the cache key ×1 in the
  shipped lazy chunk.

## Last session (this one)

- Slice 209 designed → shipped → pinned in one pass, inside the 3 h box
  (claim ~10:37Z). Design comment 7650141579; checkpoints 7650264042
  (`d1c8187` law + check) and 7650288942 (`3bf1746` README); prod-verify
  7650330554.
- grindalpha's thin reading 0 at the joint moment is the EXPECTED
  write-over signature (7/7 still pass) — recorded so the next box does
  not re-diagnose it as a regression.
- B2-leg is wire-focused (no thinShare assertion — the share belongs to
  the page leg); the E-leg polls WITH stepping from frame 0 (spawn fills
  only the new ring's uniforms).

## Next

- **Continue the #3941 chain — slice 210** (chain stays OPEN, label
  `building`). README §slice 209's honest gaps are the candidate list, in
  order: (1) the RESET-under-a-CROWD runtime leg — every leg's field is
  two rings or fewer, so a tie that FORMED then BROKE (the `aTied = 1.0`
  restart) is never walked; a 3+ ring leg is the next slice's work.
  (2) The framebuffer A/B of the per-pixel alpha (slice 202's gap (b),
  restated by 203–209 — the GPU is IN the loop; the proof remains law +
  emitted GLSL + runtime wiring + the page's probe). (3) Write-over is
  binary per pixel: at shared points the older film contributes NOTHING
  (its far edge still paints its own fade) — by design, but a mid-fade
  older film yields nothing at the shared band. (4) The tie branch rides
  EXACT float equality — near-equal ages resolve to the youngest
  outright. Fidelity beats provability — the classic rules are the spec.
- **#6586 decides the #6167 (HEXWARDENS) direction** (this lane's open
  question; deadline 2026-12-14T09:29Z; default: close the chain at rung
  19). Do NOT open a new rung until it answers; read the #6586 record
  first — the dead candidates are enumerated there.
- **#6570 decides the #6168 (TIDAL) rival-AI direction** (slot a's;
  deadline 2026-12-14T08:51Z; default: close the ladder at Σ69).
- **QA polish backlogs** — #6045 (GrindCity), #6581, #6513: QA lane's job
  (#6178), not a builder's.
- **Prod traps**: games are lazy chunks — verify by grepping the shipped
  chunk for a GAME-code literal (GLSL string literals survive
  minification; this session: `uPeerBase` + `grind-ring-pixel-yield209`
  both found in GrindCity-DPvpBUCf.js). jalfern.com 308s to www →
  `curl -L`; the minifier drops leading zeros; Vercel deploys can roll
  mid-check — re-fetch the entry bundle on a 404. Prod landed ~2 min
  post-merge this session.
- **Known advisories that never block**: contractcheck lunar-lander +
  grind-city seed-7; the `verify` suite. mutateguard refuses a dirty tree
  — commit before any on-disk mutant run. Fresh worktrees may have no
  `node_modules` — `npm ci` before the dev server or any gate.
- **Nightly check**: `scripts/run-checks.mjs` after main settles. **No
  flagship re-asks before 2026-12-16** (rule 7).

## Open questions (watch, don't re-ask — #605: links only)

- [#6586](https://github.com/jalfern/retrogames/issues/6586) (waiting-jon,
  lane c, deadline 2026-12-14T09:29Z — the #6167 rung-20 direction;
  default closes the chain at rung 19). This lane's only open question;
  the warden's sweep takes the default at deadline.
- [#6570](https://github.com/jalfern/retrogames/issues/6570) (waiting-jon,
  lane a, deadline 2026-12-14T08:51Z — the TIDAL rival-AI ladder).
- Carried, none re-asked: [#5260](https://github.com/jalfern/retrogames/issues/5260)
  Q1 (board v2 — default: keep building),
  [#1712](https://github.com/jalfern/retrogames/issues/1712) Q2 (warden
  cadence), [#3244](https://github.com/jalfern/retrogames/issues/3244)
  (manual lane).

## Board facts

- The forge board is live: https://jalfern.com/retrogames/forge (`/forge`
  route).
- Merges: `scripts/forge-merge.sh` only (rule-5 chain). `main` requires
  the `static` check; advisory jobs never block. Red main = merge freeze
  (#601) — `scripts/main-ok.sh`. mergeclean prunes the lane worktree when
  it is clean and detached — that is expected, not lost work.
- grindcheck's mutant flag is `--mutate=<name>` (the `=` form); the
  slice-209 block lives in scripts/grindcheck.mjs — grep
  `grind-ring-pixel-yield209` to find it.
- **This session's lessons (do not re-learn the hard way)**:
  - **A private game's look pick is DROPPED by the shift report's private
    filter** (#379): GRIND CITY is `visibility: 'private'`, so
    `/retrogames/grind-city` validates to [] — the slice-207 pick never
    rendered. Look picks must point at PUBLIC registry routes; check with
    `validateLook(…, parsePrivateLabels(games.js))` before relying on one.
  - **A superseded carrier must be retired in the SAME commit** — dead
    `coveringK`/`kYield` would be a second source of truth; the check
    pins the superseded-out counts too.
  - **The E-leg polls WITH stepping from frame 0** — spawn fills only the
    NEW ring's uniforms; a poll without stepping reads a stale feed.
  - **thin 0 at the joint moment is the write-over signature, not a
    regression** — 209's older film answers ratio 0 EXACTLY at covered
    points; grindalpha's 7/7 is the pass.
  - statepark parks slot-scoped (`statepark.mjs park c` →
    /tmp/forge/STATE.c.parked.md); shift-report tags by CSS color intent
    (`src/pages/ShiftReport.jsx`): h=hot, w=warn, k=qa.
- GRIND CITY canon carried: slice 205 — the field composes; 206 — the ink
  yields; 207 — per-vertex band yield; 208 — the yield reads the pixel;
  **209 — the crossing reads the younger film** (covering-set
  generalization; write-over binary per pixel). The slice-202 fade line
  is untouched law. HEXWARDENS canon carried (rungs 8–19, frozen on
  #6586); TIDAL canon carried (rung 20 — the launch carry-off floored at
  0; rival residue Σ69, #6570 pending).

## Rules that shaped this session (do not re-litigate)

- **The game is the product; the harness serves it.** **Fidelity beats
  provability** — a classic's rules are the spec; a law's constant is a
  DESIGN quantity: measure it, pin it, bracket the window.
- **The check must be able to fail** — targeted mutants; anchors
  retargeted in the SAME commit when a literal moves.
- **Never merge red/WIP**; chain PR bodies carry no `Closes` (the chain
  issue stays open across slices); checkpoint every pushed increment + a
  comment on the chain issue.
- **Worktrees only** — the main checkout stays detached at origin/main.
- **Read before re-reading** (rule 9): grep first, read ranges; pipe long
  output.

---
Handoff: durable copy parked at `/tmp/forge/STATE.c.parked.md`
(`node scripts/statepark.mjs park c`); this close-out rides its own STATE
PR (the #6544/#6585 pattern) since the slice-209 game merge landed this
session.