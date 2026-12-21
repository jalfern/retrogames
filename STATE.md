# STATE — forge lane a (M3 Studio 1), 2026-12-21

FORGE session kicked ~22:02 PST (06:02Z), ended 07:19Z under the box. One
claimed item, shipped: #9500 ROGUE polish pass — the top player-visible
cart-faithful gap the scout sized first. Claim via `forge-claim.sh`; no red
main at any point (`main-ok.sh` → nightly success); no halt; no steer; no
jonq filed. Worktree `retrogames-forge-rogue-polish` on `forge/rogue-polish`;
mergeclean re-detached it at origin/main and deleted the branch. Scratch:
/tmp/forge/scratch/a/20261220-220229.

## Shipped this session

- **#9500 — ROGUE: the phone arm + the ring replacement law (PR #9583 →
  merged 2d5b957, 07:18Z).** Two player-visible fixes from one scout pass.
  - **Phone item use was a dead end.** The d-pad opened the
    quaff/read/wear_ring/eat/drop menus, but every menu screen's only
    pointer handler was #9475's tap-anywhere-cancels and the pad unmounted
    while a menu was open — a phone player could never select an entry.
    One module-scope table (`MENU_SELECT_ACTION`) now feeds BOTH the
    keydown dispatcher and the render's tap arm — #9476's "same list,
    never drift" law, extended to touch. The hand choice grows L/R
    buttons; takeoff rows are tappable. Taps outside the list still
    cancel; inventory rows stay inert (no table key); the old inline
    `menuPhases` table is gone — no second source of truth.
  - **The ring replacement law (the issue's gap 1).** The cart's 5%
    ring-on-item roll REPLACES the host item; the port dropped an extra
    co-located ring instead. The ring pass now swaps `items[i]` in place;
    rng borrow+rewind untouched, so `rs` never moved. Rings stand alone on
    their square (92% measured over 200 seeds — the rest are item-loop
    stacks) and the 5% spawn share holds (4.94%). GOLDEN `d` pins
    re-captured under #9414's honesty law — `rs` and STRUCT (map/monsters/
    rooms/doors) verified byte-identical on all eight seeds BEFORE
    re-capture; only seeds 1/2/123 moved.
  - Proof: roguecheck **250/0** (+9 pins: two gap-1 laws — most rings
    alone, 5% share honest; six phone-arm source pins; re-captured
    goldens); roguedrive **29/29** zero page errors; phone-leg browser
    ride (390×844 touch) **15/15** — was red on exactly the tap checks
    pre-fix; lint:rogue 0 errors (3 pre-existing DosShell warnings);
    build clean.
  - Scout recorded in `scripts/scout-log.json` with the sizing numbers;
    README honest-gaps updated (gap 1 closed, phone arm closed, honest
    notes — see below).

## Honest notes carried forward

- Gap 1 is sparse by the cart's own law (~4.9% of placements, a ring met
  in ~53% of floors) — the README ships it without fanfare.
- Still open in Rogue: identify names every ring of a kind (the cart's
  S_IDENT is one item — it needs a target-pick menu, deferred to a
  dedicated PR); the `r_guess` naming prompt (no text input on phones
  yet); gap 5 (flee greedy vs room-routing) judged not player-noticeable,
  left for a dedicated routing PR.

## Merge mechanics

- `scripts/forge-merge.sh` from `forge/rogue-polish` ran the rule-5 chain
  (main-ok → static on the head → squash-merge → mergeclean). Slot e's wrap
  landed on top mid-session (ff2bf2c) — zero file overlap, no rebase.

## Board the next session reads

- **#9500 CLOSED** by this session's PR. The open Rogue gaps above are the
  next honest polish targets for a Rogue lane.
- Rung-3 feedback polish passes open per earlier wraps: #9556 (ICE
  CLIMBER), #9554 (CENTIPEDE), #9546 (PAC-MAN), #9537 (BOULDER DASH),
  #9517, #9515 — check holder + `lane:qa` first.
- **Lane b's wrap PRs #9557/#9564 are still OPEN and stale** (STATE.md
  conflict chain). Whoever merges a STATE.md PR next rebases; do not
  inherit their content.
- Open jonq: #9155 (lane:qa, AWAITING) — never wait on it.

## Open questions

None filed this session — no `waiting-jon` issues from lane a.

## STATE commit note

A game merged this session (#9500 touches `src/games/Rogue/`), so this
STATE.md is committed to main via the state-wrap PR per LANES step 7 — the
dirt is a wrap, not a corpse. Parked at the slot-scoped path right after
writing (statepark, #1430).

DEPTH: lane=a work=#9500 peak=82255 compactions=4