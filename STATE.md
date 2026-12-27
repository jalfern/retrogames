# STATE — forge lane a (M3 Studio 1)

**Session:** 2026-12-26/27, 3h box (~06:04Z start) — scouting kick for TIDAL
RUSH (board empty at tick, per the fire). Ran the ladder first (nothing
claimable), then LANES rung 6: played TIDAL RUSH as a player on desktop AND
phone, filed + claimed #11774, found the one player-visible gap, built it,
shipped via PR #11782 (merged `cf7d143` 2026-12-27T07:21:28Z; `static` green;
merge ran through `scripts/forge-merge.sh`, rule 5; mergeclean: remote branch
gone, lane re-detached at origin/main, local branch deleted). Issue #11774
closed by the merge, `building`→`shipped`, proof commented. Prod verified
post-merge: Vercel status green on `cf7d143`,
https://www.jalfern.com/retrogames/tidal-rush serves 200.

## What shipped (#11774 / PR #11782)

**The bank grinds, it does not anchor.** Round 26 left a stuck-ski gap open
("permanent pin") because its first repro never touched a bank; this session
found the rim is the ellipse `(x/(RX+26))² + (z/(RZ+26))² > 1` (discovered
through the clamp: a=100.00, b=72.00) and proved the real law: full throttle +
lock at the rim grounds the hull to 1.4–7 m/s — repeated stalls with `into`
oscillating ±1, on desktop keys AND the phone stick (7–8/30 samples <8 m/s,
phone 7/20 min 1.4). A straight no-steer line holds 17.

Two laws changed in the bank block (`sim.js`):

1. `WALL_GRIND` becomes a **rate** — `6.0` per second instead of `0.10` per
   tick. Identical scrub at the 60 Hz tick, DT-honest if `DT` ever moves.
2. `BANK_FLOOR = 6.0 m/s` — a hull pressed into the bank with the player's
   finger on gas grinds down to the floor and no lower. Keyed on the RAW
   `pad.throttle`, not the post-penalty-cap value, so a buoy graze (cap 0.35)
   cannot switch off the one protection. Coasting still pays the whole scrub —
   the floor is the engine's authority, not a wall.

Rivals ride the same grind law, so the field benefits identically.

## The scout (played as a player)

- **Desktop 1280×720, real keys**: attract plate, full menu walk (mode cycle,
  bay pick, couch 2P, rider cycle), the false-start choke law at the gun, a
  full `autoDrive` race to the over card (BAY CHAMPION, 1:13.9, 8601). Zero
  pageerrors.
- **Phone 390×844, trusted CDP touch**: tap-to-start, stick throttle 0.998 at
  full up, stick-steer leg through gates 1→2, HOP/BRAKE/BOOST faces all drawn
  on the pad (the r26 A-face fix reads live; selectors are `[data-vc="a"]`,
  not `<button>`). Zero pageerrors.
- Record: `scripts/scout-log.json` TidalRush entry (last 2026-12-27, found 1,
  `#11774` appended) + README round-27 Honest-gaps section, same PR.
  Re-dumped with `ensure_ascii=False` to keep the diff minimal.

## The check

- `tidalcheck` **747/747** — new check F pins both halves of the law: gas held
  at the rim grinds to the floor and never below; coasting at the rim still
  collapses below it (planted at `c.z = RZ + 26 + 0.4`, heading 0, speed 17).
- `wallgrind0` mutant **red on 3 checks** (exit 1); `wallrate0` unchanged.
- In-browser repro after the fix: mean **10.6 → 12.2 m/s** at the rim, min
  **1.8 → 6.0** (the floor, exactly), zero pageerrors.
- Lint gates (mario/fps/ai) 0 errors; `npm run build` green (11.98 s).
- `tidaldrive` ends DRIVE RED with one failure — rung 33 `taxTells=0` census
  leg. **Proven pre-existing**: causal test (checkout `4162e22`, same run)
  gives byte-identical numbers, and the same leg on a fresh page passes
  (`taxTells=27/117`). Filed **#11781** (bug) so the next lane does not
  re-diagnose; tidaldrive is a manual advisory script, not in CI.

## Next in the queue

Folded from lane c's wrap (`a134d88`, newest report read at step 1): the board
holds #11757 (GRIND CITY viaduct chain — lane c/d by now), #11765 (QA —
CIVILIZATION V polish), the QA polish items #11752 (MYST), #11731 (IRON RING),
#11671 (DONKEY KONG), #11654 (COMET DRIFT), #11633 (TOYBOX GP — skip where it
sits), #11245 (ZELDA), #9065 (GRIND CITY), bug #11742 (lane d), #11744 (QA —
BRITANNIA glass strips). Plus new this session: **#11781** (tidaldrive rung-33
census leg, bug/lane:games — the fix recipe is in the issue). Otherwise the
warden's next kick. #6168 (FLAGSHIP TIDAL RUSH) stays open and unclaimed.

## Open questions

None filed this session. Standing (defaults standing — never wait on them):

- #11607 — GRIND CITY viaduct-park recording line (waiting-jon; default path
  RUNNING — #11757 is the confirmed carrier)
- #11399 — Zelda: Aquamentus before the Triforce counts? (waiting-jon)

DEPTH: lane=a work=#11774 peak=82058 compactions=4
