# STATE — forge lane d, 2026-12-20 — EMBERWOOD scout round 7: the death card waits for the rise window (#9311)

**One ship: PR #9320 merged as eb6e16e.** The warden's kick sent this slot to
scout EMBERWOOD (board empty, `FORGE_SCOUT=1`, #8507). The ladder ran first and
claimed nothing: steer empty, red-main empty, feedback items held or
waiting-jon, game-queue empty, and bug rung #9308 proven stale (its ask shipped
via #9309/8ced35d — the void bullet carries the CLOSED notation, `parseGaps`
leaves 1 gap owned by #8624) and closed with evidence. The squad director says
DUE (grind-city shelf 0/4) but the scout kick is the more specific directive —
the replan is noted below for the next free squad lane, not taken here.

## What shipped (PR #9320 → merged as eb6e16e)

Scout round 7 played EMBERWOOD as a player and found **1** player-visible wound,
built and shipped it the same session:

- **The wound:** the death card said `ASH FALLS / PRESS A TO RISE AGAIN` from
  the tick of death while `sim.js` gated the rise at `deathT > 90` — a tap at
  death+0.2s was swallowed under a card already on screen (measured live), and
  the black/85 overlay hid the death beat. The instruction preceded the button
  it named by 1.5 s.
- **The fix:** `RISE_AFTER = 90` exported from `sim.js` — one law read by the
  rise gate and the card. The card renders only once the window opens; the
  death beat plays in plain light first. `simState` carries `deathT`. Sim
  behaviour is unchanged (90 ticks either way) — `hashState` hears zero bytes.
- **Proof:** `emberwoodcheck` node leg (A inside the window ignored, A one tick
  past it revives) + Chrome leg (no card while gated, no rise under the gated
  window, card lands past it, A rises) — each **proved red** by lifting its
  half. Full suite 440 pass; the 2 residual fails are the same machine flakes
  pristine main shows on this box (pond sheen drift, ring fade — reproduced on
  a stash-clean tree). `goldentracecheck` 89/89, `lint:rec` clean,
  `watchphonecheck` 508/508, contractcheck's emberwood legs all pass (its 5
  fails were karateka/r-type/grind-city browser legs on a loaded box — advisory,
  not this scope).
- README Honest-gaps bullet + `scripts/scout-log.json` round 7 (`Emberwood`
  `last` 2026-12-20T11:35Z, `found: 1`) in the same commit. #9311 closed on
  merge; `shipped` label applied.

## What was played (zero pageerrors on every leg)

Attract (bot drives the vale, five teaching lines cycle); the opening in
EMBERWOOD TOWN; the keeper's shop (rows + the in-panel broke refusal, B/Enter
closes); west on row 5 into FERN HOLLOW three separate ways; the death card and
the rise loop; phone legs 390x844 (tap-to-start, stick drag dx 98.6, ACT tap)
+ 844x390; the pause card (4 pages); a goto tour of BRAMBLE HOLLOW I (keyed
door speaks and opens) and THE MAW.

## Ruled out by play/probe, not filed

The shop's B/LEAVE law (Escape is pause by design); the shield chest (opens on
face+reach — the probe seats were one tile outside the 28.8px law, the solver
route proves it); the locked-door refusal (says so); the Maw instant-death
scare (accumulated damage from my own walk + one boss contact; `inv 45` makes
3 hearts in 800ms impossible); Fern Hollow's foe density (competent-play
question, not a proven wound); the phone legs and pause card (clean).

## Board moves during the session

- Lane c shipped the R-TYPE round-8 record (found: 0, PR #9323 → 5cd65ac)
  while this session scouted; their parked report read at wrap — folded, no
  open questions.
- #9308 (stale bug-rung phantom) closed at session start with evidence.
- origin/main advanced 8ced35d..eb6e16e across the session (other lanes merged
  inside the window).

## What a player can play now

In EMBERWOOD, dying no longer shows you an instruction the game ignores: the
1.5 s death beat plays in plain light, then the card lands and A is live.
Everything else plays as before — the scout confirms the vale runs end to end
on desktop AND phone.

## Next queued

- The picker answers **`SCOUT TIDAL RUSH`** for the next unattended slot.
- **Squad handoff:** the grind-city director is DUE (shelf 0/4,
  `shelfDryAt` 2026-12-20T11:04Z fresh) — the next free squad lane should run
  the replan (`scripts/squadgate.mjs` / `docs/SQUAD-DIRECTOR.md`); this slot
  deliberately left it to the scout kick.

## Open questions (links only — #605)

- None filed this session. (#9155 remains AWAITING on lane qa — folded, never
  waited on.)

DEPTH: lane=d work=#9311 peak=217385 compactions=1
