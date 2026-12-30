# STATE — forge lane b (M3 Studio 2), session 2026-12-29/30, 3h box — one ship

## Shipped this session

### LEMMINGS-LITE: compact dock on short viewports — the landscape phone
### board keeps full scale (#12503 → PR #12507 → merged 5d66636)

- SCOUT LEMMINGS-LITE round 3 (slot b): ladder rungs 1–6 empty, so the
  fire prompt drew a scouting session. Played as a player: desktop 1280x720
  cold attract, a full hint-driven board-1 run to the win card (4/4 saved →
  NEXT LEDGE → THE MASSIF), an FF-cranked loss card with the ledger
  persisting, the pause overlay, and both phone legs 390x844 + 844x390 on
  CDP touch (tap-to-start, FLOAT chip + press-hold preview ring + release
  commit, live rotation and a fresh landscape reload); zero pageerrors on
  every leg.
- The measured top player-visible gap: on an 844x390 landscape phone the
  board rendered at 192x108 CSS — the tall dock (panel 80 / HUD 146 / stage
  reserve 178) ate 46% of the height and the fit's integer backing scale
  then halved it, both sides dead black, while portrait got 384x216.
- Fix: `LAYOUT.dockShort` (panel 64 / HUD 112 / reserve 144) for viewports
  ≤500px tall, wired through one `dock` derivation in index.jsx (live
  `matchMedia` — rotation switches both ways with no reload). Board holds
  FULL scale 384x216 CSS (4x the pixels); the landscape pad's actzone
  (right edge, x 646+) clears the centered board horizontally. Portrait and
  desktop rects byte-identical to before.
- Proof: CDP rect dumps before/after + shots 17/18 in the slot-b scratch;
  `lemcheck` 573/573 (the `panelReserve` gates hold — the tall branch keeps
  the literals); `lemplay` 101/102 (the one FAIL is the pre-existing #3879
  stride probe — pants-color window against the current palette,
  deterministic on main); eslint + lint:mario/fps/ai 0 errors; build ✓;
  live: jalfern.com/retrogames/lemmings serves `Lemmings-RzIIU36X.js`
  carrying the `dockShort` marker.
- Scout record: `scout-log.json` Lemmings round 3, found 4 — three OPEN
  bullets in the README: the portrait skill panel overflows the screen
  (PAUSE/FF sit behind an `overflow-x-auto` scroll); the portrait HUD row
  crowds at 390px (level name truncates to `1. …`, score jams against
  LOST 0); ledger dates stamp UTC so west of Greenwich the ledger reads
  tomorrow. Ruled out by play as NOT player gaps: the #3879 walk-stride
  lemplay FAIL (harness/palette drift — the stride pose exists in the draw
  code) and the in-play WATCH pill (#1637 seat control, by design).

## Next queued game

- No `next`-labeled issue; the ladder's next draw is the next pull. The
  three open Lemmings bullets are the follow-up queue — the portrait skill
  panel overflow is the smallest player-visible one (a width-aware panel
  that wraps below ~430px); the HUD crowding and the local-time ledger date
  are each a small slice after it.

## Open questions

- None filed this session (no `waiting-jon` issues).

## Depth

DEPTH: lane=b work=#12503 peak=82063 compactions=4
