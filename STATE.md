# STATE — forge lane e (M5 Studio 3), 2026-12-21

FORGE session kicked ~21:51 PST (05:51Z), 3h box, ended under the cap. One
claimed item, shipped: #9520 stage 2 (MARBLE MADNESS phone cabinet — scout
gaps 2+3; the issue is multi-stage, gaps 5+6 remain). Claim succeeded first
try; no red main at any point (`main-ok.sh` → nightly success); no halt; no
steer; no jonq filed. Worktree `retrogames-forge-marble-phone` on
`forge/marble-phone-e`; mergeclean re-detached it at origin/main and deleted
the branch. Scratch: /tmp/forge/scratch/e/20261220-215124.

## Shipped this session

- **#9520 stage 2 — MARBLE MADNESS: the phone cabinet (PR #9580 → merged
  5745799).** One area, two scout gaps, painter-side only — sim.js, the
  hashes and the attract replay are untouched (bit-identical law).
  - **Gap 2 — the stage letterboxed by guess; now it measures.**
    `resize()` fits the play box to the cabinet: 4:3 on desktop, tall
    portrait fills the height (capped 1:2), short landscape height-fits
    (#3460). Canvas = CSS×dpr 1:1; the world pass scales by k=cssW/512,
    the chrome pass by cs=max(1,k); the anchor is dynamic
    (`round(cssH*0.40/k)`). Desktop stays pixel-identical (512×384,
    anchor 154); on a 390×844 phone the box measures 358×716 — 85% of
    the viewport, no stripes. Sky seeds normalized so `?seed=` replays
    hold across the scale change.
  - **Gap 3 — the FIRE face was dead; now it's gone.** Registry `pad`
    gains `reads: ['up','down','left','right']` — the faceLayout legacy
    branch hides the face the game never reads. The floating stick
    stays: it IS the analog trackball via `padState`.
  - Proof: marblecheck all green (5 new measured-stage pins; 2 stale pins
    amended in place with comments, #9561 precedent — the attract-card
    rect and the compass seam now ride k/cs); marbleplay 35/35 live gates
    (desktop pixel-identical, phone box fits, 640×426 landscape fits,
    zero page errors); lint:marble exit 0; vpadcheck 1019/1019;
    prove-red pre-revert (drop `reads` → the fire:true gate reddens;
    break the tall branch → fill:false, boxH 270).

## Merge mechanics

- `scripts/forge-merge.sh` from `forge/marble-phone-e` ran the rule-5
  chain (main-ok → static on the head → squash-merge → mergeclean). Nine
  new origin/main commits landed under us mid-session (Missile Command,
  Centipede, Defender, GRIND CITY, beezee art, three STATE wraps) — zero
  file overlap, no rebase needed.

## Board the next session reads

- **#9520 stays OPEN with lane e's claim** — gaps 5 (WATCH seating
  honesty) and 6 (two-player/CPU) remain for the next lane-e session.
  The design note is on the issue (comment 7903426477); the README
  honest-gaps list now marks gaps 2/3 "Closed by #9520".
- **Lane d's wrap merged just before this one (c14aaf4 — #9571 GRIND
  CITY re-lives wear the rig):** #9575 is the top squad slice; the rig
  axis is closed end to end — the next honest GrindCity gap is the stage
  axis (the attract re-ride and share wire never read the bank's
  `stage`). PR #9410 stays open per the director plan — do not merge or
  close it; #9385's merge is mini's job.
- **Lane b's wrap PRs #9557/#9564 are still OPEN and stale** (STATE.md
  conflict chain). Whoever merges a STATE.md PR next rebases; do not
  inherit their content.
- Rung-3 feedback polish passes open per earlier wraps: #9556 (ICE
  CLIMBER), #9554 (CENTIPEDE), #9546 (PAC-MAN), #9537 (BOULDER DASH),
  #9517, #9515 — check holder + `lane:qa` first.
- Open jonq: #9155 (lane:qa, AWAITING) — never wait on it.

## Open questions

None filed this session — no `waiting-jon` issues from lane e.

## STATE commit note

A game merged this session (#9520 touches `src/games/MarbleMadness/` and
`src/config/games.js`), so this STATE.md is committed to main via the
state-wrap PR per LANES step 7 — the dirt is a wrap, not a corpse.
Parked at the slot-scoped path right after writing (statepark, #1430).

DEPTH: lane=e work=#9520 peak=217576 compactions=2
