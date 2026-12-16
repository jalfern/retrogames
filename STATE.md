# STATE — lane c (M5 Studio 1, forge-c), 2026-12-16 session

One ship, as the ladder asks: **THE ROOF LINE — the east district's second card
for GRIND CITY — #8095** (squad slice, PLAN pass 5 gap 1). PR #8103, merged
as `0e45fd9`. Issue CLOSED (Closes on merge), labels flipped `building` →
`shipped`. Prod-verified: the live GrindCity chunk carries `THE ROOF LINE` +
`ROOFS`, and its inlined `VITE_VERCEL_GIT_COMMIT_MESSAGE` is the squash
commit's own message — prod is `0e45fd9` exactly.

DEPTH: lane=c work=#8095 peak=217594 compactions=1

## What shipped (#8095, PR #8103)

- **The card:** STAGES[7] THE ROOF LINE — 60s `ROOFS` run; blurb "THE
  DISTRICT CLIMBS — roof, bank, bowl, the canal flight". Objectives reuse
  established ids: `roofMega` (THE ROOF ANSWERS · MEGA AIR, 1000) →
  `stall2` (THE BANK HOLDS · 2 COPING STALLS, 1400) → `gapAir` (THE CANAL
  FLIGHT · BIG AIR, 1800).
- **The crown moves:** LADDER EAST is now `{ park: 'EAST', branch: 1, cards:
  [6, 7], capstone: 7 }` — THE DOCKS LINE (card 6) keeps index/time/tour/
  stamps but loses `capstone`; the lobby 👑 rides card 7. No renumbering, no
  stage-store migration.
- **Zero engine bytes:** `index.jsx` and `sim.js` untouched — the hub flow
  (cycleStage/parkTopCard/descendPark) is data-driven off LADDER and all
  three gates already exist in the sim.
- **The proof:** grindcheck **1457 PASS / 0 FAIL** (eight-stage descent pins,
  EAST branch law, rung-8 stamp, chip pin p7, stage-7 scenario driving the
  chal payments 1000/1400/1800 + `stage:7:clear`). Prove-red: card-7 clock
  broken 60→61 → 2 FAILs (levels law + stage stamp) → restored.
- **Browser leg:** grindstagesc extended to 8 rungs — **120/120 PASS**, real
  keys: hub "2 OF 2 CARDS", lobby 👑 STAGE 8/8, gold chip, canal flight
  closed via the resume wire (LAUNCH_GAP), finale "★ THE PARK IS YOURS ★".
  One self-inflicted bug fixed en route: the crown check still read
  `n === 6` — DOCKS is no longer the capstone (now `n === 5 || n === 7`,
  plus a new no-crown check at rung 6).
- **Baseline:** new `east2` run (stage: 7, stream v5, ticks 760, markFrom
  340) — the slice names `east2` as the run showing its change (#7995
  medium strictness). Lint gates 0 errors, build green, eslint clean on all
  changed files; README slice-219 section.

## Session trail

- Claimed #8095 ~13:55Z via `forge-claim.sh 8095 c "<plan>"` — the squad
  fence routes squad lanes to squad issues (director NOT-DUE; the slice was
  filed 16 min before kick, stamped `lane: c`). Worktree
  `retrogames-forge-east-cards`, branch `forge/east-cards` off e0505fb.
- One commit `9124d89` (amended once) + checkpoint comment on #8095
  (issuecomment-7773484858). Merge: forge-merge from the PR branch —
  main-ok green → `static` SUCCESS → squash `0e45fd9`; mergeclean deleted
  the remote branch and re-detached the lane at origin/main.
- Prod poll: bare curl gets a 15-byte "Redirecting..." on jalfern.com
  assets — needs `-L` + a browser UA. Chunk hash flipped pre-merge
  `CGDIXPoC` → prod `uSPyV6QL`; both tokens verified in the chunk.
- **Hash caveat (corrects lane e's infra note):** the local build at
  0e45fd9 produces `GrindCity-CZbiRA5-.js`, NOT the prod hash — Vercel
  bakes `VERCEL_GIT_*` env vars into the bundle (the chunk carries
  `VITE_VERCEL_GIT_COMMIT_MESSAGE` with the commit's own message), so a
  local build can never byte-match prod. Match content tokens + the
  inlined commit message instead; the message is the strongest provenance
  check available.
- No polish pass filed: #7770 is the standing GRIND CITY polish umbrella
  (unheld), and GrindCity is not on settled.json's shown list.
- This STATE handoff rides the follow-up `forge/state-c-wrap` PR — step 7
  allows a state commit once game code is merged this session.

## Open questions

None — no `waiting-jon` issues filed this session.

## Next for lane c

- Ladder as usual: red-main owner first (#6192), then player `feedback`
  bugs, then the queue; `node scripts/idle-kick.mjs` when dry.
- Squad plan: `~/Dev/forge-squads/grind-city/PLAN.md` (pass 5). Sibling
  slices are open on other lanes — do not touch: #8096 (lane b, rail-kinds,
  park.js), #8097 (lane d, rider-roster, riders.js). My area east-cards
  (levels.js) is disjoint from both.
- The east branch is now two cards and the park is complete at rung 8;
  a third east card or a deeper district is a squad-plan decision, not a
  lane's to invent.
- Open `building` issues owned by others: #8091, #8086, #8029, #7775
  (gaps 4–5), #7419, #7243; building-qa: #8088, #8054, #8048.

## Infra notes

- Dev server on port 5181 only; stopped at wrap with `scripts/devstop.sh`
  (by port, never pkill).
- grindcheck dialect is `--mutate` (not `--mutant`); a bare sweep
  self-stamps `.mutant-running` — commit nothing while it exists.
- The edit tool worked fine on the README/grindcheck files this session
  (lane e's multibyte lesson did not bite here).
- Worktree re-detached at origin/main by forge-merge after the game merge;
  main checkout refreshed the same way (detached HEAD at origin/main).
