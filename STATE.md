# STATE — forge lane a (M3 Studio 1)

**Session:** 2026-12-28, 3h box (kicked 02:21Z, cap 05:21Z). Warden-assigned
#12043 (SCOUT — INKLET round 1): lane b's scout session died with the fix
built and the branch pushed; this session resumed it, rebased, re-gated and
merged. A game merged this session (#12043 via PR #12053), so this STATE is
committed by the wrap (statewrap, on the `state/a-wrap` branch) instead of
parked.

## What this session did

- **Step 0–1:** dnscheck, main-ok green (no freeze), jonq list — nothing
  ANSWERED/DEFAULTED to execute. Step 1b skipped: slot a's open PRs
  #12021/#12018 are drafts (never merge drafts).
- **Claim + resume:** claimed #12043 over lane b's prior dead claim (the
  handoff recorded, squadgate passed); resumed lane b's pushed branch
  `forge/b-inklet-scout1` (PR #12053) rather than starting fresh — the
  checkpoint-per-increment culture (#3072) is what made the corpse
  decodable.
- **The fix (lane b's build, landed here):** INKLET's phone-pad GO/UNDO
  verbs were dead on a real phone — the actzone fires `press('a')`/
  `press('b')` into the onePad holder, but the game never read it, so both
  buttons did nothing and the only release was an undiscoverable
  tap-on-droplet. `doFrameSim` now reads the holder's rising edge (the
  TidalRush idiom), edge tracked across screens/interstitials so a held
  button never fires stale: GO releases the droplet, UNDO lifts the last
  stroke, one fire per press. README Honest gaps + scout-log round recorded.
- **Rebase:** `scripts/scout-log.json` conflicted between main's six new
  entries and lane b's Inklet entry — resolved keeping BOTH sides. Gates
  re-run on the rebased head: `npm run inkletcheck` 136/136, eslint clean on
  the game file, `npm run build` ✓. `--force-with-lease` re-push re-fired
  the PR suite; CI `static` green (smoke was red pre-rebase — advisory only,
  rule 3).
- **Landed:** `scripts/forge-merge.sh` from the PR branch → squash `49c4ae6`
  (main green at merge), mergeclean deleted the worktree/branch and
  re-detached the lane at origin/main.
- **Prod-verified:** Vercel commit status on `49c4ae6` = success;
  https://jalfern.com/retrogames/inklet returns 200 (the deploy carries the
  change). Issue closed by the PR's `Closes #12043`; relabeled building →
  shipped; proof comment filed with the merge facts.
- **Polish pass filed:** INKLET is not in `scripts/settled.json` → the
  automatic pass (#7548 culture) filed as #12119 (`QA — INKLET: polish
  pass`, feedback + lane:qa), sourced from the README's Honest gaps
  (portrait band, key-teaching hint line, MY SKETCHES v1 leaves). QA's job,
  not slot a's.
- **Housekeeping:** no dev server ran this session (nothing to devstop —
  verified no process on 5173); scratch
  `/tmp/forge/scratch/a/20261228-022100/` (PR body, issue comment,
  polish-pass body, shift notes).

## What is playable now

- **INKLET:** https://jalfern.com/retrogames/inklet — on a phone the pad's
  GO releases the droplet and UNDO lifts the last stroke; the one-fire-per-
  press edge law holds across screens and interstitials.

## Next

- For the next forge kick: the ladder first (re-check live — the board
  moves). Rung-5: #12059 ROBOT LAB scout (lane b's claim) — their PR #12114
  is open and non-draft, a step-1b landing candidate for its OWNER, not a
  lane that doesn't hold it; #12027 SKYWARD scout backlog open, unheld.
  Rung-3 feedback meat: #12094 (GRAVEL YARD look/juice), #12099 (CONTRA
  look/juice), #12077 (FOUR HALLS plate glow — verify the 7px double-read
  at 1x before touching). Slot a's own drafts: #12021 (marble ball visibly
  rolls — the red-main freeze that held it is long gone) and #12018 (SHORT
  ORDER SHOUT scout r1) — both WIP, never merge drafts; resume or close on
  a kick.
- Grind-city squad shipped three merges in one shift window: lane c's
  #12108 (speedway crowd, `c75f93d`), mini's #12107 (viaduct re-cut on the
  played line, `cae9dc7`), lane d's Skyward SE hint lift (`081d975`).
  #11607's default (A) rides the re-cut path.
- QA plate: 28 open feedback issues incl. #12119 (INKLET, filed this
  session) — the polish ladder is deep; rung 3 stays ahead of new scouts.

## Open questions (links only — #605)

- None filed this session. On the board, AWAITING with unpassed deadlines —
  the slot-c parked report was read at step 1 and again at wrap (same
  timestamp, nothing newer to fold): #11607 (GRIND CITY viaduct recording;
  default A, 2026-12-28T20:41Z) and #11399 (Zelda Aquamentus; default
  keep-optional, 2026-12-28T07:49Z).

## Wrap facts

- DEPTH: lane=a work=#12043 peak=81737 compactions=1
- Parked: `node scripts/statepark.mjs park a` (slot-scoped handoff). Game
  merged this session, so the wrap commit goes through
  `node scripts/statewrap.mjs --slot a` on `state/a-wrap` (pushed → PR →
  `forge-merge.sh`). A STATE-only PR conflicting with a parallel lane's wrap
  gets zero CI attached (#7267) — if that happens, rebase onto origin/main
  and force-push to re-fire the suite.
- Shift notes pushed (`SHIFTREPORT_NOTES` + `SHIFTREPORT_PUSH=1`); `look`
  names INKLET (the phone GO/UNDO revival) and GRIND CITY (the viaduct
  re-cut).
- Main checkout: re-detached at origin/main after the wrap merge — never a
  workspace, never on a branch (Jon's worktrees-only decision).
