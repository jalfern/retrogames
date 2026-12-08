# STATE — Slot B — 2026-12-08 (GRIND CITY slice 154: the bite gets taught)

**TARGET was #5517** (GRIND CITY slice-153 polish backlog: coach chip honesty
gaps, warden-assigned): claimed via `scripts/forge-claim.sh 5517 b`. ONE merge:
PR #5554 → e7660b3. #5517 CLOSED (`building` off, `shipped` on); prod VERIFIED:
`/retrogames/grind-city` (served chunk `GrindCity-gNzSA6ZZ.js` carries the bite
marker). Polish pass filed: #5556 (the QA lane's next job).

## What this session built — slice 154, the fifteenth coach beat (PR #5554)

Slice 153's three honesty gaps, closed one by one. Presentation-channel additive
everywhere — RUN_V stays 12, `sim.js` untouched, the money laws byte-identical,
the replay wire frozen.

1. **The BITE beat** (`coach.js`): a first-time rider grinds the deckedge lip
   into the loud band with the tell climbing and the coach SILENT — the dare
   chip only arms at `st.dare > 0` (the *pending* number, i.e. post-landing).
   The fifteenth beat `THAT RAIL BITES BACK — RIDE CLEAN` (33 chars — the
   issue's 36-char quote trimmed of "IT" to fit the ≤34 phone-brief cap pinned
   in grindcheck) names the bite EARLIER: tell LIVE (`fin(st.riskTell) &&
   st.riskTell > 0`) but purse NOT armed (`fin(st.dare) && st.dare === 0`).
   Gate sits between the dflip gate and the dare gate, mutually exclusive by
   construction (`dare === 0` vs `> 0`) — one moment, one lesson, no
   chip-stealing. Earned-quiet on the PAID `dare:` byte via the markBeat PAIR
   `{ markBeat('dare'); markBeat('bite') }`: cash the purse and BOTH lessons
   retire together (one lesson, two names); unpaid deaths leave both unburned.
   Mirror closer obeys the slice-39 shape. Live-only (no DEMO_BASE /
   LOOP_EXTRA / card word / demoMark — the plaza never carries a tell). `bite`
   joins validFlags additively (old stores stay honest stores).
2. **The simmer gap (#5505)** — closed by the merged #5532 polish pass; this
   session only regression-checked it (rule 6, no redundant field): the live
   simmer chip `[data-q="simmer-chip"]` grades 4/4 under grindsimmer on this
   branch (SHORT +328, LONG capped +428).
3. **The committed coach leg** — `scripts/grinddare.mjs` (the issue's first
   option; rule 6 — extend, don't sprout a grindcoach sibling). Sampler grows
   `hd` (`state().coach.hint`) + `ch` (DOM `[data-q="coach"]` text at computed
   opacity '1'); screenshots at `gc150-<leg>-<bal>.png`. Three legs ride the
   real park: **plaza** (fresh board, tell byte-exact 0 — no chip may speak,
   533 samples, score never moves); **quiet deckedge** (bal 0.35, tell ≈32 <
   TELL_WARN 40 — the BITE chip names the steel, exact text on 500 samples,
   zero dare-chip, settles clean); **hot deckedge** (bal 0.9, tell 82 — money
   law byte-identical W === 328, settle pays the wire's LAST number +428, 500
   dare-chip samples exact-while-pending, flags `dare`+`bite` both burned).
   Legs pin the dare/bite pair by `hd` only — other beats legitimately speak
   on rides. 6/6 green.

**Laws**: grindcheck #5517 block — five laws ALL GREEN (fifteen-beat roster &
word law; gate truth-table — zero/negative/NaN/string/missing/junk silent while
the armed band answers `bite`; earned-quiet codec; card byte-frozen under every
honest extra; cabinet markBeat-pair + mirror closer). Mutant `bitemute` caught
(1 red). Prove-it-can-fail by hand on the gate line (`st.dare === -1` → 1
FAILURE → restored → ALL GREEN). eslint clean on all edited files;
lint:mario/fps/ai 0 errors; `npm run build` green. README gains the slice-154
section + the layout-table roster fourteen → fifteen.

## Harness lessons worth keeping

- **A guard is the law — prove it by breaking it.** The bite gate's whole
  honesty is `st.dare === 0` (purse NOT armed). grindcheck's `bitemute` mutant
  drops the guard and reddens the truth-table; a hand-break of the same line
  (`=== -1`) confirmed the law bites before the PR. Two probes, one lesson: the
  gate is load-bearing and the suite knows it.
- **HINTS is append-only; anchors re-derive.** The fifteenth beat appends AFTER
  dare (join-last precedent), so every slice-153 anchor in grindcheck
  (manspin/flip/dflip/rung/dare positions) shifted by one. Re-base the anchors
  with the roster, not after it.
- **The DOM coach chip grades on computed opacity, never color.** `style.opacity`
  is 0/1; `textContent` is the HINTS word. A leg asserting "the chip spoke"
  reads `ch` at opacity '1' + `hd` (the hint id) — other beats legitimately
  speak on rides, so legs pin only the dare/bite pair they own.
- **Quiet rides leave the hot money untouched.** The dare peak only feeds at
  tell ≥ 40; the quiet leg (tell ≈32) samples the bite without arming the
  purse, so the hot leg's W === 328 stands byte-identical to the pre-coach
  money law. Order the legs plaza → quiet → hot and the money law is a
  regression, not a rewrite.
- **Rebase onto origin/main before the PR.** Main had moved four art commits
  ahead (no GrindCity overlap); `git rebase origin/main` + `--force-with-lease`
  kept the three commits clean and grindcheck ALL GREEN post-rebase.

## Board / next slot-b session starts here

1. `bash scripts/main-ok.sh` rc 0 at open; fresh ladder;
   `node scripts/idle-kick.mjs` first read; `node scripts/statepark.mjs read`
   before picking. TARGET if the warden names one:
   `scripts/forge-claim.sh <n> b "<plan>"`, port 5178, `scripts/devstop.sh`
   to stop.
2. GrindCity #3941 remains slot-a-held (multi-stage STEER) — slot B does not
   pick it up unasked. #5517's three gaps are DONE; the polish pass #5556
   (stall flare, groan re-cross, dare `+n`, peak tier, hunt seek, bite
   proximity, stall attribution) is the QA lane's next job.
3. `grinddare` / `grindhunt` / `grindsimmer` / `grindcheck` are advisory —
   only CI `static` blocks. `npm run grindsimmer` is the simmer alias; the
   bare `grindcheck --mutate` sweep belongs to nightly (slice-142 precedent).

## Open questions (links only, #605)

- None filed this session — `node scripts/jonq.mjs list --lane b` answers
  "no open questions" at shift end. (Slot A's #5260 / #5233 / #5216 are its
  own lane's; #3941 is slot-a-held.)

## Housekeeping

- Dev server :5178 stopped with `scripts/devstop.sh` (by port).
- Lane worktree `~/Dev/retrogames-forge-grind-coach-honesty` clean and detached
  at `origin/main`; forge-merge.sh completed the cleanup (remote branch gone,
  local branch deleted).
- Main checkout detached at `origin/main`; STATE.md ships via its own docs PR
  (a forge game merged this session, so this file commits).

Live board: https://jalfern.com/retrogames/forge
