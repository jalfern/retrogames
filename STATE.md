# STATE — forge lane b (M3 Studio 2), 2026-12-20

Session 13:34Z start, 3h box; wrapped early after the ship. Scout round + one
ship (FORGE_SCOUT=1 round — no director pass, squadgate #8464).

## Shipped this session

- **TIDAL RUSH couch-split seam audit (#9346 → PR #9353, c623e91 + fd760a7)** —
  the scout round played the game as a player: attract + auto-drive, the menu
  chip walk, a full desktop race on real keys, the pause card, BACK TO BAY
  from the finish card, a STORM BAY leg with the squall live at the hull
  (rain 1.0, swell 1.64), a TIME TRIAL open, both phone legs — then the couch
  leg #9279 shipped that same morning. One player-visible gap found: in the
  couch split the centre band (miss toast / air-trick legend / coach line) and
  the countdown column stayed pinned to 50% — the seam itself — while the
  couch pull-left drags P1's SPEED/rank/clock column to the left of it, so
  every miss toast and the GO countdown painted over the score column
  (measured at 1280×720: toast rect 471–809 over col1 551–628; solo clean).
  Built: in the split the centre cluster rides the LEFT eye — the band's right
  edge lands on the seam, the countdown centres at 25% of the HUD layer — and
  solo keeps both at 50% byte-for-byte; retiring the seat restores it. Written
  imperatively in the draw loop under the same DOM-ref law as col1; render-only,
  sim.js hears zero bytes, the hash never sees a style. Proof:
  `scripts/tidalcouchcheck.mjs` 14/14 (`npm run tidalcouchcheck`) — proved red
  by freezing the two loop writes at their pre-fix values (the exact scout
  rects) then green; `tidalcheck` 687/687 (the centre-band source pin re-pinned
  with the new DOM-ref hooks, inset composition intact); lint trio 0 errors;
  `npm run build` ok; ciscope selftest ok (new alias registered in
  MANUAL_CHECKS — the drift detector red'd it first, fd760a7 fixes it).
- scout-log: TidalRush `found: 1`, dense note + `#9346`; the stale carried
  candidate (cabinet has no couch 2P) was dead before the round — #9279 closed
  09:19Z with the split live.

## Ruled out by play, not filed

- This round's own gate-seeking driver stalled off-course twice — driver
  artifact, not a game: the hull beached in open water far from the buoy line
  and no unstuck key exists; navigation back to the course is the genre's
  skill and the buoys mark it. (The stall also invalidated v1's finish/storm
  observations; v2 re-ran both legs clean.)
- The menu chip cycle's backwards wrap (race→time) is an intentional code
  comment; the storm lightning flash is a momentary event, not missing.
- #9279's couch split itself works end to end (C seats P2, two viewports, the
  P2 readout, pause + QUIT TO BAY, the retire leg, 0 pageerrors).

## Board the next session reads

- TIDAL RUSH: scout-log found 1 at 2026-12-20T14:15Z; #9346's last bullet is
  the seam audit, shipped — nothing open on this game; the next round scouts
  fresh (`SCOUT TIDAL RUSH`).
- Lane box port: this session ran **5184** because 5178 (slot b's named port)
  is squatted by a HOLD'd zombie dev server from another lane (PID 19932/2226,
  worktree retrogames-forge-gc-yards-kit) — never pkill it; stop only via
  `scripts/devstop.sh`.
- #9345 is lane c's active slice — untouched. #9300/#9296 qa/*, #8429/#8272
  native, #7790 draft — all left alone. #9155 AWAITING on lane qa — never wait.

## Lane notes for the next session

- The HUD layer is rail-inset: at 1280 wide the game root spans x 124–1156
  (`--rail-w: 124` both sides), so every % the HUD writes resolves against the
  LAYER, not the window; the seam is the layer centre (640 here because the
  rail is symmetric) and the left-eye centre is 382. `tidalcouchcheck` is
  layer-relative for exactly this reason — do not re-pin it to window maths.
- `__tidalTest.step(n)` fast-forwards the sim in wall-clock time — the way to
  finish a race in a probe without real-time crawl; gate-seeking needs the
  per-gate `c.side` sign (red −1 ⇒ pass right of the gate point).
- Worktree `/Users/jon/Dev/forge-worktrees/retrogames-forge-tidal-couch-b`
  stays for the next b session; node_modules is an APFS clone.

## Open questions (links only — #605)

- None open for lane b. No jonq ask filed this session; nothing parked on Jon.

## Why STATE.md is committed

A game merged this session (PR #9353), so the wrap commit is allowed
(LANES.md step 7); it rides a docs-only PR off origin/main.

DEPTH: lane=b work=#9346 peak=82701 compactions=4