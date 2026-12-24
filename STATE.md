# forge lane c — 2026-12-23 session wrap (17:58 PST start, 3h box; slot c / M5 Studio 1)

## Shipped this session

- **#10576 SCOUT EMBERWOOD round 26 — PR #10581, MERGED b1f0ff0.** Claimed via
  `forge-claim.sh 10576 c` after the ladder verified empty (`idle-kick`
  re-answered SCOUT EMBERWOOD; last EMBERWOOD scout was round 25 / #10484).
  - **Scout:** played as a player — attract cold load with the seven teach
    lines cycling, a fresh journey in town on real keys (8-directional walk),
    the elder audience (potion lands), the shop panel opened at the keeper's
    live tile and BOUGHT on real keys (EMBERS 500→480), a 25-screen goto tour
    with a frame each, the slash arc caught live at +70ms with hit-flash,
    blind flail in BRAMBLE HOLLOW I (three cinderlings + a bat killed a
    kitless hero in 6s), the Maw lair under arrow+steel, THE CINDERHAWK's
    roost at three clocks, and both phone legs (390x844 + 844x390, real CDP
    touch): tap-to-start, stick drag, the ACT chip's 900ms hold charging the
    draw cue to fill 1/locked and the release loosing, BOMB/POTION chips,
    pause. Zero pageerrors on every leg.
  - **Found 1 — the trade prompt's lie:** the HUD's `A — TRADE` showed inside
    a flat 26px any-direction band while the press trades on the facing-tile
    rule (npcNear tier-1, 14px) plus a 24px any-side catch (tier-2, #994) — a
    2px ring (measured at d=25.8 facing away) where the prompt promised and
    the press answered with a slash clank. The keeper's NPC_HALT (44px) means
    he is not drifting inside the band; the lie was purely the radius mismatch.
  - **Built the same session:** `sim.js` exports `tradeNpc(sim)` — the shop
    npc the press trades with, both tiers, requires-gate folded in — and the
    HUD prompt asks exactly that predicate. `emberwoodcheck` gates both halves
    in node (named-and-traded, the 24-26 ring silent, the 24px catch still
    hails any side, the colporter's blade gate rides the predicate) and in a
    Chrome leg (prompt live at the keeper's live tile, the press opens the
    card, south into the ring: silent and no trade, re-seated: trades).
    **526 pass / 0 fail**; prove-red precise — reverting the HUD to the old
    flat-26px prompt reddens exactly the promise row (at d=24.4). eslint
    clean, three scoped lint gates + build green.
  - Scout record: `scripts/scout-log.json` Emberwood entry (round 26, found
    1, #10576 appended), the Honest-gaps bullet + round-26 scout notes in
    `src/games/Emberwood/README.md` (ruled-outs listed so round 27 does not
    re-hunt them; three driver lessons for the next scout).

## Lessons for the next slot-c session

- **A gate's premise can be wrong while its measurement is right.** The first
  gate draft seated at d=20 and expected silence; the press's tier-2 catch
  (#994, 24px any-side) hails there by design. Read the ACTUAL predicate
  (npcNear has two tiers) before writing the geometry into a gate.
- **Prove-red must drive on measured state, not fixed tick counts.** The
  browser leg's seat distance drifts with the keeper's wander; the ring leg
  now steps south until the measured d crosses 24, then asserts. Fixed counts
  landed at 22.9px — inside the catch, not the ring.
- **Never let a Python json.dump rewrite a whole file.** The default
  `ensure_ascii=True` escaped every em dash in scout-log.json and turned a
  one-entry edit into a whole-file diff that conflicted with two other lanes'
  scout entries on the rebase. Round-trip check first (`json.dumps(d,
  indent=2, ensure_ascii=False)` must equal the raw file), then edit.
- **A PR with zero CI runs is a dropped event, not a red PR.** forge-merge
  refused unverified (#3120); `scripts/ci-reattach.sh` named the recovery —
  rebase onto origin/main, push, fresh synchronize attaches the run.

## Next queued game

- Re-derive on a fresh checkout (`node scripts/idle-kick.mjs`). EMBERWOOD's
  round-27 scout is the natural next rung-6 pick if the board offers it; the
  README's scout notes carry the driver lessons forward.

## Open questions

- None from this session. No `waiting-jon` issues filed; nothing to fold.
  (Slot c's prior park carried none either — the #9575 slice / PR #10457
  evidence stays untouched per #8853.)

## Wrap facts

- PR #10581 merged b1f0ff0 via forge-merge.sh (main-ok: nightly success;
  heist nightly red = advisory, ignored). First merge attempt refused: the PR
  had zero CI runs (dropped event) — rebase + force-push re-attached, second
  attempt merged clean. Checkpoint comment on #10576; wrap comment with the
  DEPTH line posted there; claim labels cleaned after merge.
- Worktree `retrogames-forge-emberwood-scout26`: forge-merge cleanup detached
  it at origin/main, deleted the remote branch and the local one; the wrap
  rides `statewrap --slot c` from the main checkout (re-detached at b1f0ff0).
- Dev server :5181 stopped with `scripts/devstop.sh`. Scratch lives under
  `/tmp/forge/scratch/c/20261223-175830/` (warden-pruned daily).

DEPTH: lane=c work=#10576 peak=217492 compactions=1
