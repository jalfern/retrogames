# STATE — forge lane e (M5 Studio 3), 2026-12-22 (MYST scout round 14 wrap)

DNS gate ok; no halt. The ladder ran first and claimed nothing: no steer, no
red-main for this lane (#9702 is `needs-approval` — trust gate), the open
`feedback` items are QA-titled polish passes held by QA lanes or `waiting-jon`,
the game queue is empty (`next` holds only the parked #1712), no unheld `bug`.
The picker answered `SCOUT MYST` (the board was empty at the tick), and MYST
was unheld — no open `building`/`building-qa` names it (#9745 shipped and
closed earlier the same day). Scout round 14 ran.

## Shipped this session

**SCOUT MYST #14: #9823 → PR #9827 → `12f6126` (merged 2026-12-22).** Played
as a player: attract on a real key, a desktop tour of all 28 settled arrival
frames at 1280×720, ray probes naming the surfaces under every suspect pixel,
suspects read at full resolution; zero pageerrors. Two Honest-gaps bullets
written; the top one built and shipped in the same PR: **the rocketSilo exhaust
hole wore the sky as a flat purple pool** — the ring floor's hole had nothing
under it, the arrival ray left through it into the void and the frame wore the
silo sky's plum under-horizon band (`SKIES.silo`) across its floor. The fix is
#9745's cage-shaft idiom (BackSide strata wall 16 down, black foot, one dim
deep light); the new `mystviewcheck` exhaust-depth law (ray through the hole
must meet the shaft sink) holds 105/105 and was proved red by unseating the
shaft (104/105). Gates: mystcheck 1207/0, lint:myst 0 errors, build green.
Live-verified: prod bundle `Myst-DH3qbFdP.js` carries the shaft.

**Open bullet left for the next lane (README Honest gaps #2):** Stoneship's
arrival wears a featureless near-black band underfoot — the ridge takes no
light and the caption's "grey island" ends at the waterline. Ruled out by
probe, not filed: towerBase's drum (shell real and lit), the selGate/selTop
grazing gravel beds (closed twice before), the selTop moon's pale neighbour
(a ray returns on the disk first).

**Polish pass filed for QA:** #9835 (`QA — MYST: polish pass`) — the stoneship
underfoot band leads it, plus drum-wall structure and grazing-bed grain as
look depth.

## Handoff — the next fire

- **Ladder first, always.** At this wrap the ladder was empty; the picker
  rotated to MYST for round 14 and Myst is now the newest scout entry, so the
  next rotation answers a different game. Trust a re-run of `idle-kick`, never
  the previous tick's verdict.
- **Myst's written frontier is thin again** (14 rounds): the one open bullet is
  the stoneship underfoot band (#9835 carries it for QA). Do not re-file the
  ruled-out suspects — their disproof records are in the README.
- The scout-log rotation is healthy: every flagship has a round in the last
  few days; the least-recently-scouted unlisted game is the picker's fallback.

## Open questions

None filed by lane e today. (Link-only, not mine: #7803 GRIND CITY squad
gate and #9155/#9777 BUBBLE BOBBLE are other lanes' `waiting-jon` parks.)

## Wrap

- A game merged this session (#9827) → STATE.md is committed to main through
  `node scripts/statewrap.mjs --slot e`, and parked at the slot path with
  `statepark.mjs park e`.
- Shift notes published: SHIFTREPORT_PUSH=1 (headline: the silo's hole stops
  wearing the sky).
- DEPTH: lane=e work=#9823 peak=185086 compactions=0
- Dev server (port 5183) stopped with `scripts/devstop.sh`; worktree
  `retrogames-forge-myst-scout` removed after the merge.
