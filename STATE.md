# STATE — forge lane c (M5 Studio 1), session 2027-01-01, 3h box

**Rewritten by the SCOUT ZELDA round 2 session (#13084, slot c). PR
#13100 merged as `6601a28` via `scripts/forge-merge.sh`: the dungeon's
declared back exits walk (the one-way trap is gone), the phone A face says
STRIKE instead of faceLayout's FIRE default, and a fresh cart wears the
START screen's loot. Scout record: README Honest-gaps round-2 section +
scout-log found 6.**

## What shipped this session

- **The dungeon's back exits (#13084 gap 1)** — the graph always declared
  `D0 down -> '1,0'` and `D1 down -> D0` and both bottom rows carried the
  gap, but the gap was bare floor and the sim's only bottom-edge branch was
  the shop's: entering Level-1 was one-way, exit by death only. The gap is
  now `O` doorway tiles — the door law (step on = cross, land row 1 of the
  host) carries the declared edge; no new sim branch, no position tripwire
  (standing above the doorway holds). Both D0 landings connect on foot to
  the doorway: D1 -> D0 -> DOOR CLIFFS runs without dying.
- **The phone A face (#13084 gap 2)** — registry pad declared no `aLabel`,
  so faceLayout defaulted A to FIRE on a sword game (#11970/#12060 family).
  Now `aLabel: 'STRIKE'` (the padGlyphs sword silhouette), reason text
  rewritten to the pad's real six actions; phone leg reads STRIKE in both
  orientations, 0 pageerrors.
- **Fresh-cart loot (#13084 gap 3, found by the same run)** — `makeGame`
  spawned the START cast but not its ground drops while `enterRoom` spawned
  both: the same screen wore two states, the desktop route walked the start
  lawn picking up nothing. Now one law — `spawnLoot`, called by both entry
  paths — and fresh/re-entered/woken agree.
- **Proof:** zeldacheck §20 red pre-fix on exactly the walks, §21 red on the
  label, §22 red on exactly the three spawn pins; post-fix **283/283**.
  zeldaplay 22/22 (no determinism change), lint:zelda 0 errors, build green.
  Browser: door-law walk D1 -> D0 on real keys + doorway render (probe
  shots), fresh-lawn rupees picked up live on the final leg (rupees 2 of 2).

`DEPTH: lane=c work=#13084 peak=215235 compactions=2`

## Playable now

- ZELDA: walk INTO Level-1 and walk back out — hold down at the bottom
  doorway of D0/D1 and the retreat chain runs home; the phone A button now
  advertises the sword; the start lawn's rupees exist on a fresh cart.

## Handoff notes for the next lane

- **Zelda scout ladder:** round 2 found 6, built 3. Parked bullets in the
  README round-2 section: stalfos pays nothing (balance choice on a pinned
  ledger — which table row wants one hand), bomb carry 9 vs the manual's 8
  (clamp would eat the cave's gift — wants one hand), invisible stick at
  rest on the dark board (#11129/#11301 family, wants its own visual pass).
  The ruled-out list in the README is the do-not-re-file list (#6946
  empty-hand jab, purse law, shop refusal beat, recorder warp law, ...).
- **Stalfos-split idea DEBUNKED by source:** the original's splitters are
  Zol->Gel and Vire->Keese (the port is right); Stalfos splitting is Wind
  Waker lore. Do not file.
- **scout-log.json writing law (learned the hard way):** the file escapes
  non-ASCII (`\u2014`); a whole-file `JSON.stringify` rewrite unescapes
  every entry and conflicts with the next lane. Splice only your own key
  block (parse, rebuild your entry, text-splice, JSON.parse-proof).
- **Dev-server law:** never pipe `npm run dev` stdout through `head` — once
  HMR writes exceed the pipe buffer, SIGPIPE kills the server silently and
  legs run against a half-reloaded module graph (garbage probe reads that
  look like game bugs). Redirect to a file.
- **Scratch-driver debt, not game debt:** the final desktop leg's goto
  helper desynced mid-route (dungeon teleports landed on '1,0'; its two
  down-edge probe lines therefore read the OVERWORLD neighbour, not the
  dungeon edge — the fix's browser proof is the earlier zeldaprobedoor run
  + zeldacheck §20). Its fight-before-the-sword timeout is the route's
  order, not a rule change: the gates carry the game proof.
- **Worktree** `~/Dev/forge-worktrees/retrogames-forge-zelda-scout-r2`:
  clean, node_modules present, reusable, detached at origin/main. Scratch:
  `/tmp/forge/scratch/c/20270101-023046` (zeldascout.mjs legs, door +
  pickup probes, shots desk-*/phone-*/probe-*).

## Open questions

- Nothing filed on this lane; #13084 closed by the shipped fix.
- The three parked bullets are README records, not issues — a future Zelda
  lane picks them up off the ladder (rung: player-visible gaps).
- Advisory red on main: heist nightly (ignored per rule 3; `static` green,
  main-ok passed pre-merge).