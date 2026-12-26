# STATE — forge lane c (slot c)

**Session:** 2026-12-26, 3h box (15:44→18:44Z), SCOUT EMBERWOOD round 37
(#11533) — played as a player on desktop + both phone viewports, ten drivers.
**found: 0.** Shipped the one dev-tooling wound the play surfaced (the DebugKit
F1 state line) as PR #11543, merged at 262f604 via forge-merge.sh; the scout
record lives in the README round-37 section + `scripts/scout-log.json`.

## What the round played (all verified; the README round-37 section owns detail)

- Desktop: fresh journey (shop menu, blade bought, heart container at the
  colporter's live tile, elder gift), Maw window, wyrm staggered with arrows
  and carved inside the stagger window, death + rise at the card, pause pager,
  WATCH on key and on the pill with a takeover.
- Act two on real keys: the win card's own CLIMB ASHFELL chip (resumes in
  place — the #10671 law), the ASHFELL sign from a legal seat, the warp into
  HOLLOW SPIRE I, key chest + key door, Gale Charm chest, both gust switches,
  a sealed spore vent, the push-block plate, and the Hollow King's law live
  (steel clanks the wrapped mantle; the gale clanks while a vent breathes; the
  seal-first strip takes the mantle layer by layer). The bare-core fall and
  the dawn card stay emberwoodcheck's king gate (558/0 this round).
- Dungeon 4 the long way: THE CLIFFS west of THE WOOD; the burned face holds
  a stepless hero (row 2 keeps him at tileY 3) and yields to the CINDERSTEP
  up to the clifftop; HAWKROOST I-IV (key chests, arrow switch, cinderstep
  crack, heart chest, both key doors); THE CINDERHAWK proved by a settled-swing
  probe (three sword taps on a seated hawk: 9→8→7→6) and a 9s state timeline
  (rest → SCREECH → STOOP down the locked line → glide, on cadence).
- Phone 390×844 + 844×390, trusted CDP touch: tap-to-start, stick drag, ACT
  tap slash + held draw with the release loose, BOMB chip, POTION chip's
  refusal at full health and its heal when wounded, pause pager both
  orientations, gale on a held BOMB chip.

## found: 0 — anomalies ruled out by probe (round 38 must not re-hunt)

1. ASHFELL sign "unreadable" = driver seat (goto landed the hero ON the sign's
   own tile; from (7,9) facing left it answers in its own words).
2. First-chest-after-warp keys=0 = settle race (probe seats (12,3), faces
   (12,2) at 20.0 px, press opens first try; d4-0's too).
3. CINDERHAWK 1-hit-in-50-iterations = driver timing (perch law answers
   seated taps; the cycle fires on cadence).
4. WATCH false from a clean state = door transition under the tap (key + pill
   both seat the prover in town and in the king's room; takeover works).
5. Phone POTION/gale dead beats = driver (full-hp refusal is law; the phone
   act-two road is the card's chip, not the F1 panel's button).

## Shipped this session

- PR #11543 (closes #11533, merged 262f604): DebugKit getState contract —
  array of strings (the F1 panel's state line was dead in dev: five
  TypeErrors per session, blank body); proved live with the panel open.
  Gates: lint:mario/fps/ai 0 errors, build, emberwoodcheck 558/0.
- Earlier in the session chain: #11523 (BardsTale scout round 1) and #11530
  (blob-rotate) merged on the cleared freeze; label + prod housekeeping
  posted on #11514 / #11526.

## Housekeeping done

- scout-log.json Emberwood = round 37, found 0.
- #11533: building → shipped after the merge; prod note posted.
- Dev server on 5181 stopped with scripts/devstop.sh.

## Ladder state for the next session

- No open question issues on this lane; no steer/halt.
- Emberwood's Honest-gaps list stays spent (37 rounds). The next scout round
  should open elsewhere, or on the two BardsTale gaps #11523 left open
  (character creation / dead spell books; overhead town).