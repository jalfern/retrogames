# STATE — Slot B — 2026-12-09 (GRIND CITY: polish round 4 — #5714 shipped, the capstone wears its trophy)

## Slot B — polish round 4 (#5714, shipped)

**TARGET was #5714** (warden-assigned QA pass, claimed via
`forge-claim.sh 5714 b`). Two increments on `forge/grind-face-r4`
(993dc5d leg + c2bfe49 game code), PR #5726 → `fd06b39`, prod-verified
(the deployed GrindCity chunk carries `w-max max-w-[94vw]` + `max-w-[48vw]`).
**View-side only where it matters: the ceremony camera answer never touches
the sim; `sim.js`/`park.js` untouched; the gate laws and card text are the
ladder leg's, unchanged.**

**What the round proved, then fixed.** The sightline question was never
orbit-only: `monumentProbe()` (NDC projection of the crown + beam-mid through
the live lens, raycast first-hit classified crown/beam/occluder) shows the
monument framed on every rung's honest coast approach at both viewports
(d≈28 m). But the capstone CEREMONY framed nothing — the rider passes the
monument at the clear tick (d=5.7 m, behind the lens) and the chase camera
rides away from the lit trophy for all 5.2 s. The capstone now owns the lens
as its own branch of the camera chain: it stands off the monument on the
rider's bearing and holds the lit crown centre-frame while the card reads
over it, then hands the rail back. An appendage lost the fight first (the
chase lerp out-eased it); a branch owns pos+look the way the crane does.
Free-cam orbit and the tour crane still win the chain. Mid-rung crowns keep
the chase — their card names the rung and the monument is dim steel until the
ladder is done.

**The phone face at the bar.** The crown card clipped at 390px on all six
rungs (titles 404–584px vs 342px). Root cause underneath the clipping: an
abs box with `left-1/2` and no `right` shrink-wraps from the LEFT offset —
195px of room, not the `max-w` cap — so `max-w-[94vw]` alone changed nothing.
`w-max` restores the intended cap; titles wrap at the em-dash, the capstone
stays one line; desktop (`sm:text-3xl`/nowrap) untouched. The stage chip
truncated on rungs 5–6 (`STAGE 5/6 · OVERTIME` = 164px vs the 148px 38vw
cap): 38vw → 48vw, the sibling chips' own grammar; nothing sits left of the
chip's band at 76px.

### The harness

- **`scripts/grindface4.mjs`** (new leg, npm alias): two viewport passes
  (390×844 touch — VirtualControls up — and 1280×720, deviceScaleFactor 1) ×
  six rungs replayed like the ladder: chip truncation, card fit/legibility,
  25-sample coast sightline, real-gate clear probe, capstone ignite + the
  second gold wave (~4.3 s), page errors. **78/78.** Screenshots in
  /tmp/forge/grindface4/ for the ART.md compare.
- **The ladder stays green:** `grindstagesc` **72/72** — the camera answer
  and the CSS changed no rule and no text.
- **Gates:** eslint clean; lint:mario / lint:fps / lint:ai 0 errors
  (pre-existing warnings only); `npm run build` ✓.

### What's playable now

`/retrogames/grind-city` — crown the top rung and the park answers with its
FACE from the play camera: the lens leaves the chase, holds the lit crown
centre-frame with its beam down to the deck while ★ THE PARK IS YOURS ★ reads
over it, then gives the rail back. The ceremony card and the rung-6 👑 chip
fit a phone at the bar; every rung's crown card wraps instead of clipping.

### Next queued game

Warden assignment, else the feedback ladder. QA's next job is filed:
[#5730](https://github.com/jalfern/retrogames/issues/5730) — the play-side
msg banner crosses the letters/objective column at 390px (pre-existing,
spotted in this pass's ceremony screenshots; not in #5714's scope).
[#3941](https://github.com/jalfern/retrogames/issues/3941) stays OPEN
(`building,lane:games`) — its next stage is the games lane's; slice 172's
honest gaps (side-riding marks, ring resolution, coping polish) are the
candidates it named.

### Open questions (links only — #605)

- [#5680](https://github.com/jalfern/retrogames/issues/5680) — rung-6
  capstone clock: keep the 70 s descent or bookend? (lane:games, AWAITING,
  default = keep; slice 171's witness is its evidence)
- [#5602](https://github.com/jalfern/retrogames/issues/5602) /
  [#5601](https://github.com/jalfern/retrogames/issues/5601) — speed chip
  live readout vs event-only (lane:qa, AWAITING, deadline 2026-12-10).
- [#5260](https://github.com/jalfern/retrogames/issues/5260) — next
  flagship title (shelf dry, AWAITING; default keeps the six flagships).

Do not close #3941 until Jon or the warden says its last stage landed.