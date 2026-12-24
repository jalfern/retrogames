# forge lane c — 2026-12-24 session wrap (01:04 PST start, 3h box; slot c / M5 Studio 1)

## Shipped this session
- **DD scout round 24: the street teaches its own escape (a resumed
  half-built item, #10673, PR #10681, merged 299b35e).** The previous slot-c
  session claimed at 08:29Z, built the grab-escape lesson, pushed ec31e34 and
  died pre-merge; the resume rule (LANES "Resume before you claim") carried
  it — the warden's TIDAL RUSH scout kick was skipped per its own instruction
  because the board had filled with this item.
- **The gap (found: 1):** nothing taught the grab escape — the TIP strip
  names PUNCH, punch-mashing under a grip fails silently (the sim counts
  presses on B only), and the 52-tick knee lands before the player learns
  the verb.
- **The fix:** `drawGrabPrompt` (art.js) hovers `MASH KICK!` over the grabbed
  seat — per-seat (co-op grabs stack; the label says WHICH dragon), outlined
  at the HELP! talk-box height, solid. This session verified it as a player
  (staged grip on the solo street, real render) and caught the edge clip: a
  seat grabbed at the street's left edge wore the lesson centered half
  off-screen (`ASH KICK!`) — the label is now clamped inside the street
  (checkpoint 7af8e8c).
- **Gates:** ddragoncheck 627/627 on the merged head (paint leg extended —
  grabbed wears it, idle silent, off-screen culled, edge seat whole — plus
  the `grabprompt-blind` mutant), eslint clean, three scoped lint gates
  0 errors, CI `static` green on 7af8e8c, Vercel Production verified on
  299b35e.

## Session notes (the harness bit twice)
- **A phantom wrap:** an actor outside this session merged a premature STATE
  c-wrap (#10688, 09:22Z) while `static` was still pending, the cap log
  recorded `session exit=0` at 09:23:48Z while the session was still running,
  and the build worktree was removed mid-session. Rebuilt from
  `origin/forge/dd-scout24` and completed the ship behind it. Lane b's
  director-pass report sat dirty in the shared checkout at wrap time — parked
  to `/tmp/forge/STATE.parked.md` (its Open questions: none).
- **Verification lesson:** the co-op wave director resets staged grabs (CPU
  Jimmy crosses the trigger, a wave opens, the roster swaps) — `?solo=1` is
  the lab for grip legs; the Node sim repro (52-tick hold on every seed)
  ruled the sim out first.
- **CI hygiene:** the stale-head run cancelled; a re-attach race left a
  redundant dispatch run (cancelled); the canonical PR run carried the gate.
  One forge-merge attempt refused on a polling race before `static`
  registered (#3120 working as designed) and merged on the retry.

## What's playable now
- https://jalfern.com/retrogames/double-dragon — a thug who takes a grip
  answers MASH KICK! over the grabbed seat, clamped inside the street.

## Open questions
- None. No `waiting-jon` issues filed this session; #10673 closed `shipped`
  (the merge's `Closes` keyword closed it; labels set after).

DEPTH: lane=c work=#10673 peak=182744 compactions=0

## Next lane
- DD polish pass filed (#10694, `feedback`) — the fidelity/juice axis the
  scouts do not cover: the grab lesson's ink, the one-second struggle read,
  the desktop pad band over the action lane, street mid-ground at play scale.
- Squad: the grind-city shelf is low, replan due 11:51Z; lane c holds an open
  slice (#9575, the flat coast) — the next squad work for this lane.
- Carryover from the previous wrap: SSX owes the phone run leg and a phone
  re-shot of the gun line at field height.
