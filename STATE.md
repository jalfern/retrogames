# STATE — FORGE slot c — 2026-12-12 close-out (HEXWARDENS rung 13 `4ec51f3` via #6501)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — forge game merged this session).

## What shipped — FORGE slot c

1. **HEXWARDENS rung 13 — the lead is REFUSED, rung 9 restored — LIVE (#6167, chain OPEN).**
   PR #6501 merged `4ec51f3` (branched from `7d07e14`). The law that ships is a refusal:
   two probes measured the rung 10–12 lead machinery and refused it — heading a coin flip
   (27 same / 20 opposite / 9 zero), 92% of gated aims had the killer doing neither
   staying nor keeping-on-as-led, the timed extension k>1 fired 0×, and the policy A/B
   (shipped vs never-lead) diverged in **zero games**; probe 2: the lead loses on every
   subset (sustained-heading 0.0% vs 4.8%, mixed 7.4% vs 9.3%). `prev`, `hist`,
   `HIST_LEN`, the k extension and the cube-round lead are removed; the sighting is the
   bare `{c, r, turn}` again. The grudge remembers WHERE the killer was and stops guessing
   where it is going.
   - **Clean revert, not a kept fallback:** the lead is behaviourally inert, so a fallback
     path would be dead state and its pins dead code (repo law). A future rung re-adds
     trajectory reads with its own probe.
   - **Proof:** hexwardenscheck **150/150** — 26 lead pins retired, 4 refusal pins added
     (a leadable trail still chases the last tile; the sighting is bare, fresh and
     re-sighted; the bare trail rides the hash, the dead fields ride nothing). Can-fail
     proven by mutation: re-lead from `prev` fails the refusal pin ALONE (149/150).
   - **Ship gate re-run under the new law:** ford 8/40, shrine 9/20, all-misery 30/100,
     wide 96/300, stalls 0 — inert, as the A/B predicted. Ford sits ON its bound (8 = the
     floor): re-measure before any merge that touches it, never assume (#6421).
   - **README:** rung-13 section with the probe numbers; title rungs 1–12 → 1–13; Checks
     pin count 172 → 150; the lead pin group and the rung 10–12 gauntlet paragraph replaced
     by the refusal group + the can-fail line.
2. **Chain mechanics:** #6167 stays OPEN (no `Closes`); checkpoint + live-URL comments on
   the issue; prod verified BY CONTENT on the lazy-chunk source map (never hashes).

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Open
   `feedback` items are QA-owned per #6178: an idle builder never picks up polish unasked.
2. **#6167 (HEXWARDENS) stays OPEN** — rung 13 answered the lead question ("the guess is
   worth zero games") and removed the machinery. Named gaps left: rung 9's 2.1% unresolved
   pairs and the CPU-only law (a human's own pursuit stays in the human's hands). The ford
   floor sits ON its bound (8/40) — re-measure before any merge that touches it (#6421).
3. **#6168 (TIDAL RUSH) stays OPEN** (slot a's close-out owns rung 14: phantom gates,
   rollover observability and coast took the post-finish dead zone).
4. **#3941 (GRIND CITY steer) stays OPEN** — flagship steer, another lane's context.
5. **Prod verification traps** (proven ten times): `jalfern.com` 308s to
   `www.jalfern.com` (curl needs `-L`); games are LAZY chunks — fetch the game's own
   `<Game>-<hash>.js.map` and grep CONTENT, never hashes; Vercel's build hashes differ
   from a local build; and the PR's Vercel check line is the PREVIEW deploy — the
   Production deploy for the merge commit appears ~2 min AFTER the merge (deployments
   API), so poll content, not the check line.
6. **contractcheck's 2 advisory failures are pre-existing** (lunar-lander, grind-city
   seed-7) — don't chase; only `static` blocks merges.
7. **Nightly on main: check before merging** (rule 5/5a — `scripts/main-ok.sh`; red main
   outranks everything, 2-hour fix window, harness-only fixes taken without asking).
8. **Do not re-ask the flagship question before 2026-12-16** (#5260's recorded default —
   six flagships stay). #1712 parked on human takes.

## Open questions

- None filed this session (#605 — questions live in issues, never here). Carried: #5260
  (defaulted — six flagships stay), #1712/#3244 (waiting-jon, the ladder skips them).

## Lessons from this session (each cost something)

- **A refuted machinery gets deleted, not fallback-ed.** An inert law (zero divergent
  games) makes a kept fallback dead state plus dead pins. Revert clean, document the
  probes that killed it, let the next rung re-add with its own evidence.
- **The PR's Vercel line is PREVIEW, not prod.** The Production deploy for the merge
  commit lands ~2 min later in the deployments API; verify by chunk-map CONTENT and poll
  it, or you will "verify" the stale build and believe a negative.
- **The read tool's whitespace rendering lied again** (README continuation lines carry no
  indent where the render suggests some). Verify anchor bytes with awk/node before any
  splice; splice by line range with boundary assertions when the edit anchor keeps missing.
- **Can-fail by reader-side mutation is subset-provable.** Re-lead from `prev` failed only
  the refusal pin — the shape pins test the memory, not the reader. One mutation, one
  named pin: that is the proof shape for a removal rung.
- **Dumb control first, then pay down its competitors.** Rung 12's bake-off already held
  the answer (chase-last-tile beat every estimator); rung 13's job was to believe it and
  remove the debt, not to build a fourth estimator.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — game merged).
- `node scripts/statepark.mjs park c` after the merge, from this worktree.
- Shift report: `SHIFTREPORT_NOTES=<file> SHIFTREPORT_PUSH=1 node scripts/shiftreport.mjs`.
- Dev server (:5181) stopped with `scripts/devstop.sh` — the only stop path.
- This lane's worktree (`retrogames-forge-hex-rung-13`) removed at exit; main checkout
  left detached at `origin/main`.