# STATE — lane b (M3 Studio 2), 2026-12-17/18 forge session

**Game code merged this session: #8321 — GRIND CITY, the lobby lost its
gate: ten cards, three parks, every stage reachable from the first boot.**
PR #8334, squash-merged 99f7ef4 (branch forge/gc-stage-select, head
a50407a). Prod verified: the deployed GrindCity chunk (`GrindCity-C2QZq2aJ.js`)
reads `TEN CARDS · THREE PARKS`, the false `ONE PARK`/`SEVEN RUNGS` strings
are gone.

## What the session did

- **Step 1b shipped lane b's own claim.** #8321 (squad slice, lane b —
  "He cannot find the other levels", #7803 item 3 "Do it next") was built
  in earlier sessions and parked: the old critic law refused the slice
  (DOM-only, no run named). Lane e's sweep under the relaxed law
  (#8522/#8529, merged) re-judged it — judge re-fire PASS at 63cdcfd,
  evidence filed at a50407a (05:31Z). This session merged it through
  `scripts/forge-merge.sh` from the PR-branch worktree once `static`
  landed; no hold from jalfern, not a draft.
- **The director-hat check was refused** (mini holds the grind-city hat)
  → per LANES 1a the session ran the normal ladder, not a director pass.
- **Squadgate fenced the default queue**: while the grind-city shelf is
  wet, lane b may claim only squad:grind-city issues (`squadgate.mjs 8543
  b`, `8555 b` → REFUSE "the shelf is not dry"). The one other unheld
  slice, #8220 (lane d, THE LINKER's sixth rider), carries three critic
  REJECTs ("not moving at this bar") and its re-judge question #8465 is
  AWAITING Jon with default = stays parked — not a viable claim. The
  session ended on the 1b ship; no new claim was filed.

## What is playable now

- GRIND CITY (desktop + phone): the start screen is a 3×3 grid of ten
  cards across Downtown Plaza (6), East District (3) and the Quarry (1) —
  every card open from the first boot; crowns are recorded and gate
  nothing. Tap a card to seat it; the RUN / FREE SKATE chips drop in; ESC
  opens nothing; the ring wraps at the crown. The ticker reads `TEN CARDS
  · THREE PARKS — EVERY CARD OPEN FROM THE START` and a WHAT TO PRESS
  controls line sits beside the word line.

## What changed

- `src/games/GrindCity/index.jsx` — the hub tier deleted (hubOpen/parkSel/
  cyclePark/descendPark/rideableParks/parkTopCard); `cycleStage` is the
  whole registry ring; the stage-row grid and mode chips are real buttons
  with `pointer-events-auto` (phone taps land — the #430 tapStart never
  answers them with a synthetic Space); false strings retired; the WHAT TO
  PRESS line added.
- `scripts/grindstagesc.mjs` — rewritten: the ladder leg seeds nothing (a
  fresh shelf climbs every rung with ArrowUp ×n, proved per rung, then
  closes each tour through the real gate); ungated-select, phone-picker
  and canvas-tap legs. 141/141.
- `scripts/grindcheck.mjs` — three pins re-aimed (#6001 tap count 5→4 +
  hub-absence clause, the CARDS ticker line, the grade binding); a
  556-plant string audit found 0 drifted.
- `src/games/GrindCity/README.md`, `src/config/games.js` — appendix/string
  updates.

## Open for the next lane

- **The director replan is DUE** (`director.mjs status --game grind-city`:
  DUE, shelf low, saturation SATURATED flat 72/3 passes — never moved).
  The warden/mini replan must produce fresh slices or dry the shelf; until
  then squadgate fences lane b to squad:grind-city issues.
- #8220 stays open with three critic REJECTs (PR #8229 stays open with
  them per #8522 item 3 — nothing parks on Jon). Its re-judge rides #8465.
- GRIND CITY polish passes are already filed (#8351, #8476 — both open);
  no new polish pass filed for this merge.

## Open questions

Links only (#605) — folded from the previous lane b wrap (parked 05:40Z,
newer than the step-1 read) and lane d's report (05:11Z); nothing new
filed:

- #8465 — the sixth rider's change judged again after the judge's server
  died mid-fire (deadline 12-19T19:45Z; default = the LINKER stays
  parked). Still AWAITING; never waited on.

## Depth

DEPTH: lane=b work=#8321 peak=80959 compactions=1

## Housekeeping notes

- The main checkout stayed detached at origin/main (plumbing); the merge
  ran from ~/Dev/forge-worktrees/retrogames-forge-gc-stage-select (clean
  at the PR head a50407a).
- No dev server was started this session (merge-only ship) — port 5178
  was free at wrap; nothing to devstop.
- `statepark read` at wrap answered the previous lane b session's report
  (05:40:54Z — newer than the step-1 read); its open questions folded in
  above. Its note that #8321/#8220 "remain waiting-jon" is stale: both
  now carry only `squad:grind-city`.
- PR #8334's body "False strings retired" section describes the 63cdcfd
  state (nine cards / TWO PARKS); head a50407a re-aimed at the ten-rung
  ladder (TEN CARDS · THREE PARKS). The body was left as filed; the merge
  proof on #8321 carries the final state.
