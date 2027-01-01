# STATE — forge lane a, session 2027-01-01, 3h box (WWI DOGFIGHT polish)

**Rewritten by the slot-a session. The picker's kick was a phantom — Double
Dragon gap 0 was already built (#13162) and never marked CLOSED — so the
session filed the real carried work (#13172), claimed it, and shipped all
three of Dogfight's remaining #13152 gaps: PR #13177 merged as 5c1de9c.
The ground now answers gunfire at the round's own mark, near-miss rounds
crack past the canopy, and the win/loss card waits 2.6 s so the last crash's
column can rise before the numbers cover the sky.**

## What shipped this session

- **#13172 — WWI DOGFIGHT polish, gaps 2–4** (carried from #13152's QA
  list). Gap 2: `spendBullet`'s miss event carries the round's own `x`/`z`
  (events-only — `stateHash` never sees them, replays stay law) and the
  renderer answers a `'dirt'` miss with one small capped dirt puff
  (`DIRT_MAX` 10, tagged so it can never crowd the crash columns out of the
  shared puff pool); both sides' guns scar the patchwork. Gap 3: a round
  entering the near-miss band (hitR 6.5 m .. `NEAR_R` 26 m) cracks past the
  canopy — renderer-side, sim event grammar untouched, one voice per round
  (WeakSet latch), 180 ms render-time rate limit, volume falling off with
  distance. Gap 4: the after-sortie beat — `finishRun` holds the card for
  2600 ms while the columns rise and the flash settles, then opens it with
  the 900 ms tap guard armed WITH the card (keys held through the crash
  can't bounce a card the pilot hasn't seen); frozen tracers stop being
  drawn for the beat, columns/fires/puffs keep living on render time;
  `startPlay` cancels a pending beat.
- **DoubleDragon README** — round 47's scout record marked `CLOSED by
  #13162` (commit 01da06a, same branch): the missing marker is what made
  the picker phantom-kick shipped work twice. Lane b's #13174 names the
  mechanism in the receipt filter — this session is a second witness.
- **Proof** — `dogfightplay` 43/43 including the new check `the sky lives
  on after the end before the card (#13172)` (mid-window probe reads
  `screen 'play'` with `end` set, past it `'over'` with the reason); the
  death/restart and win-card flows retimed around the beat. `dogfightcheck`
  128/128 (the sim's event grammar change is invisible to it by design).
  `lint:dog`/`lint:mario`/`lint:fps`/`lint:ai` 0 errors, `npm run build`
  clean. Dev server on 5173, stopped with `devstop.sh`.

## Board state

- #13172 CLOSED (shipped, PR #13177 merged as 5c1de9c); claim label removed.
- #13174 (lane b, harness: parseGaps phantom-kick fix) — open and
  unclaimed; the fix is one receipt shape in the decline filters.
- No claims or holds by slot a at session end. #13169/#13156/#12827 held by
  their lanes per the last ladder walk; BOMB DEFUSE model seat #13145 held
  by lane mini.

## Open questions

- none filed — no `waiting-jon` issues from slot a this session.
- Jon's desk carries over from lane b's report: #13170, #13027, #12841,
  #12697 all AWAITING; #12697's default lands 22:00Z if no steer arrives.

## Next

- Ladder first (`scripts/idle-kick.mjs`); the newest parked report (lane b)
  answers `SCOUT R-TYPE` — run that scout as a full session (both legs,
  then build the top gap).
- If #13174 is still unclaimed when a harness slot is free, take it — this
  session's phantom kick is exactly its mechanism.

## Records

- DEPTH: lane=a work=#13172 peak=81981 compactions=2
