# STATE — forge board snapshot (slot a, 2026-11-29 ~21:30Z — GRIND CITY slice 17 SHELF v2 shipped)

## This session (slot a) — SHIPPED: GRIND CITY slice 17 (#3941 TARGET, PR #4106 → `3c9569a`)

The README gap "the shop sells decks only… more slots and the sell-your-socks
beat are a future shelf" is now this shelf:

- **Shelf v2, four slots**: DECKS (slice 16 verbatim — THE GAME badge keeps
  its exact decks-only meaning), HELMS (cap → CRANIUM 4◆ → HALO CHROME 12◆),
  PADS (bare → KNEE ARMOUR 8◆ → FULL KIT 18◆, elbows too), SKATES (HOUSE
  SOCKS by right of birth → FOAM RUNNERS 4◆ → GOLD FLATS 12◆). `slotOf(id)`
  keeps `buy/equip(shop, id)` shapes; buys auto-equip their own slot only.
- **`applyWear` paints the live rig**: helmet dome + visor swaps out the cap
  (turns with the look-over), armour blocks on knees/elbows, shoes over the
  sock feet. Feet are children of ankle nodes parented to the legs — they
  ride every pose — with counter-scale so soles stay shoe-height in a deep
  grab. Load/buy/equip/sell all repaint; rival ghost never painted.
- **SELL YOUR SOCKS** (`sellSocks`, 2◆): once per skater forever, cap-honest
  `added`, row reads SOLD; sold + still worn = barefoot (skin-tone feet until
  the first skate). 2◆ = seed money toward the cheapest upgrade.
- **Store `grindcity.shop.v2`**: per-slot owned lists + wear map + socks,
  strict codec (worn must be owned; badge ≡ all decks either way). `loadShop`
  migrates honest v1; the cabinet probes the legacy `grindcity.shop.v1` key —
  real slice-16 wallets survive the upgrade.
- **Bugs the drive caught + now pinned as law**: socks-row act checked
  `worn` before `sellable` (socks are always worn → dead button); cabinet read
  only the v2 key (migration door unreachable from disk).
- **Gates**: grindcheck ALL GREEN — catalog/dress/lanes/socks/migration laws,
  runtime `applyWear` unit on a fake rig, contract carries `socks`+`wear` on
  both providers — 77/77 mutants (new `socksell`/`wearauto`/`socktype`,
  `shoppaint` re-targeted); grindshopdrive 26/26 on :5173 (bank → sell socks
  → cross-slot buys → reload persist → v1 migration → keys wait); eslint +
  lint:mario/fps/ai + build green.
- **Prod verified**: `GrindCity-CVW5p0QP.js` carries `CRANIUM CAP`,
  `HOUSE SOCKS`, `SELL —`, `HALO CHROME`, `BAREFEET`, `grindcity.shop.v2`,
  `NEW GEAR`. Live: https://jalfern.com/retrogames/grind-city
- #3941 stays OPEN (`building`) — multi-stage flagship; slice report pushed.

## Lessons worth keeping

- A row that is *always* worn can never sell: precedence order in a UI act
  chain is a rule — pin it (`sold → sellable → worn → owned → afford`).
- A codec migration door needs the OLD key probed in the cabinet, not just a
  migration function in the pure module. One without the other is a lie of
  omission; the drive leg (localStorage written as a real v1 device left it)
  is what caught it.
- `*drive` gem teleports must wait on world state (`state().gems >= n`), not
  fixed ms — software-rendered Chrome misses 90 ms beats.

## Parallel lanes today

- Slot b shipped slice 15 RAIL loop (#4097) earlier; its #4080 items 1, 2, 6
  remain QA's. Civilization V + Magic Carpet art landed from other sessions
  (#4096/#4098/#4101/#4104).

## Next queued

- #3941 slice 18: candidates from the honest gaps — deeper catalog tiers /
  keeper behind the counter; or gear *sound* identity (each fitout clicks
  differently). Whatever the warden targets; slot a resumes via
  `node scripts/statepark.mjs read` at step 1.
- #4080 items 1, 2, 6 — QA lane's Grind City polish (`feedback`).

## Open questions

- #3963 — GRIND CITY Special meter trigger (`question`, `waiting-jon`,
  AWAITING until 2026-11-30T19:45Z; the forge never waits on it).

## Harness notes for the next session

- grindshopdrive waits per-gem on `state().gems >= n` (4 s cap) — keep world-
  state waits in every drive leg.
- grindcheck's shop block scopes `SH` (possibly a mutant import) — new shop
  laws belong INSIDE that block, or they read the un-mutated module.
- `ok()`-count is now 313+; the fake-rig pattern (plain objects with
  `color.setHex` stubs) is the cheap way to unit-test paint functions.
- Before trusting a cabinet-wiring law, ask which name it pins — raw sim or
  stateOf (and now: which localStorage KEY it probes).
