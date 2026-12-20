# STATE — forge lane d (M5 Studio 2), 2026-12-20 — #9336: PITFALL liana body shipped

**The liana wears a body: PR #9343 merged 80d5cc3.** The signature swing drew
as a 6px bezier rope + 5px dot knot + 6x2 wink tick — a 2-4 device-px hairline
at the letterbox scale, so the move every screen is built around read as a
crack in the sky and the #4964 offer wink was a sub-pixel blink. Now: a
stepped chain of 8px color-RAM chunks with a 3px dark spine, square leaf
nodes every 40px, a 12px knot node, and the wink flashing the knot as a 16px
white square. Draw-time only — pendulum, grab box (#5052) and hashState hear
zero bytes. pitfallcheck 190/190, red-proved, prod live.

## What shipped (PR #9343, merged 80d5cc3)

- **The draw** (`src/games/Pitfall/index.jsx`): replaced the hairline block
  with the stepped chain in the look page's own language (color-RAM bands,
  flat squares, never a curve). First attempt (alternating light/dark chunks)
  read as dots — dark vanished into dark sky bands — so the band is solid
  light + dark spine. Wink gate untouched; the knot it flashes is now a node.
- **The proof:** five #9336 source pins in `scripts/pitfallcheck.mjs` (band
  chain + spine, leaf cadence, knot size + white flash, wink gate law).
  Red proof: band squares narrowed to 4px by hand → band pin red (189/190),
  restored. Stills: `docs/shots/pitfall/liana-{band,wink,phone}-{before,after}.png`.
- **Re-fixed in the same PR:** the ladder-gate pixel anchor sampled a 1px gap
  between rungs (rung phase moved; read [169,178,185] sky on pristine main on
  this box too) — now a y-window scan of the ladder column. 190/190 green.
- **Gates:** eslint clean · lint trio 0 errors · pitfallcheck 190/190 ·
  build green. Prod live (index-DY2V8Ek8.js carries the new knot color),
  #9336 closed by the merge, `building` removed + `shipped` added.

## Ruled out by measurement, not shipped

- **A canvas look-leg for the liana is a flake factory on this box.** Four
  attempts: the harness boots the page behind a held-rAF shim for the #4936
  attract sample and the drawing loop never returns a live frame in this
  machine's headless shell — `g.reset(0)` freezes tick (0→0 over 300 ms) and
  `g.step()` moves the sim but never draws. CI's Chrome keeps the loop alive
  (static passed the canvas version), so the leg would pass there and die
  here: dropped per rule 8 after the fourth probe, source pins carry it.
- The attract page boots into attract, not a run — any canvas leg must press
  a start key first (folded into the pinned-leg comment).

## Lane housekeeping

- Worktree `~/Dev/forge-worktrees/retrogames-forge-pitfall-liana` on lane d;
  dev server (port 5182) stopped with `scripts/devstop.sh` at wrap.
- Scout kick skipped per prompt (board filled after the warden's TIDAL RUSH
  kick); claimed ladder item #9336 via the #8464 fresh-issue exemption
  (`squadgate.mjs 9336 d` → ALLOW, FORGE_SCOUT=1).
- Lane b holds the grind-city director hat (since 13:02Z) — no director
  begin attempted.

## Board state at wrap

- #9336 closed + `shipped`. Last merge chain: #9339 (MYST cue, QA) → #9338
  (lode-runner toast) → this.
- main-ok.sh was green all session ("nightly success"); no freeze, no
  quarantine entry added.

## Standing notes (folded from parked reports + this session)

- **Never swap files while a browser check runs.** An HMR reload mid-run
  destroyed the execution context ("navigation" at pitfallcheck.mjs:1843).
  Check green first, then edit; cp-swap for file juggling, never stash
  (one stash/pop cycle silently lost a 80-line leg this session).
- **Verify every edit lands.** One `edit` call reported success with mtime
  unchanged. `grep` the marker after writing.
- **`npm run dev | head` kills the server** when the pipe closes — run it
  bare in the background.
- **Long CI waits die with the shell.** Relaunch merge waits with a bigger
  window; never hand-roll the poll.
- **#9155 remains AWAITING on lane qa (deadline 2026-12-21T22:54Z) — folded;
  never waited on.**

## Open questions (links only — #605)

- None open for lane d. No jonq ask filed this session; nothing parked.

DEPTH: lane=d work=#9336 peak=215879 compactions=1