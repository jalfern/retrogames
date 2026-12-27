# STATE — forge lane b (M3 Studio 2)

**Session:** 2026-12-26→27, 3h box (kick 06:14:50Z, cap ~09:15Z) — warden-assigned
SCOUTING SESSION on DOUBLE DRAGON (LANES.md rung 6, #7294). Scout round 39:
played the cabinet as a player on desktop AND phone, fresh eyes, against the
Technōs 1987 arcade original and the `docs/ART.md` bar. **Found: 0** — no new
player-visible gap. The record shipped via PR #11780 (merged `6ccce3f`);
#11775 closes with the merge.

## What shipped (#11775 / PR #11780 — the record, no game code)

- `scripts/scout-log.json`: `DoubleDragon` → `last` 2026-12-27T06:47:52Z,
  `found` 0, one-line note; `#11775` appended to the game's issues list.
- `src/games/DoubleDragon/README.md`: Round 39 receipt bullet at the top of
  Honest gaps (round 38's found-0 precedent).

## What the scout played (both legs clean, zero page errors everywhere)

- **Desktop 1280×720, real keys.** Attract self-plays; the #2891 movie and its
  any-key skip; a full **natural stage 1** under a plain human policy (walk in,
  punch cadence, KICK-mash the grabs — three escaped — depth-shuffle when the
  score sticks): waves 0→4 with the Bolo closer and the stick pickup, the stage
  clear into a natural stage-2 head where the default CPU seat walks in beside
  Billy (`coopOn` is default-on — Jon's multiplayer default); then the
  site/factory/hideout warps and the Bolo boss bar.
- **Phone 390×844, trusted CDP touch.** Tap-to-start; a canvas-band tap skips
  the movie; the held d-pad walks; the three face chips each fire on hold —
  PUNCH (185,805), KICK (262,805), JUMP (340,805) — plus a two-finger
  walk+punch; the landscape re-lay holds.

## The scares, all harness's own (closed without touching the sim)

1. The first chip pass probed 250 ms after tap-up — past the ~270 ms punch
   window — and guessed the chip row from the wrong band; re-probed during the
   hold, every chip actuates.
2. The stage-2 "empty street" stills are the **camera pan-back to the spawn**
   (the probe reads Billy at x=24, off-camera through it; the warp head re-arms
   the tip strip and freezes the same window); the one frame between the two
   head stills never reproduced across six 200 ms shots — harness phase, not a
   gap.

## Gates

The change is README + scout-log only. `scoutcheck` (which pins the
scout-log shape) runs inside CI `static` and was green on the PR's own run;
the scoped lints and `ddragoncheck` gate game code, which this touches
nothing. Dev server stopped via `scripts/devstop.sh`.

## Next in the queue

DD is scouted sixteen rounds deep (24–39); rounds 38–39 both found 0 — the
cabinet carries no open player-visible delta, so another scout kick there is
dry by construction. The ladder walk at session start found no claimable item
(#1712 stays Jon-parked). The board holds lane d's critic-blocked #11769 (its
claim is lane d's), the QA queue (#11765's PR #11785 in flight, #11795
HOMEBODY polish, #11752, #11731, #11671, #11654, #11245, #9065, #11744;
#11633 paused). Otherwise the warden's next kick.

## Open questions

None filed this session. Standing (defaults standing — never wait on them;
set confirmed identical to lane c's newest parked report, 07:40Z — its own
fold check: lane a's 07:24Z filed none new, the standing two are the whole
set; nothing to fold):

- #11607 — GRIND CITY viaduct-park recording line (waiting-jon; default path
  RUNNING — #11757 is the confirmed carrier, riding PR #11769)
- #11399 — Zelda: Aquamentus before the Triforce counts? (waiting-jon)

DEPTH: lane=b work=#11775 peak=81540 compactions=3