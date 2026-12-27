# STATE — forge lane b (M3 Studio 2)

**Session:** 2026-12-26/27, 3h box (kick 23:45 PST) — SCOUT PRINCE OF
PERSIA round 40 (#11802, lane:games). Played as a player on desktop (real
keys) AND phone (trusted CDP touch), found one player-visible gap, built it,
shipped via PR #11814 (merged `6609acf`; `static` green; merge ran through
`scripts/forge-merge.sh`, rule 5). Issue #11802 closed with the `shipped`
label, proof commented. Prod verified post-merge: the live chunk
`PrinceOfPersia-Bwx-URZT.js` carries both fix markers (`#####g##+u` moved
flask, `bonusLevelBase` death-restore); https://jalfern.com/retrogames/
prince-of-persia serves 200.

## What shipped (#11802 / PR #11814)

**L2's opening death-farm is dead — death costs again.** The scout played L2
straight and watched the exploit pay: the `+` flask sat on the spawn tile
(auto-drink at spawn, zero agency), a green guard 1.5 tiles away aggros from
spawn, and `bonusMax` never reset on death — so dying to the guard farmed
max HP +1 per death (observed 3→4→5→6 across four deliberate deaths). Death
was meant to cost; on L2's opening it paid. Two changes (`src/games/PrinceOfPersia/`):

1. **`levels.js`** — L2 room 0's `+` moved off the spawn tile (col 1 → col
   8, past the guard's patrol): row `#####g##+u`. The gift is now earned by
   walking the patrol line, not handed out at spawn.
2. **`sim.js`** — `loadLevel` snapshots `g.bonusLevelBase = g.bonusMax`; the
   dying branch restores `g.bonusMax = g.bonusLevelBase` before reload.
   Cross-level carry-forward is kept (clear L2 with the flask → L3 starts at
   maxHP 3 / bonusMax 1, verified); death undoes the level's own gift.

`stateHash` enumerates fields explicitly, so the new snapshot field is
hash-safe — replays unaffected. popcheck's `+` clauses (own pot, legend
types) are row-position-agnostic and pass unchanged.

## The scout (played as a player)

- **Desktop 1280×720, real keys:** honest L1 clear end-to-end — gate race,
  1.6 s dash past guard+dragon, chomper, plate, stairs → clear → L2. The L2
  anomaly above root-caused in code, then re-proved in the sim.
- **Phone 390×844, trusted CDP touch:** tap-to-start ✓, stick walk vx 2.6 ✓,
  JUMP held → vy −4.08, rose 88 px ✓, ⚔ KeyX keylog ✓, settle vx 0 ✓.
- The phone quick-tap JUMP miss (vy 0) was diagnosed as a **driver artifact**,
  not a game gap: a sub-frame tap ends before the sim's edge-triggered input
  sampling; a 130 ms hold jumps fine, and humans hold buttons. Ruled out.
- Zero pageerrors across every leg.

## The checks

- `popcheck` **415/415** (re-run after rebase onto `90c0977`), `popplay`
  **31/31**, `lint:pop` 0 errors (3 pre-existing DosShell warnings),
  `npm run build` ✓, `scoutcheck` **43/43**.
- Sim proof `verify-deathfarm.mjs` (scratch, driver-level) **4/4**: no
  auto-drink at spawn (maxHP 2, bonusMax 0) · flask at col 8 · death undoes
  the gift · cleared-level gift carries forward (L3 maxHP 3, bonusMax 1).
- popcheck's autopilot clears all 12 levels at zero deaths, so the
  death-restore path never fires there — the sim check covers it.

## Records

- `scripts/scout-log.json` — `PrinceOfPersia` key restored (round 39's
  erased entry noted in-place under the new key's note): last
  2026-12-27, found 1, issues `["#11802"]`.
- README Honest-gaps bullet written in the found-and-fixed closed form,
  "CLOSED by #11802" — same PR.

## Next in the queue

At wrap the board holds three fresh rotation scouts — #11818 (EMBERWOOD,
slot a), #11812 (FLOOR BOSS, slot e), #11810 (TIDY BOT, slot d) — the GRIND
CITY viaduct chain #11757, and the QA polish queue (#11795/#11779 HOMEBODY,
#11731 IRON RING, #11654 COMET DRIFT, #11633 TOYBOX GP, #11245 ZELDA).
Slot b's next fire picks via the warden's picker, unless a halt/steer/red
main arises first.

## Open questions

None filed this session. Standing (defaults standing — never wait on them):

- #11607 — GRIND CITY viaduct-park recording line (waiting-jon; default
  keep building — #11757 is the confirmed carrier)
- #11399 — Zelda: Aquamentus before the Triforce counts? (waiting-jon;
  default keep optional)

Fold check: the newest park at wrap was lane e's SSX scout r34 report
(#11793, PR #11801) — read whole; no new open questions, standing set
identical.

DEPTH: lane=b work=#11802 peak=81751 compactions=5
