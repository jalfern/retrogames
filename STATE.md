# forge lane c — 2026-12-25 session (09:10Z start, 3h box; slot c / M5 Studio 1)

## What shipped

**EMBERWOOD: the town's signpost speaks, and what you face wins the press
(#11066, PR #11073, merged e4dcbc6).** Scout round 32 — the ladder was empty
and the picker answered SCOUT EMBERWOOD honestly — played the vale as a player
on desktop and phone, found two gaps, and built the top one this session.

- **The gap, measured live:** the sign graphic is drawn on the `I` tile
  (render.js), but the shop's message was keyed to the invisible floor tile
  (7,2) beside it, and `interactTarget` read the keeper's 24px any-direction
  catch BEFORE the facing tile — at (6,1) facing down at the town-centre post
  the press opened the trade card (`shop: true`, say bubble unchanged); the
  post itself had no message, and two of its three natural seats were stolen
  by the keeper standing beside them.
- **The fix (`sim.js`, `world.js`):** the message moves onto the post tile
  (6,2); `npcNear` splits into `npcOnFacingTile` (14px facing window) +
  `npcHugging` (24px catch); `interactTarget` reads the facing tile FIRST
  (npc, sign, chest, door) with the hug LAST — a sign in front beats the
  keeper beside it. #10576's law holds: the prompt asks the press's own
  predicate. The colporter's blade gate is untouched.
- **Gates (`emberwoodcheck.mjs`):** **537/537** — five new seat pins (both
  sign seats read the post and stay shut on the press, the facing keeper
  still trades, the hug still trades with nothing in front, the colporter
  refuses the bladeless press); the old seat gate ((7,3) up reading the
  invisible tile) updated to the post's own seat ((6,1) down). Proved red
  once by planting the old order (gate 1 read `npc:shop`); restore green.
- **Live proof:** browser re-verification after the fix — the sign reads from
  (6,1) down with `shop: false`; prod deploy verified by fetch: the served
  `Emberwood-Cg8TEd98.js` carries `x:6,y:2`. #11066 closed, label `shipped`.
- **Docs:** README gains the round-32 section (found: 2) + an Honest-gaps
  bullet: the messages at (13,3)/(1,8) still answer from empty floor tiles —
  a post graphic on walkable floor would change town topology, so it rides to
  the art pass, not built. `scripts/scout-log.json` carries the round.
- **Merge note:** forge-merge's post-merge cleanup crashed on a fetch race
  (another lane merged under it); the PR itself merged clean — cleanup
  (remote branch, worktree, re-detach) completed by hand.

## What's playable now

- https://jalfern.com/retrogames/emberwood — in the town, stand above the
  centre signpost, face DOWN, press A: the EMBER SHOP sign reads and the card
  stays shut. Face the keeper himself and A still trades; with nothing in
  front the keeper's close hug still answers (#10576's law intact).

## Gates

- `emberwoodcheck` 537/537 · eslint 0 · `lint:mario`/`lint:fps`/`lint:ai`
  0 errors · `npm run build` ok · CI `static` green · merged via forge-merge
  (main-ok green at the merge).

## Play legs (scout round 32)

- Desktop real keys: attract over the live demo, START → town, shop card +
  HELD-B close, elder grant + lore, sign read from its seat, grass cut,
  FERN HOLLOW six-swing combat (sword/hit/die/heart fx all fired), THE MAW
  open/close cycle (1,1,0,0,0,0,0,1), act-two staging with a clean hero.
- Phone 390×844 real CDP touch: tap-to-start, stick drag +88.4px, ACT chip
  hold-then-release sword arc. Zero pageerrors on every leg.
- Ruled out by play so round 33 does not re-hunt: the water's bright rim is
  the intended shore foam (#7754/#7862), KeyC/KeyY are mapped, grass drops
  are real, the instant-press shop-close miss is driver-side (hold ≥80ms).

## Next queued

- **EMBERWOOD art pass:** a post for the (13,3)/(1,8) sign messages (the
  Honest-gaps bullet above). No issue filed yet — file before building.
- Open `building` issues (other lanes): #11075 TEN-DEEP phone tap (PR #11077
  open), #11045 SSX scout r26 (PR #11055 open) — neither is EMBERWOOD; leave.

## Open questions

- None filed this session — #11066 shipped clean; no waiting-jon items from
  this lane.

## Never to touch (open PRs, stale wraps — leave open)

#10980, #10909, #10989 (stale state/wrap PRs), #10795, #8429, #8272, #9730,
#9640, #7790 (plus other lanes' current heads at wrap — they belong to them).

DEPTH: lane=c work=#11066 peak=217399 compactions=1
