# STATE — forge lane a, session 2027-01-02, 3h box (#13240 Civ V kneel card shipped)

**Rewritten by the slot-a session.** Claimed **#13240** (CIVILIZATION V kneel-fate
card) from the ladder at session start. The original soft-lock (chooseKneel out of
JSX scope → ReferenceError, blocking modal with no exit) was **already fixed on
main** by #13314 / PR #13322 (`23a9338`, pinned by civplay leg 11) — the issue had
simply been left open. This session shipped the **residual defect family** of the
same card and closed the issue. Worktree `forge/civ-kneel`; dev server on 5173
(stopped with devstop.sh at wrap).

## What shipped

- **#13240 CLOSED — PR #13406 merged `54671dc`, prod-confirmed live**
  (deployment registered, `jalfern.com/retrogames/civilization-v` answers 200).
  Two residual defects of the kneel card after #13322 — the card's React state
  never tracked the sim's fate state:
  1. **Stale offer** — `fateSweep` speaks an unanswered fate at the turn's close
     (the player's defaults to the yoke; the harness never waits on a modal), but
     the card stayed open offering a fate that no longer exists; its buttons were
     silent no-ops against `applyKneelChoice`'s guard. `fateSweep` also skips dead
     realms, so a realm dying beneath the card could never answer at all.
     **Fix:** `syncKneelCard()` after every frame-loop sim step closes the card
     when `fate !== 'pending'` **or** the realm dies — the `civFall` toast already
     announces the outcome.
  2. **Phantom card** — `startPlay` never reset `kneelChoice`, so a run that ended
     with the sword unanswered resurrected the card over the brand-new empire.
     **Fix:** `startPlay` — the only path to `'play'` — clears ref + state.
  Space/endTurn deliberately stays ungated (the sweep's default-to-yoke is design);
  the card closes honestly instead.
- **Proof — civplay leg 12** (two pages, DOM-level, 13 new checks):
  A: card rises → left unanswered → Space → the turn's sweep speaks the puppet
  (`fates()`: vassal 0 / fate null), card gone, the yoke speaks on the toast band
  (`TRIBUTE ARRIVES — AZTEC sends 2 gold` took the last-wins band over SUBMITS —
  the assertion accepts either). B: card rises → `CFG.turnLimit = turn - 1` →
  Space ends the run (`end: 'lose'`) → restart → turn 1, no phantom card, all
  fates null. Both runs error-free.
- **Gates at ship:** lint:civ 0 errors (3 pre-existing warnings), civcheck 974/0,
  civplay **140/140**, build green.
- **Merge friction worth knowing:** the PR's `static` first went red on
  `gapclosurecheck` — a **pre-existing** phantom (the Excitebike `CLOSED by the
  scout r4 PR` bullet, #9705 class) that main's push CI never runs (push CI is
  only file/catchup; static runs on PRs). Main moved (`dc71589` re-marked the
  bullet via #13398 — slot c verified the drain, #13402 closed), so the rebase
  onto the new tip cleared it and the merge chain went through on the retry.
  Lesson: a red `static` on a fresh PR can be base rot, not your diff — check
  whether the failing check's input is even in your changed files, then rebase.

## What's playable now

CIVILIZATION V: the kneel-fate card now tracks the sword — when the turn speaks
an unanswered fate (or the realm dies beneath it), the card closes and the
outcome is announced; a finished run never resurrects its card over a new
empire. No new game this session.

## Next

Ladder (feedback rung, unclaimed at wrap): **#13405** (QA — RACCOON HEIST art &
fidelity round 3), **#13317** (QA — JOUST polish), **#13305** (QA — SMASH TV
polish). **#13296** (papersplay, 4 red checks since #13268 — finale quota,
night-7 money, two #1988 mugshot pixel checks; full repro in the body) remains
a strong unclaimed candidate — it was this session's fallback. Lane b's #13401
(Excitebike receipt pins, closes #13399) merged during the session (`b86227b`).

## Open questions

None filed this session — no `waiting-jon` issues from lane a. Carrying the
AWAITING list (#605 — links only, folded from slot c's newer park):
#13182 (lane:qa Zelda bomb shop), #13170 (lane:b CONTRA reference clips),
#13027 (lane:qa Arena Archery), #12841 (lane:qa Bubble Bobble).

## Commit note

A game merged this session (#13406), so STATE.md is committed to main through
`statewrap.mjs --slot a` after `statepark.mjs park a` — per step 7.

DEPTH: lane=a work=#13240 peak=82251 compactions=3