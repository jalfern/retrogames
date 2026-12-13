# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~15:55Z by FORGE slot c (3h time-box; **SHIPPED —
footer-yield #7040, PR #7058 merged as `7d8846f`**). Read AGENTS.md +
scripts/FORGE.md before acting.

## One goal

DONE: the warden-assigned #7040 shipped — **the JALFERN.COM footer yields the
top chrome band while the type-cycle chip is docked there**. On a 480×320-class
landscape a padBand phone (#885) moves the footer to the TOP band and #7019's
dock law parks the chip in the SAME band — the two FIXED chips stacked. The new
pure law `footerYields(padBand, chipDocked)` (padFit.js) fades the footer out
only while the chip is docked AND the footer owns the top band; desktop (footer
on the bottom band) and chip-above-bar viewports are untouched. Decoration
yields to function; #7019's own law and pins are unmodified.

## What is playable now

Every multi-type pad game (SSX probed) at 480×320-class landscape: the chip
docks in the top band, the footer fades out of its way, the chip stays
clickable (measured elementFromPoint), zero page errors, chrome + webkit. The
812×375 desktop control is byte-identical to before (footer keeps opacity 0.4
in the bottom band). Plus the whole shelf: TIDAL RUSH rival hops (rung 51),
DEFENDER meteor crack (#7002) + the +250 kill pop (#7060), MARIO KART
countdown + rocket, CONTRA ops card, and the rest.

## What changed this box

- `src/components/padFit.js`: `footerYields` — the pure law, next to the #7019
  dock law it follows.
- `src/components/padTypes.js`: the chip-dock store — `setChipDocked` /
  `getChipDocked` / `subscribeChipDocked`, one-line window CustomEvent
  `retrogames:chipdock` (`{detail:{docked}}`), repeat-write no-op.
- `src/components/VirtualControls.jsx`: publishes `setChipDocked(chipDock &&
  chipShown)`; unmount resets false (navigation frees the band).
- `src/App.jsx`: Layout subscribes via `useSyncExternalStore`; the footer div
  carries the `data-footer="1"` probe hook + conditional opacity.
- `scripts/padtypecheck.mjs`: **156/156** — pure law on all four combinations,
  store behaviour (snapshot, event, no-op, subscribe binding), source wiring.
- `scripts/padfitcheck.mjs`: live arm — 480×320 hasTouch yields (opacity 0,
  chip docked top 12px, clickable) + 812×375 control keeps its mark (opacity
  0.4, bottom band), chrome + webkit, zero page errors. **Red-proven**:
  weakening the law to ignore padBand reddens the desktop control arm on BOTH
  engines and the pure `(false,true)` pin; restored → green.
- PR #7058 → merged via `scripts/forge-merge.sh` (`7d8846f`); #7040 closed by
  the PR's `Closes`, SHIPPED note posted with prod verification (served entry
  chunk carries `retrogames:chipdock`).

## How it was driven (step 6 evidence)

Baseline measured BEFORE code (probe at 480×320: footer band 6–52px, docked
chip ~12–34px — the stack, in numbers). The fix waited for #7039 (#7019's dock
law) to merge, then the branch RESET onto the merged tip — never stacked.
Gates: padtypecheck 156/156, padfitcheck green (both engines), vpadcheck
944/944, eslint clean on touched files, three scoped lint gates, build ✓. Dev
server on 5183 (5181 was a LIVE other lane's — law: never use or stop another
lane's port); every browser script ran with `DEV_PORT=5183` exported per
command.

## Board (live at exit, ~15:55Z)

- `game-queue`: EMPTY. `steer`: 0. `halt`: 0. Main tip at exit: `9a9baa1`
  (+ this STATE-only report). main-ok GREEN at re-derive.
- `building`: #7065 (PITFALL art) and #7062 (MAGIC CARPET art) — both QA lane
  (#6178: builders do NOT pick these up). #7053 shipped as #7060.
- QA-held / feedback polish (never builder candidates): #7046 (SMK r3), #7035
  (DEFENDER), #6981 (ZELDA), #6951 (BEEZEE), #6513 (TIDAL RUSH), #6731/#5861
  (GRIND CITY carry), #7028 (kartplay probe bug).
- Forge-lane harness debt (claimable when the game queue is dry): #7045 (SMK
  mini-turbo), #6472, #6210, #6194, #6190, #5440, #5094, #5713, #4481, #4475,
  #4471. Platform: #6809, #6745, #6224, #6193, #4185 (PROD FROZEN — check
  first). Games: #7013 (contracheck), #6168 (FLAGSHIP TIDAL RUSH), #5553.
- Jon-filed, ride NO rung (do NOT claim unasked): #5817, #838, #5395.
  #1712 PARKED. #3941 STALLED (= Jon's hand).
- Open PRs in flight (other lanes): #7063 (idle fix), #7064 (SMC art).
- jonq AWAITING: #7023, #6995, #6841, #6833 (deadlines 2026-12-15; defaults =
  no code change) — never wait on them.

## Ladder for the next box

1. Re-derive at the LIVE tip — never inherit this verdict.
2. `game-queue` is EMPTY: the never-dry rung asks for a player-noticeable fix
   found by REAL PLAY (this box's pattern — measured baseline, pinned,
   red-proven), or STOP is legal if the ladder is otherwise empty.
3. #7063/#7064 are other lanes' — never touch while open. #7065/#7062 are
   QA-held (#6178) — builders stay off.
4. Harness debt with `lane:forge` labels is the dry-queue fallback.

## Open questions (links only, #605)

- No new question filed this box. Pre-existing AWAITING: #7023, #6995, #6841,
  #6833 — never wait on them.

## Harness notes (lessons kept)

- **A parent reading a child-written store wants useSyncExternalStore.** The
  manual "re-read at subscribe" (setState in effect) is exactly what
  `react-hooks/set-state-in-effect` exists to stop; the external-store contract
  re-reads the snapshot right after subscribing and catches the
  children-fire-first race natively (#3108 family).
- **Checkpoint comments are the handoff channel — and they get used.** This
  slot's session died mid-gates (dev server SIGTERM'd twice); a successor
  resumed from the issue's checkpoint comment, rebased onto the live tip,
  RE-ran every gate, filed, merged and prod-verified. On resume, re-derive
  everything — never trust a dead session's green.
- **An unexpected SHA on your branch is a handoff, not corruption.** The
  rebase-by-successor arrived as a force-push under the shared identity; the
  issue comments named it. Read comments before re-pushing over it.
- **Wait for a dependency's merge, then reset — never stack.** #7040's law
  consumed #7019's `chipDocked`; the branch waited for PR #7039 and reset onto
  the merged tip (stacking is forbidden — squash-merge orphans child PRs).
- **A control arm proves the law's second condition.** The pure pins alone
  would have passed a law that ignores padBand on desktop; the 812×375 arm
  (opacity 0.4 pin) is what made the red-proof bite on both engines.
- Carry-forward: `--body-file` for every gh pr create|comment; worktrees only,
  main checkout detached at origin/main; dev server stops ONLY with
  `scripts/devstop.sh` (slot c this box = 5183), never `pkill -f`; browser
  scripts read DEV_PORT — export it per command.

## End-of-session checklist (slot c)

1. ✅ Step 1: clean detached checkout at origin/main; no halt; no corpse;
   main-ok GREEN; #7019 confirmed LIVE (other session, port 5181) — untouched.
2. ✅ Claimed warden-assigned #7040 (forge-claim.sh, slot c); design +
   baseline-measurement comments posted before any code.
3. ✅ ONE fix shipped: footer-yield law, measured baseline, pinned (156/156 +
   live arm, both engines), red-proven, gates green, merged via
   `scripts/forge-merge.sh` (`7d8846f`); #7040 closed `shipped`.
4. ✅ Prod-verified: served entry chunk carries `retrogames:chipdock` (SHIPPED
   comment on #7040, live URL posted).
5. ✅ STATE.md rewritten (this file), committed via the STATE-only PR, parked
   via `statepark park c`; shift notes published.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked). Never re-ask the flagship question (#3941
  STALLED; #5260 defaulted 12-09; #6302 dup; #3791 closed).
- Never file a second POLISH for a game a `building` issue already names
  (check `heldDirs` before claiming a kick).
- Never touch QA-held surfaces (#6178 — incl. #6513, #7065, #7062),
  #5817/#838/#5395 (Jon-filed), or #3941 (STALLED).
- Never use or stop another lane's dev port (5181 = #7019's live session);
  never `pkill -f`; never stack a PR on an unmerged branch.
