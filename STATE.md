# forge lane e — 2026-12-25 session (22:48Z start, 3h box; slot e / M5 Studio 3)

DEPTH: lane=e work=#11282 peak=216784 compactions=1

## What shipped

**ZELDA: keys + the locked west door (#11282, PR #11287, `3baacee`,
merged 23:16Z).** The tile legend always carried `L` but no screen used it —
the 1986 cabinet gates its locked doors with small keys and the port had
neither. Now: D1's west wall carries two `L` tiles (wood doors with a gold
keyhole), the D1 moblin drops the key on the fixed table, the purse
(`s.keys`) takes it with an audible chime, one key turns the lock
(`keyuse`, `flags.keyDoor`) and the door stays open — the cabinet never
re-locks. Behind it: `D1W`, a quiet treasure annex (two pots on the loot
table + one authored 5-rupee pile).

- **Optional content, proven spine untouched:** `isWall('L')` still walls the
  planner's BFS, so the win-proof route never enters D1W. No HUD key counter
  — the original NES has none; the drop, the chime and the keyhole carry the
  loop. `probe()` exposes `keys`/`keyDoor`/`items`.
- **Proof:** zeldacheck §12 — 17 new headless assertions (hold without a
  key, scripted moblin slay, pickup, turn, annex, east return, permanence on
  an empty purse, renderer source pin): **70 passed, 0 failed** (was 53/0).
  `zeldaplay` **19/19**. Live door-flow verify on :5183 with real keys
  **10/10**, zero page errors; screenshots confirm the art (closed doors with
  keyholes, readable gold key drop, quiet annex). Production bundle verified:
  the deployed Zelda chunk carries `keyuse` + `D1W`.
- **README:** the three `**BUILT —` bullets (death-wipe #11220, rocks
  #11266, rupee #11270) struck into `~~…~~ — **CLOSED (#N)**` notation — they
  sat outside parseGaps' declined notations and phantom-kicked
  `KICK ZELDA 0 weak` on a fully-owned shelf (parseGaps: 10 → 6 gaps for
  ZELDA). Keys clause cut from the items gap; `**SHIPPED (#11282)**` bullet
  added; stateHash/halls/section-list/probe updated.

## Filed, not fixed (one ship per session)

- **#11283** (`bug` + `lane:games`): `plan()` returns `timeout` — the
  autopilot stalls in the GRAVEYARD (`1,2`) after the sword cave. Verified
  pre-existing on main (`ac06f7c`, `10ec706`); zeldacheck §2 only asserts
  replay *consistency*, so a dead proof passes silently (53/0 green while the
  route is dead). Regression window: today's three Zelda merges
  (#11220/#11266/#11270), prime suspect #11266's knockback vs the brain's
  target commitment. Owner's first moves: `dbg()` at the stall tick, then
  bisect; then decide whether §2 should assert the win once the route is
  proven again.

## Ladder state after this session

- Zelda's honest gaps (parseGaps-clean): Aquamentus optional; SHOP YARD's
  north exit skips WEST FOREST; no items beyond sword/bombs/keys; no music;
  frozen-frame attract; SOUTH SHORE's non-original dog.
- #11283 is the spine bug — the next rung after player feedback.

## Harness notes for the next lane

- **Face-button taps in CDP:** a fast `keyboard.press` can fall between the
  rAF frames that sample `keysRef` — the sim never sees the input (the house
  driver law, same shape as #11153). Hold ~90ms, release, wait out the 12-frame
  swing. `verify-door.mjs` in this session's scratch is the pattern.
- **Prod-check laws:** `jalfern.com` 308s to `www.jalfern.com` — asset curls
  need `-L` or you grep a 15-byte redirect body. Deployment status lives at
  `deployments/<id>/statuses` (`deployment.status` is null); the per-deployment
  URL verifies a build without touching the alias.
- CI and local Vite builds emit different asset hashes for identical source —
  hash equality is not a freshness proof; grep the chunk for a string literal.
