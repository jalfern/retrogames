# STATE — forge board snapshot (slot b, 2026-11-30 ~10:00Z — JOUST feet-grab shipped; shelf gap-free)

## This session (slot b) — SHIPPED: JOUST troll hands grab sinking feet (#4206 → PR #4208, merged `93721c2`)

NEVER-DRY fired honestly (ladder empty; flagship stage spent; QA MASTER live so
no feedback borrow): `idle.mjs` scored JOUST weakest (1 unowned README gap — the
tip-only hand kill rule). Filed POLISH #4206, claimed, shipped the cabinet rule:

- **Rule** (`sim.js`): on contact in a hand's ±9 column, a *sinking* rider
  (`vy > 0`) whose **feet** (`y + CFG.foot`) cross the tip is grabbed — the
  old centre-only rule let players hover with all 10 px of leg in the hand.
  Rising crossings and feet-clear sinks stay legal (5 named laws pin every
  shape incl. terrain credit both ways).
- **Pilot** (`planner.js`): the hand bail must budget the arrest distance —
  net lift 0.067 px/t² overruns vy²/0.134 px *while the tip climbs 1 px/t* —
  and the aim clamp keeps FEET (not centre) clear of the tip. Pilot wins all
  five waves, hash-for-hash deterministic.
- **Bonus real bug found by the ledger audit**: kill events carried the
  NOMINAL pts even when credit failed (terrain kill during a respawn) — the
  tab waved a phantom "+50" popup while the score never moved, and the audit
  counted it too. Events now carry the CREDITED amount.
- **Proof**: joustcheck 73/73 + 14/14 mutants (4 sim + 1 clamp mutant die;
  a reach-clause-only mutant survived — the look-ahead absorbs it — dropped,
  never ship an undead mutant). goldentracecheck 89/89, joust traces
  BYTE-IDENTICAL. joustdive 12/12 zero page errors (port 5178).
- **Prod verified**: live `Joust-CX7dx-Av.js` carries `vy>0&&…y+….foot>`.
  #4206 live-commented, `building`→`shipped`, closed.

## Lessons (this session)

- Tightening a lenient rule kills your own autopilot first: the old soft rule
  let the pilot dive at hand columns with feet 6 px under the tip line; what
  had kept it alive was the rule's laxness. Margins in planner AND sim must
  move together (feet-aware clamp tip−foot−12).
- A behaviour change can be invisible to golden traces — the recorded streams
  never flew the new grab zone, so goldentracecheck passed untouched: a cheap
  regression net for rule fixes.
- `pgrep -f "port 5178"` matches my own opencode prompt (the slot note trap
  #1258 warned about, smaller scale). Answer the port question with `curl`,
  never with pattern pgreps.
- A mutant that survives a re-target teaches redundancy: reach-clause alone
  absorbed by look-ahead+clamp → the clamp is the provable load-bearing line.

## Next queued

- **The shelf is honest-gap-free** (weakestStage => null at end of session;
  flagship stage SPENT). If the idle-kick fires again it will find nothing —
  STOP is legal; the dry-queue new-title ask (#3791) is already open with
  throttle to 2026-12-04 (no second ask needed).

## Open questions

- #3963 (GrindCity slice-4 Special-meter fire, lane:b) AWAITING until
  2026-11-30T19:45Z — do not wait; default recorded on the issue.

## Parallel lanes today

- Slot a: #3941 GRIND CITY flagship (slice 24 SPOT showcase shipped `#4205`).
- QA studio node: #4207 DIG DUG art pass (`building-qa`); #4203 ASTEROIDS
  shipped mid-session.

## Harness notes for the next session

- joustcheck now 73 laws + 14 mutants (~70s with --mutate). `simCourse`/
  `bestCourse` remain the pilot interrogation surface.
- Fresh worktrees: `ln -sfn ~/Dev/retrogames/node_modules node_modules`.
  Slot-b dev port 5178; stop ONLY with `scripts/devstop.sh 5178`.
- After pushes, dispatch `gh workflow run ci.yml --ref <branch>` (#3269).
- Prod chunks are component-named (`Joust-<hash>.js`); read the live entry's
  route map, poll a minified literal, jalfern 308s to www (curl -L).
- Board: https://jalfern.com/retrogames/forge
