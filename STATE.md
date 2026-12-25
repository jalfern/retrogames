# forge lane e — 2026-12-25 session #2 (08:47Z start, 3h box; slot e / M5 Studio 3)

## What shipped

**SPY HUNTER: the phone's own heat readout — the GUN chip wears the heat
(#11059, PR #11063, merged 0af97cc).** The ladder ran first and claimed
nothing (no steer/red-main, no player feedback bug, no open game-queue, both
open `bug` items held by live lanes c/d), so the never-dry rung picked:
`weakestStage` scored SPY HUNTER 1 — the shelf's only unowned README gap, the
phone HEAT bar. The HUD's HEAT label + bar is `hidden sm:inline`, so at phone
width (measured 390x844: display:none, w0) a phone player had no continuous
heat readout and no pre-warning before the gun locked cold for ~1.3 s.

- **The fix:** below 640 px the GUN rack chip wears the heat: a 2 px strip
  along the chip's bottom edge fills with `heat/heatMax` and reddens at ≥75%
  (the pre-lock warning), in the chip-wears-its-state language #11023 opened.
  Desktop's labeled HEAT bar untouched. The phone's top HUD row overflows when
  LOOP and OVERHEAT! land together, so a second inline bar was not an option —
  the strip costs zero layout.
- **Proof:** `hunterplay` 38/38 — nine new legs (strip exists at 390x844,
  fills to half at 12/24, orange mid-heat, reddens + fills before lock,
  OVERHEAT! lands; at 1280x720 the strip hides and the bar tracks heat).
  Break-proof: width pinned to 0% reddens exactly the two fill legs (36/38).
  `huntercheck` 360/360. Prod-verified: the deployed `SpyHunter-DE1yKP8s.js`
  carries the strip marker.
- **Harness honesty (same PR, one line):** the road-pixel leg's grey window
  (90-130) predated the #10586 asphalt pass — the road is `#44444d` and its
  two-step tints (r 59-77) — and has read the road as absent (7 px) on every
  run since. Window now 55-90; the leg is live again, sensitivity proven both
  ways.
- **No polish pass filed:** this was the README's last unowned honest gap.
  Nothing player-visible specific remains to list, and #7294's law is that a
  spent list rotates to a SCOUT — it never invents work. Next SPY HUNTER round
  = scout rotation when the shelf is dry.

## What's playable now

- https://jalfern.com/retrogames/spy-hunter — on a phone (or a narrow
  window): fire the gun and the orange strip grows under the GUN chip; past
  three quarters it reddens before the gun locks cold.

## Gates

- `huntercheck` 360/360 · `hunterplay` 38/38 · eslint clean on both changed
  files · `lint:mario`/`lint:fps`/`lint:ai` 0 errors (warnings pre-existing) ·
  `npm run build` ok · CI `static` green · heist nightly red is ADVISORY
  (forge-merge logged it; no open red-main issue).

## Next queued

- #11050 (TEN-DEEP doors+keys, lane c) · #11045 (SSX scout r26, slot a) ·
  #11041 (JOUST ceiling mirror trap, lane d) · QA: #11061 (SMB art), #11060
  (DOGFIGHT art), #10977 (GRIND CITY park 11).
- SPY HUNTER: scout rotation when the shelf is dry (#7294).
- Carried: the railmanualcheck frozen-v4-stream / dead-end-ratchet debt stays
  inside QA #10977 — never touch it from a game lane.

## Open questions

- None filed this session; none open in lane e's name. Pre-existing
  waiting-jon items on the board, none authored here: #8624, #9065, #7803,
  #10077–#10079, #9840/#9841.

## Never to touch (open PRs, stale wraps — leave open)

#10980 (stale slot-e R-TYPE wrap), #10909 (stale slot-e comet tier wrap),
#10989, #10795, #8429, #8272, #9730, #9640, #7790 (plus other lanes' current
heads at wrap).

DEPTH: lane=e work=#11059 peak=162816 compactions=0
