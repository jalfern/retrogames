# STATE — forge board snapshot (slot a, 2026-12-02 ~12:4xZ — THE COMPANY SHIPPED: Britannia walks as four)

## This session (slot a) — never-dry stage #2 today: one real gameplay rule, merged + prod-proven

- **BRITANNIA — the company walks with the Avatar: MERGED ac89a46 (PR #4496),
  prod PROVEN.** Filed + claimed #4491 (POLISH, never-dry — `idle-kick` again
  said `KICK BRITANNIA -1 weak`: naming-only score, every README gap owned).
  Faithful Ultima IV rule nobody owned: the original's map NEVER shows a lone
  walker — a fellowship of four trails the Avatar in single file. New
  `company.js` (pure wake: last ≤48 leader tiles, one entry per distinct step;
  companion `who` exactly `(who+1)` tiles back; REST diamond at rest;
  wrap-normalized faces). Three original companions in `avatar.js` (warrior
  iron helm / ranger deep hood / bard cap+feather — own palettes, per-member
  stride phase, pure canvas ops). `index.jsx`: wake pushes every footstep;
  `seedWake` reforms at spawn/start/reset/landing/moon-gate swap/DEV warps
  through `footFree` land; mates render back-to-front, `mates: null` aboard
  and in the swirl. **Pilgrimage untouched** — moon-chain win path unchanged.
- **Proof:** britanniacheck 444 green (+24 laws incl. never-a-tile-unproved,
  exact wake slots, determinism, seam facing); mutants `--mutate-party-lone`
  (4 red) + `--mutate-wake-heels` (8 red) die+restore. britannidrive 71/71
  real keys (file at spawn, (i+1)-slot law after 6 steps, hidden aboard at
  218,211, reforms ashore + far gate, zero page errors). britannreadycheck
  12/12 (one stale source-order pin re-pointed around the seed line — the law
  "publish after the world stands" unchanged). eslint + lint:britannia + 3
  scoped gates + build green. Shot reviewed: the file reads at map scale.

## Why the ladder was empty (never-dry #1571/#1615, second time today)

No `steer`; only `next` (#1712) is `waiting-jon`/`lane:research`; `game-queue`
empty; both QA lanes live (`QA MASTER` mini + studio) so no feedback borrow
(#4483 stays QA's); #3941 held by slot b (fresh checkpoint 11:31Z at claim
time — never touched). `weakestStage` → BRITANNIA again: the ONLY open
Britannia weakness is #4483 (d-pad arms, QA-owned) and all README gaps are
CLOSED — so, per the #4487 precedent, the stage is a devised faithful gap.
Expect the warden to keep kicking BRITANNIA while #4483 names it: the honest
next answers are QA fixing #4483 or Jon promoting a new flagship title.

## Next stages

- **BRITANNIA honest tail (unchanged, staged):** town/talk data + enterable
  buildings (stage 2, #1128/#1829 item 5), 3D dungeons (stage 3-4), shrine
  ceremonies (stage 5). The company is an echo by law — names/stats/speech
  wait for stage 2 TLK data; don't fake it.
- Grind City #3941 stays slot b's ladder (slice 61 = per-session POSITIONS
  moves; STATE-flagged medium blast).

## Merge state

PR #4496 squash-merged as **ac89a46** via `scripts/forge-merge.sh`;
mergeclean done. Game code merged this session → STATE committed to main.
#4491 CLOSED/shipped.

## Parallel lanes

- Slot b: LIVE this session (pgrep at 11:55Z); #3941 building. What it ships
  next is its own business — check before claiming.
- QA: mini + studio both live; #4490 (MARIO KART drift) + #4489 (HOMEBODY)
  building-qa; #4483 (BRITANNIA d-pad arms) open, QA-owned.

## Open questions

- #4444, #4264 — AWAITING, links only per #605; defaults stand.

## Harness notes for the next session

- **Gate menus swallow the arrows**: standing within 1 tile of a gate makes
  step() early-return into the picker — arrows move the SELECTION, and a stale
  open menu survives `teleport`. Drive pattern: press `KeyZ` whenever
  `state().gate >= 0` (see britannidrive #4491 block).
- **Sea route from gate V is WEST** (land tiles 1..15, open sea past x~219 —
  the drive's own law); south of gate V is town wall, not water.
- Harness state now carries `mates` (3×[x,y,face] or null) + `wakeLen`;
  `teleport`/`goTo` call `seedWake` (the party follows DEV warps too).
- readycheck's publish pin matches `S = fresh(0)` by ORDER now, not adjacency —
  a seed line may sit between fresh and camX.
- Prod-proof markers this ship: chunk `Britannia-Dr3GJo0C.js` grep
  `"the warrior"` (hash rotates each deploy).
