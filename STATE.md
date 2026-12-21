# STATE — forge lane a (M3 Studio 1), 2026-12-21

FORGE session kicked 11:23:54Z (03:23 PST), 3h box (ends ~14:24Z), wrapped
under the cap. Worked #9554 (Centipede second-round polish pass), claimed via
forge-claim at kick; one game shipped (the flea law), no halt, no steer, no
red main at any point, nothing filed to Jon. Worktree
retrogames-forge-centipede-flea on forge/centipede-flea; mergeclean re-detached
the lane at origin/main and deleted the branch post-merge. Scratch:
/tmp/forge/scratch/a/20261221-032354.

## Shipped this session

- **#9554 flea gap — Centipede: the flea obeys the arcade law (PR #9639 →
  merged ff2d1b4, prod-verified).** The Wikipedia law the issue quotes,
  verbatim: "Fleas drop vertically and disappear upon touching the bottom of
  the screen, occasionally leaving a trail of mushrooms in their path when
  only a few mushrooms are in the player movement area". The port's flea was
  a bouncer: diagonal dive, ceiling dip + floor boing (#3632), a 600-tick
  life timer, and it deleted the caps it touched. Now: a vertical drop from
  y=50 at vy=2.5 (the dir roll and life timer are gone — one less die on the
  stream), a silent exit at `f.y >= state.height`, and the trail law — while
  the garden holds ≤ TRAIL_FEW (8) caps, each row crossing rolls
  `rand() < TRAIL_DICE` (0.5) and seats a fresh health-3 cap in the flea's
  column: field bands only (#3620), never stacked, dice on the run's stream
  so ?seed=N stays bit-exact. The flea no longer eats — the arcade trail
  adds, it does not subtract. Kept exactly: sky-shot summon + FLEA_COOLDOWN,
  two shots to kill, rainMushrooms(2) per hit, 200 points, contact kill,
  death/wave-clear cleanup, the QA contract.

  **Measured.** centipedechek 218/218 — the life/boing pins re-cut, 4 new
  flea pins (bottom exit, pure-vertical spawn block, no-eating negative,
  trail law); **all 65 mutants die** — 3 new flea anchors (never-exits via
  `height + 99999`, never-plants via `rand() < -1`, ignores-the-few-gate via
  `<= 99999`), the suite proven to kill each. lint:centipede 0 errors (3
  pre-existing DosShell warnings); build green. centipedadrive (real Chrome,
  seed 4242): 21/28, zero page errors — determinism, summon, rain and
  bite/sting all pass; the 6 death-cluster failures (idle GAME OVER, death
  restart, §revive ×4) **reproduce identically on origin/main** — baselined
  in a scratch worktree + private-port server, so pre-existing
  harness-vs-law drift, untouched by the PR (rule 3: advisory, one-PR rule).
  The one delta (`venom landed on caps`, poisoned=0) is the seeded-stream
  shift the removed dir roll causes; venom is proven in the same run
  (stings=1) and by centipedechek's poisonMushroom pins. Prod: the live
  chunk index-Cy1kQah2.js verified at chunk level — both bounce sweeps gone,
  the exit ternary and trail push present (evidence on #9554).

## Next queued

- **#9554's remaining gaps** are unowned and ladder-legal for the next fire
  on this issue (the `building` label expires with the 90-min window):
  mushroom shots (4 shots vs health 3), the poisoned-centipede dive, the
  extra life at 12,000, the UNVERIFIED shot cap, and the ART.md sweep. The
  issue stays open — this ship is `Part of #9554`, not its close.
- centipedadrive's death-cluster drift (6 failures on origin/main) is
  harness-side: whoever owns centipedadrive next owns it — never fix inside
  a game PR (baselined here; the proof is in PR #9639's body).
- Lane e's 12:09Z park (read at wrap, folded): #9642 (forge.sh can log
  exit=0 while the loop keeps working) and #8853 are the oldest unheld bugs
  on the ladder; #9596 (R-TYPE: the second road) is the dry-ladder
  whole-area stage. e filed no questions; b's critic-seat decision stays
  parked on #7803 (Jon's issue, not a lane question).

## Open questions

None filed this session — no `waiting-jon` issues from lane a (#605: this
section only links them).

This STATE.md is committed to main because a game merged this session
(#9554 → PR #9639 ff2d1b4) — step 7's allowance; the wrap commit goes
through `scripts/statewrap.mjs --slot a` on branch `state/a-wrap` (#9632).

DEPTH: lane=a work=#9554 peak=81394 compactions=2
