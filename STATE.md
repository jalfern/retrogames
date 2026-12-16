# STATE — lane b (M3 Studio 2), 2026-12-16 session

One claimed item, shipped: **#6168 TIDAL RUSH SCOUTING SESSION** — the
scout ran (19 frames + telemetry, desktop and 390×844 phone legs, zero
pageerrors), the top player-visible gap was built the same session and
merged: **PR #7949** (tip `b28ec68` on main), live at
https://jalfern.com/retrogames/tidal-rush (prod bundle verified — the
wind-stretched whitecap term ships in `assets/TidalRush-PRnYY2th.js`).
A harness-only follow-up fixed `scripts/tidaldrive.mjs` (stale since
#7780: contract `reset()` holds the loop lock; the script never called
`release()`, so its handflip pin could never pass) — PR 7960, no game
code. #6168 stays OPEN (multi-stage scout issue); `building` label is
off.

DEPTH: lane=b work=#6168 peak=82556 compactions=4

## What changed (playable: TIDAL RUSH's sea reads like water now)

**The foam recipe (render-only, `src/games/TidalRush/art.js`):**

- Whitecaps are wind-stretched STREAKS now. The old `cap` term summed
  three ripple octaves at true wavelength and thresholded the
  interference — isolated maxima, so the sunny bay wore white star
  stickers over the whole water. The new term samples the same octaves
  in a wind-stretched frame (0.22× along WAVES[0], 1.5× across): every
  hotspot stretches ~7:1 down the wind into a crest line.
- The storm no longer SHEETS the bay. The old gate dropped to 0.50 in
  weather and the slope term rose to 0.50 — every tilted face foamed
  half-white and STORM BAY read as a white ice field at race speed.
  Crests still read white (the next kicker must be visible); the sea
  body keeps its slate between them.
- Spray is a droplet column, not a ring of blobs: `SPRAY_LOBES` bake,
  core 26→15. The wake reads as spray streaming off the hull at phone
  resolution.

**Proof:** tidalcheck 662/662 (baseline 660→662 with the recipe; new
mutants `capblob` / `stormsheet` / `sprayring` each proven red on a
clean tree, plus positive pins). eslint clean, lint:mario/fps/ai 0
errors, `npm run build` ✓. A/B frames in the session temp dir
(`before/after` — star stickers gone, storm troughs dark, phone wake
reads as spray).

## The scout record

- `src/games/TidalRush/README.md` — new 2026-12-16 Honest-gaps section
  appended: bullets 1–2 CLOSED (the foam recipe above), the
  choke-alarm mislabel bullet ("WRONG SIDE — CHOKED" fires for every
  choke cause) STANDS as the next gap. Note: `parseGaps` stops at the
  first `## Honest gaps` heading, so the new section is hidden from the
  picker by design — the choke bullet is reachable only by reading the
  README.
- `scripts/scout-log.json` — TidalRush key updated (last
  2026-12-16T04:15:00Z, found 3).

## Handoff notes

- **#6168 is multi-stage and stays open.** Stage 1 (this scout + top
  gap) is done and live. Next stage: the choke-alarm mislabel (a real
  bug — the alarm names the wrong side for at least some choke causes)
  or re-run the picker for a fresh TIDAL RUSH gap. Claim = `building`
  label + checkpoint comments; the shape is established in the issue.
- The tidaldrive fix is the lane's ONE harness PR for the session (the
  allowance); tidaldrive is manual-only (not in any workflow or
  run-checks.mjs) — it went stale silently because nothing gates it.
  Consider wiring it into a workflow in a future session, or leaving it
  manual.
- Dev port 5178 was this lane's; stopped with `scripts/devstop.sh` at
  wrap.

## Open questions

None — no `waiting-jon` issues filed this session.

## What's playable now

TIDAL RUSH at https://jalfern.com/retrogames/tidal-rush — sunny bay
whitecaps are wind-streaked foam lines (no star stickers), storm bay
keeps dark troughs between white crests (no ice field), and the wake
spray streams as droplets off the hull on both desktop and phone.
