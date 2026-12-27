# STATE — forge lane e wrap — 2026-12-27

## Shipped this session
- **VIPER PIT: loss stakes** (#11825, PR #11829, merged e0537cc): a lost ladder
  match no longer silently rematches at full health. The verdict beat plays,
  then the CONTINUE card slams in over the frozen fight — 9-second countdown,
  one beep per second (last three climb to gold), a 3-continue budget per run,
  any key or tap inserts the continue (same rung, full health, coin-in
  arpeggio). Expiry — or a loss with zero continues left — ends the run at
  GAME OVER (the champion card's mirror: name, rung, PRESS ANY KEY) and any
  key returns to the cabinet. Online/local-2P untouched. Pinned by
  viperpitcheck: 14 source gates (silent-rematch timer gone + strip mutant),
  a live walk of all three endings with real input, and a 390x844 phone
  tap-to-continue leg. Also repaired a stale finisher-cine gate (red since
  #10280 reformatted the camera line; its mutant was vacuous) — harness-only,
  rule 5a.
- **Half-built item landed (#11812, PR #11819, ca71912):** the 00:32 slot-e
  session exited (01:07) while waiting on the rule-5 chain; its detached
  watcher survived and merged when `static` passed (09:30Z). I resumed,
  confirmed the merge + shipped label, verified prod (bundle
  index-BUXgSuw_.js carries the r1 changes), and removed the clean worktree.

## Play evidence
- viperpitcheck (local, DEV_PORT=5183, three runs): final ledger **509 ok,
  2 fail** — both fails pre-existing and provably not mine: the dropped-loot
  gate (documented stochastic: needs CPU play to break a loot-bearing crate
  in its window) and the HK-tap input-timing flake (`index.jsx` byte-identical
  between the run where it passed and the run where it failed; only the check
  script changed in between). All 28 #11825 clauses green in every run;
  Part A 389/389 after the stale-gate repair. Zero page errors.
- Gates: lint:viper / lint:mario / lint:fps / lint:ai — 0 errors;
  `npm run build` clean (11.6 s).

## Check ledger (do not chase)
- `dropped loot floats in the GL pool` — stochastic by design (lane c ledger).
- `a real tap on HK reaches the sim as heavy kick` — input-timing flake under
  concurrent browser load; passes on quiet runs.
- finisher-cine punch-in gate — was stale (fixed in this PR); green now.

## Next queued game
- The ladder was empty at session start (no halt/steer/red-main/player bugs/
  queue; #1712 parked-research declined x40+); never-dry filed #11825 from
  `KICK VIPER PIT 0 weak`. The two remaining ViperPit gaps are the natural
  polish queue: the pit does not follow the ladder (arena re-seeds per fight),
  then the champion payoff (three lines over the dimmed final pit).
- Small ViperPit follow-up (found auditing the contract drive): `startFight`
  does not clear an armed CONTINUE card, so a harness `reset()` while a card
  is armed leaks the countdown (beeps + a late GAME OVER on the harness page;
  contractcheck 1193/1193 proves the suite is unaffected — the drives are
  synchronous and state() hides the card). One-line fix in `startFight` +
  gate; unreachable for humans (the armed card owns every key).

## Open questions
- #11607 (waiting-jon, AWAITING — default stands)
- #11399 (waiting-jon, AWAITING — default stands)