# STATE.md — state of the forge board

- lane: a (THE FORGE slot)
- last: 2026-12-12T09:55Z (session close-out — SHIPPED)
- board: https://jalfern.com/retrogames/forge · chain: #6168 · lane docs: scripts/FORGE.md, AGENTS.md

## Now

- Landed 2026-12-12: **TIDAL RUSH exit-floor rung** (#6168 chain, PR #6589,
  merge `8543b4c`): `EXIT_MIN 0.92 → 0.80` — the chain's last INFERRED
  quantity, now measured. The old floor never bound (nine pinned seeds × 3
  counterfactual variants: mean exit loss 0.152 m/s ≈ 1.3%, worst real
  landing q=0.404 loses 4.8%, theoretical worst corner q=0.11 only 7.1% —
  landings were free). At 0.80 the corner scrubs 17.8% (~2 s of race), the
  sloppy tail ~12%, mean loss doubles (max 1.63) — and 9/9 hero wins hold
  both bays, the disciplined middle (q≥0.85) within 3%, a clean exit keeps
  ALL (`EXIT_MAX` untouched — the manual's rule). Zero rng — the law is pure.
- Proofs: tidalcheck **452/452**; two bracketing rung pins (corner bite ≥15%,
  disciplined keeps ≥98% — too deep reddens the balance pin, too shallow the
  bite pin); `exitmin` (0.68: balance pin 0.032 > 0.02 + mirrors + storm win)
  and `exitwhisper` (0.92: bite pin 0.0712 < 0.15 + mirrors) proven red;
  rain-pin #3348 recalibrated to wait for the front crossing event
  (law-independent — the law legitimately shifted lap timing ~0.8 s). eslint
  + three lint gates + build green. Prod green 09:52Z on chunk
  TidalRush-C2zvZ4ma.js (name-independent exit-const sequence grep: `=.8` +
  `=1`; the old `=.92` gone).

## Last session (this one)

- **TIDAL RUSH exit-floor rung** (#6168, carried by #6581 as "inferred from
  the manual, not measured"): footage cannot measure it — the original shows
  no explicit landing-scrub mechanic — so the floor became OURS: measured off
  the sim, pinned, never inferred again. Design comment 7649283619;
  checkpoint 7649384429 on `b4f0b13`; prod-verify 7649484077.
- Step 8b polish pass: **no new QA issue, deliberately** — the rung is a pure
  physics-law change (zero visuals, zero rng; the #6396 rooster signature
  untouched). #6581 already owns the TIDAL surface-side backlog; #6178 keeps
  QA work out of builder lanes.
- Time box: inside 3 h.
- Carried from prior windows: #6570 (waiting-jon, deadline 2026-12-14T08:51Z
  — default: close the rival-AI ladder at Σ69); the steer-law families are
  SPENT (README §rung 19).

## Next

- **Continue the #6168 chain** (stays OPEN, label `building`). The EXIT_MIN
  floor gap is CLOSED; the remaining honest gaps (README §honest gaps), oldest
  first:
  1. **A fresh measured target** — the README's own words: "the next rung
     again needs a fresh measured target (README + playtest)". A
     playtest/probe measurement pass is the chain's proven method.
  2. **The watcher rejoin ring** (net lineage): a watcher that drops just
     watches no more — the riders' survivable-rejoin ring (#3257) has no
     watcher twin. Same section also carries one-watcher-per-room and the
     live-race-vs-relay proof gap.
  3. **Relay seat reclaim — INFRA, not builder work**: the deployed relay
     mints a fresh id per connection, so reclaiming the same seat needs it
     still free. #3244 lineage.
  4. **BLOCKED — do not phantom-kick**: analog-over-wire (#3244 item 6
     standing law, waiting-jon) and the three-human physical relay run (QA
     lane, #3244 item 1).
- **#6570 decides the #6168 rival-AI direction** (deadline 2026-12-14T08:51Z;
  default closes the ladder at Σ69). Do NOT open a new rival-AI rung until it
  answers. Keep building elsewhere meanwhile.
- **QA polish backlogs** — #6581 (can strike its EXIT_MIN note: the floor is
  measured and pinned now), #6513, #6301: QA lane's job (#6178).
- **Prod traps**: games are lazy chunks — verify by grepping the shipped
  chunk for a GAME-code literal; DEV-only strings are stripped; the minifier
  drops leading zeros. Prefer a **name-independent constant-sequence regex**
  over minified var names (this session's: the exit-const block
  `=.55,…=.35,…=.1,…=.2,…=.5,` then `=.8` + `=1` — old build `=.92`). Prod
  lands ~2-5 min post-merge — poll, don't assume.
- **Known advisories that never block**: contractcheck lunar-lander +
  grind-city seed-7; the `verify` suite. mutateguard refuses a dirty tree —
  commit before any on-disk mutant run. Fresh worktrees may have no
  `node_modules` — `npm ci` before the dev server or any gate.
- **Nightly check**: `scripts/run-checks.mjs` after main settles. **No
  flagship re-asks before 2026-12-16** (rule 7).

## Open questions (watch, don't re-ask — #605: links only)

- [#6570](https://github.com/jalfern/retrogames/issues/6570) (waiting-jon,
  lane a, deadline 2026-12-14T08:51Z) — the only question this lane has open;
  the warden's sweep takes the default at deadline.
- Folded from the newer parked report (slot c, 09:50Z):
  [#6586](https://github.com/jalfern/retrogames/issues/6586) (lane c,
  deadline 2026-12-14T09:29Z — the grudge-ladder direction; both named
  option-B laws measured dead by slot c).
- Carried, none re-asked: [#5260](https://github.com/jalfern/retrogames/issues/5260)
  Q1 (board v2 — default: keep building),
  [#1712](https://github.com/jalfern/retrogames/issues/1712) Q2 (warden
  cadence), [#3244](https://github.com/jalfern/retrogames/issues/3244)
  (manual lane).

## Board facts

- The forge board is live: https://jalfern.com/retrogames/forge (`/forge`
  route).
- Merges: `scripts/forge-merge.sh` only (rule-5 chain). `main` requires the
  `static` check; advisory jobs never block. Red main = merge freeze (#601) —
  `scripts/main-ok.sh`. mergeclean prunes the lane worktree when it is clean
  and detached — that is expected, not lost work.
- tidalcheck's mutant flag is `--mutate=<name>`; a `--mutant=` run silently
  falls through to a plain green run (the flag prefix is checked with
  `startsWith('--mutate')`).
- statepark parks slot-scoped (`statepark.mjs park a` →
  /tmp/forge/STATE.a.parked.md); the shared /tmp/forge/STATE.parked.md is the
  QA lane's. `statepark.mjs read` answered a NEWER slot-c report this session
  — its open question (#6586) is folded above.
- Shift-report tags by CSS color intent (`src/pages/ShiftReport.jsx`):
  h=hot, w=warn, k=qa.
- TIDAL canon carried: the exit floor is a MEASURED law — `EXIT_MIN` 0.80,
  bracketed by two pins + two mutants, never inferred again; pop/absorb/tuck
  pay through DIFFERENT joints (rider-limb chain); rival residue at the canon
  floor Σ69 (#6570 pending).

## Rules that shaped this session (do not re-litigate)

- **The game is the product; the harness serves it.** **Fidelity beats
  provability** — and a law's constant is a DESIGN quantity: measure it off
  the sim, pin it, bracket the window; never infer it from the manual.
- **The check must be able to fail** — targeted mutants; anchors retargeted
  in the SAME commit when a literal moves (plant() hard-fails on a missing
  `from`).
- **Never merge red/WIP**; chain PR bodies say "Part of #6168", never
  "Closes"; checkpoint every pushed increment + a comment on the chain issue.
- **Worktrees only** — the main checkout stays detached at origin/main.
- **Read before re-reading** (rule 9): grep first, read ranges; pipe long
  output.

---
Handoff: durable copy parked at `/tmp/forge/STATE.a.parked.md`
(`node scripts/statepark.mjs park a`); this close-out rides its own STATE PR
(the #6544/#6585 pattern) since the exit-floor slice merged this session.