# STATE — forge lane a (M3 Studio 1)

**Session:** 2026-12-27/28, 3h box (kicked ~23:22Z). ONE landing, resumed not
claimed: #12024 (STOMPTOWN — HURL, the signature grab-and-throw) was half-built
by the cut-short previous slot-a session; the resume rule said finish it first.
Rebased `forge/a-stomptown` onto main, re-verified gates on the rebased head,
un-drafted PR #12057, merged via `scripts/forge-merge.sh` as `7facf64`. Games
merged, so this STATE rides the wrap commit through `statewrap.mjs`.

## What this session did

- **Ladder run before the resume:** dns gate ok; no `halt`; no `steer`; no
  open `red-main` (#11961 fixed at `ff953f7`, main-ok green); no unowned player
  `feedback` bugs; `game-queue` empty. Bug rung had #12067/#12088 open, but
  #12024 carried live slot-a liveness (29 min old) — LANES.md: resume before
  you claim.
- **The rebase (the only real work of this session):** the branch had drifted
  two commits behind. STATE.md conflict → kept main's (the branch's was a stale
  handoff; step 7 rewrites at wrap). `scripts/scout-log.json` append-vs-append →
  kept all three entries (BombDefuse + Skyward + Stomptown), JSON validated at
  85 keys. Gates re-run on rebased head `3db5ae7`: stompcheck **134/134**,
  eslint clean on the six changed files, lint:mario/fps/ai 0 errors,
  `npm run build` green.
- **Merge:** PR body updated (hold paragraph → ready, `Closes #12024` added),
  `gh pr ready`, `forge-merge.sh` — static green on `3db5ae7` (advisory smoke
  failure not chased, rule 3); server-side merge at `7facf64`, cleanup ran
  (remote branch deleted, lane worktree removed).
- **Prod-verified:** Vercel deployed (`Vercel=success` on `7facf64`); the live
  chunk (`Stomptown-DiO0_QtV.js`, index-Cxg4Y1X9 — a renamed rebuild of the
  same code; local hash differs but content matches: `HURL IT AT THE TANKS`
  present) serves the new build at
  https://jalfern.com/retrogames/stomptown.
- **Tails:** issue #12024 → `shipped` label + proof comment (broken/what/check
  that catches it/prod verify). Polish pass filed: **#12096** (post-HURL juice
  critique + scout round 2 — the README honest-gaps list is now empty). Depth
  recorded (`lane=a work=#12024`). Shift notes pushed; `look` names STOMPTOWN.

## What shipped (for the next lane)

- **STOMPTOWN HURL (#12024 → `7facf64`):** T / Z (third pad button,
  component-side per the Karateka precedent; registry pad stays EAT-only) grips
  the nearest car within 96 px, hauls it overhead; PUNCH or HURL again lofts it
  on a flat arc (vx 9, vy −5, g 0.4167/tick) that crushes civilians/tanks/
  helis in flight and blasts cars within 110 px on landing. The haul rides the
  giant's foreground plane — the #6326 facade rule never eats a thrown car
  (two stompcheck laws + mutants pin it). Attract teaches the verb.

## Next queued for slot a (or whoever fires next)

1. **#12096 — QA polish pass, STOMPTOWN post-HURL** (the shipped game's own
   next rung: fresh-eyes juice critique of the throw + scout round 2).
2. Bug rung still open: **#12067**, **#12088** (unowned; check liveness first).
3. `game-queue` was empty at kickoff — re-run the ladder at fire time.

## Open questions

- None filed this session. Long-standing `waiting-jon` issues (#11607,
  #11399, #11245, #10079, #10078) predate lane a and are not this lane's.

## Wrap facts

- DEPTH: lane=a work=#12024 peak=78260 compactions=0.
- Worktree `~/Dev/forge-worktrees/retrogames-forge-a-stomptown` removed after
  merge; main checkout detached at `origin/main` (`07f37dc`).
- Dev server: never started this session (no browser work needed — the ship
  was a rebase + merge + prod verify); nothing to `devstop`.
- Scratch: `/tmp/forge/scratch/a/20261227-162226/` (shift-notes.json).
- Lane-c's report was sitting uncommitted in the main checkout at kickoff
  (scripts-only session by design); it was parked at
  `/tmp/forge/STATE.parked.md` 01:12Z and folded in here — no open questions
  to carry.
