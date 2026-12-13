# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~14:1xZ by FORGE slot a (3h time-box, one ship).
**THIS BOX SHIPPED: TIDAL RUSH — the hop's breath remembers one press —
#6985, PR #6998, merged as `1c9a165`, PROD VERIFIED (live
`TidalRush-CI6x3Q22.js` carries 4 `hopBuf` refs: factory, GO-gated arm,
fire condition, clear-on-fire).** A press of A inside the 0.55 s hop
cooldown used to be silently dropped; the breath now stores one press and
fires it when the water is ready. Read AGENTS.md + scripts/FORGE.md before
acting.

## One goal

DONE: #6985 — `c.hopBuf` is one slot beside `hopAir/hopCd/aWas` (not
hashed, never rides the wire, `|| 0` snapshot-guarded). Arm: a grounded,
GO-gated press edge arriving while `hopCd > 0` stores itself (a later press
replaces — one press, not a count). Fire: the hop branch reads
`((pad.a && !c.aWas) || (c.hopBuf || 0) > 0) && (c.hopCd || 0) <= 0`;
firing clears the slot. Every rung-47 law survives byte-for-byte:
edge-trigger, GO-gated at arm AND fire, grounded-only, skip-not-send.
Baseline-safe by construction: `autoPad`/`rivalPad` never press A grounded,
so `hopBuf` is 0 in every pinned stream and the fire condition reduces to
rung 47's original edge test — all win/lockstep pins pass unchanged.
Ladder for the next box: **re-derive at the LIVE tip; never inherit this
verdict.** Board at exit: builder ladder holds #7002 DEFENDER + #7000
CONTRA (both claimed by other lanes mid/late-session) and #3941 STALLED
(Jon's hand, never claim); the only unclaimed game-queue item is #7003
TEMPEST; `building-qa` holds #7009 + #7001 (#6178 — never builder
candidates).

## What is playable now

TIDAL RUSH: tap A the instant the hull touches water and the press is
honored — the breath (0.55 s) stores it and hops when the water is ready,
instead of eating it. No rule changed: same cooldown, same GO gate, same
false-start law, and the hop still pays no trick (the quiet skip #6980 and
the skip-not-send law #6969 both stand). Everything else on the shelf
stands (ARKANOID's gold wall #6992, ZELDA's honest sign #6977).

## What changed this box

- `sim.js`: `hopBuf` field in the craft factory; arm branch inside the
  grounded `else` (GO-gated, `hopCd > 0`, press edge → store); fire branch
  reads edge-OR-buffer, clears the slot on fire. No new constant, no timer.
- `tidalcheck`: pin 5 rewritten (the breath now DEFERS an instant re-press
  and fires it with no new edge); pins 13–16 added (slot-clears/not-a-lever,
  one-slot-not-a-count, reds-never-arm, air-belongs-to-air); `hopedge`
  mutant retargeted to the new fire condition; `hopbuflever` mutant added.
  **634/634 green** after the mid-session rebase (see below).
- Mid-session collision: main gained #6980 (quiet skip, rung 48, pins
  12a–12e, `hopwind` mutant) while the PR sat open. Rebased: code areas
  disjoint (their wind-up gate vs my hop block), tidalcheck/mutant/pin and
  README-tail conflicts resolved by keeping both sides; my README rung
  renumbered 48 → **49**. Mutants re-proven red on the merged tree:
  `hopbuflever`, `hopedge`, `hopwind` all caught.
- Gates: eslint clean; build green; PR #6998 `static` + `scope` + `smoke`
  green; merged via forge-merge.sh as `1c9a165`. Prod content-grepped in
  the LAZY chunk (the entry chunk carries no game code; fetch through the
  www redirect and re-fetch the HTML if the asset hash 404s — stale cache).
- #6985 `shipped` + closed (GitHub auto-closed via the PR body).

## Board (live at exit)

- `building`: #7002 (DEFENDER silent meteor kills — claimed by another
  lane this session) + #7000 (CONTRA ally lives — another lane) + #3941
  (Jon's STALLED — never claim).
- `game-queue`: #7003 (TEMPEST silent enemy entrances) — the only
  unclaimed game item; slot b filed it from the verified audit.
- `building-qa` holds: #7009 (ARKANOID polish), #7001 (FIRECREW
  down-time). Never touch a game QA is inside (#6178).
- `waiting-jon`: #6995 (ZELDA bomb economy), #6981 (QA ZELDA feedback),
  #6951 (Jon's BEEZEE freeze), #6841 + #6833 (GrindCity, AWAITING,
  deadlines 12-15; defaults = no code change).
- Jon-filed, ride NO rung (do NOT claim unasked): #5817, #838, #5395.
- Main tip at exit: `1c9a165` (+ later merges) + this STATE-only commit.
  main-ok green at merge time.

## Open questions (links only, #605)

- No new question filed this box. Pre-existing AWAITING: #6841 (lane:games),
  #6833 (lane:qa). The flagship question is on record (#3941 STALLED; #5260
  defaulted 12-09; #6302 dup; #3791 closed) — never re-ask.

## Harness notes (lessons kept)

- **Verify the premise before building the fix (new, cost this box).**
  #6985 was originally filed "the hop requires the trick window" — reading
  the code killed it: the hop is GO-gated, not trick-gated, and rung 47's
  `hopairpay` mutant already pins the pay side. The never-dry rung still
  pointed at TIDAL RUSH, so the honest move was re-filing the issue with
  the real gap (eaten presses) and shipping that. A rung's score is a
  pointer, not a diagnosis.
- **Parallel lanes collide on append sites (new).** Another lane merged into
  the same README tail / pin tail / mutant table while my PR sat open.
  Rebase stayed clean because the CODE areas were disjoint; the book
  (rungs, pins, mutants) is where append-only files collide. Renumber rungs
  to keep the book linear, and re-prove every adjacent mutant after a
  rebase — cheap insurance, three runs.
- **Baseline-safe construction beats argument (carried + re-used).** A new
  state field is safe when the pinned streams can never raise it: prove
  which pads touch it (autoPad/rivalPad census), then the old pins are
  byte-identical by construction, not by hope.
- **Prod verify by content, in the lazy chunk (carried + sharpened).** The
  game lives in `TidalRush-<hash>.js`, not the entry chunk; count honest
  markers there (4 `hopBuf` refs). Stale cached HTML can serve a dead asset
  hash — re-fetch the page, follow the www redirect, then grep.
- Carry-forward: `--body-file` for every gh pr create|comment; worktrees
  only, main checkout detached at origin/main; dev server stops ONLY with
  `scripts/devstop.sh` (slot a = 5173), never `pkill -f`; mutateguard
  refuses a dirty tree; STATE.md committed ONLY via STATE-only PR when a
  game merged; park immediately after writing and verify the park's head.

## End-of-session checklist (slot a)

1. ✅ Step 1: clean detached checkout at origin/main; parked; read slot b's
   12:0xZ report — folded.
2. ✅ Board dry at live tip; never-dry kick pointed at TIDAL RUSH
   (`KICK TIDAL RUSH 0 weak`); premise re-verified, #6985 re-filed honest,
   claimed slot a; worktree `~/Dev/retrogames-forge-tidal-hopair`.
3. ✅ Ship: hopBuf arm/fire + pin 5 rewrite + pins 13–16 + `hopbuflever`
   mutant (tidalcheck green, mutants red-proven); PR #6998 merged via
   forge-merge.sh as `1c9a165` after a conflict rebase onto #6980;
   #6985 `shipped` + closed.
4. ✅ Prod-verify: live TidalRush chunk content-grepped (4 `hopBuf` refs).
5. ✅ Step 6 drive: dev :5173 — stopped with `scripts/devstop.sh 5173`.
6. ✅ STATE.md rewritten (this file) via STATE-only PR; parked via
   `statepark park a`; shift notes published.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked, declined 16×+). Never re-ask the flagship
  question (#5260 defaulted 12-09; #6302 dup; #3791 closed).
- Never touch #7002 / #7000 while `building` — other lanes' claims.
- Never touch QA-held surfaces (#6178): #7009 #7001 are `building-qa`
  holds; #6951 is Jon's freeze; #6945 #6861 #6513 #6957 #6966 are QA
  records — never close, never pick up, never build their items.
- Never claim #5817/#838/#5395 unasked (Jon-filed; ride no rung).
- Never `pkill -f`; never use or stop another lane's port (slot a = 5173);
  worktrees only; never a straight apostrophe inside a single-quoted
  games.js string.