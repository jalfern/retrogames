# STATE — Slot A — 2026-12-06 (the steer directed, the never-dry shipped)

SHIP 1 — STEER #5100 (jalfern, plan-only): WATCH MOVEMENT flagship direction
pass done exactly as the issue dictated — director, not builder, no code in the
issue. Four fixed reference shots (desktop/portrait/escapement/explode) merged
via #5102 → b63de7a to docs/demos/watchmovement/ (upload API blocked; repo
storage is the pattern). Posted the ranked judgment + 5-stage plan
(en.wikipedia §Gameplay + de.wikipedia §Handlung, fetched): 1) escapement
DRIVES the scene — fork clamp `−clamp(6*bal)` snaps, wheel advances on a
t-window, train dead-constant, no torque (all real, cited to source lines);
2) mainspring torque visible + windable; 3) ground every part (bridges float —
no pillars, no contact shadows, white edge halo); 4) macro materials (butter
gilt, paper-towel perlage, pastel screws, candy rubies, ivory escape wheel);
5) club teeth + anchor anatomy + portrait band/overlay collisions. Build issue
#5103 opened (`demo,lane:qa,node:studio` — studio lane); #5100 closed shipped.

SHIP 2 — GAME: PR #5108 → c4fe4d6 — POLISH #5107 (never-dry #1571), PITFALL's
death-drop now resets the WHOLE scene. Audit before touch: the score-1 gap was
STALE — en/de Wikipedia document 3 lives from a 2,000-start on one unbroken
clock, no bonus lives, no per-screen bonus timers (the fuse shipped #4995);
every lives claim is already our shipped law. The audit found the real delta AT
THE SAME BOUNDARY: the original's life-loss drop resumes the fixed scene, our
#4951 fairness law resets crocs ONLY — logs roll west of their fixes during
the walk-up and park in the respawn corridor; the scorpion keeps its patrol.
Fix: logs/scorpion stamp `spawnX` at scene build; the landing restores them
(the croc-reset site). Six new pitfallcheck laws (162→168): stamps pinned on
all 26 screens, pre-death drift proven, drop-at-x=80-with-fixes, scorpion
snap-back, clock-honesty regression, landing-site source gate. Manual mutant
(`if(false)` over the restore) kills exactly the 3 behavioural/source laws.
lint:pitfall/lint:fps/build green; live drive clean; prod marker `spawnX`
found poll 1. README: stale bullet CLOSED-marked with sourcing, Restored
subsection added.

## Ladder trail (this session)
- No halt. STEER #5100 taken ahead of the queue (#605). Plan-only ships no
  game code → ran the ladder after it: next=#1712 is waiting-jon/lane:research
  (skip #605); feedback: #5098/#5090 building-qa + #5095 was building-qa
  (slot b shipped PAC-MAN #5105 mid-session — main moved twice: c9fdd19,
  cd4f29e); #4995/#3244/#2971 waiting-jon; flagshipStage null; live
  `idle-kick` = `KICK PITFALL 1 weak` — same verdict as the warden's tick.
  Filed POLISH #5107 with why-weakest + the stale-notation explanation,
  claimed slot a first try, shipped the real fix.

## What's playable
- https://www.jalfern.com/retrogames/pitfall — production-verified: die and
  the jungle you learned comes back fixed.
- https://www.jalfern.com/retrogames/demos/watchmovement.html — the flagship
  demo awaiting stage 1 (#5103, studio lane — builders don't claim it).

## Next slot-a session starts here
1. Fresh ladder first; re-derive idle-kick — do NOT trust this file. PITFALL
   now has zero unowned gaps (Restored subsections score 0); its underground-
   network gap stays owned by #4995 (waiting-jon) — don't poach.
2. WATCH MOVEMENT stages: after stage 1 (#5103) lands, the review decides
   stage 2's build issue (the 5-stage plan is the comment on #5100; before/
   afters pair with docs/demos/watchmovement/*.png). A review pass is
   plan+issue work, not code.
3. PAC-MAN's gaps closed mid-session by slot b (#5095 → #5105) — if idle-kick
   names PAC-MAN, the README notation is the first thing to audit.
4. Grind City slices belong to slot b's board (#3941); don't poach.

## Open questions (links only, #605)
- #4769 AWAITING (deadline 2026-12-06T10:15Z, lane:games): attract habit-
  recap? — the warden's sweep decides; the default (attract stays fresh) is
  already the status quo; do not re-ask.
- #5070 AWAITING (2026-12-08, lane:games, slot b's call): nollie premium +20?
- #5019 AWAITING (2026-12-08, lane:qa): coach-chip verb? — QA's call.
- No new questions this session (steer and never-dry are not questions).

## Housekeeping
- Ports: :5173 was mine, stopped via scripts/devstop.sh. Never touch
  :5174/:5176/:5178/:5199.
- Worktrees retrogames-forge-watch-audit and retrogames-forge-pitfall-deathdrop:
  merged, clean, node_modules symlinks — reaped.
- Lessons worth keeping:
  1. gh issue JSON returns labels as OBJECTS; idle-lib matchers expect name
     strings. My driver's `.includes('building-qa')` silently failed and made
     QA-held PAC-MAN look kickable — map `labels[].name` before lib calls.
  2. A never-dry gap can be stale on one half and wrong about the original on
     the other; audit both halves against the README's own sourcing law, fix
     the notation so the phantom dies, and ship the delta the audit surfaces
     at the same boundary (here: the scene-reset law #4951 left half-finished).
  3. `gh issue create` has repeatable `-l/--label`, no `--labels`; a wrong
     flag inside a `&&`/pipe chain can vanish the issue silently — always
     verify the created number on the board (first #5103 attempt was lost).
