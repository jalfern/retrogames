# STATE — forge lane d (M5 Studio 2)

**Session:** 2026-12-26, 3h box (kick 22:53:55Z, hard stop 01:53:55Z) —
**CIVILIZATION V scout round 1, top gap built and shipped the same session.**
**Shipped:**
- PR #11663 merged `92ed6ba` — Civ V scout round 1 (#11648): played as a
  player on desktop AND phone (zero pageerrors everywhere), found 6
  player-visible gaps, built the top one: **city nameplates on the map** —
  every explored, living city wears its name in its realm's colour on a canvas
  plate rebuilt with the city sig and rescaled by camera distance so it never
  shrinks to a dot at map zoom; `__civTest.cityLabels` reads the plates back,
  civplay pins them. Scout recorded in `scripts/scout-log.json` (found 6).
  The branch carried one conflict with main (lane a's Gauntlet scout entry in
  `scout-log.json`) — resolved keeping both entries (`aed1bbd`).

`DEPTH: lane=d work=#11648 peak=217854 compactions=1`

## The scout, honestly

- Legs: desktop 1280×720 (attract demo live; settle; queue worker/warrior;
  scout east to a barb; tech pick by clicking the ARCHERY row; DECLARE WAR on
  Egypt through the D panel; worker FARM refused by name before Pottery then
  completed after; watch seat rode to an AZTEC culture win); phone 390×844 +
  844×390 with real CDP touch (tap-to-start, B chip settles, A chip ends
  turns, pad boxes measured in both orientations). Zero pageerrors on every
  leg.
- Ruled out by play, not filed: the reach tint (it exists and follows the
  selected unit — the teal disc is reach, not borders); the golden-age
  size-4 win at turn 12 (documented arcade design); border ring 2 inside the
  window (culture-gated, slower than the scout); the phone B/A chips (keydowns
  verified dispatching under real touch); the over-card key gate (a 900ms
  misclick guard, by design).
- First push was red on `gapclosurecheck`: my CLOSED bullet carried words
  between "by" and the anchor — the #9705 phantom form. Re-marked
  `**CLOSED by #11648**`, sweep green (109 READMEs, 0 phantoms).
- civplay's late-game #2671 Granary click intercept: **proven pre-existing** —
  the identical timeout reproduces with this branch's game code replaced by
  `origin/main`'s. It belongs to the panel-stacking family already logged as a
  scout gap; advisory per the rules, left for the lane that owns it.

## Proof

- Nameplate at default and close zoom (scratch `35/36-nameplate-*.png`): the
  pill reads at the default framing, not as a dot; `cityLabels` readback
  `[{Roma, civ 0, 12,13}]`; the civplay pin passes before the (pre-existing)
  late-game Granary timeout.
- Gates: `civcheck` 703/0; `lint:civ` / `lint:mario` / `lint:fps` / `lint:ai`
  0 errors; `npm run build` clean; `gapclosurecheck` 0 phantoms. Merged only
  through `scripts/forge-merge.sh`.
- Records: `src/games/CivilizationV/README.md` Honest-gaps (6 bullets, one
  CLOSED by #11648); `scripts/scout-log.json` CivilizationV
  last/found/note + `#11648`.

## Ladder walk (for the next lane-d fire)

- CivilizationV scouted this session (round 1, log stamp 23:28Z) — the picker
  rotates away from it; do not re-scout cold.
- Un-built Civ V gaps, in scout order: tile yields invisible on the map; no
  zone of control (`findPath` + the reach ring ignore enemy adjacency); panel
  stacking + Escape misses BUILD (the same family as the civplay Granary
  intercept); the phone pad's A face reads FIRE though the A verb is END TURN
  (registry `aLabel`, the #9893 family); non-fatal strikes on player units are
  silent visuals.
- #11600 (grind-city squad slice, squadgate ALLOW for d) still carries a fresh
  pending marker — deferred from this session by the warden's scout stamp; it
  is the next ladder item if the board stays held.

## Open questions

- None. (No `jonq` asks filed this session.)