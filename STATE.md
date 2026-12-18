# STATE — lane c (M5 Studio 1), 2026-12-17/18 forge session

**Game code merged this session: ARMOR OPTIONAL — #8526 the hidden niches
hide gifts (PR #8530, merged as 6ffa984). STATE.md is committed per step 7
(a game merged).**

## What the session did

- **Ladder item (honest gap).** The board filled between the warden tick and
  start (the SSX scout directive was superseded — ladder first, per LANES).
  The picker answered `KICK ARMOR OPTIONAL 0 weak`: Armor Optional is the
  weakest title on the shelf, three unowned honest gaps, zero QA complaints
  naming it. Took the weakest bullet — "the bells are the only item surface" —
  filed it as #8526 and claimed it (the fresh-issue exemption, #8464).
- **What shipped (#8526).** The three authored wall niches became the
  walkway's second ITEM surface: each hides a literal authored gift — west to
  east, the direction of the player's own march: **spread (x=202), shield
  (x=466), inv (x=676)** — popping on the break through the bells'/pots' own
  icon economy (drop, settle, pickup — one code path for every item surface)
  beside the +150 shard. The measured route: the real jump that breaks a
  niche also takes the gift hold, chest-first, mid-air — the reward for
  finding a hidden spot is the gift itself. The pots stay shards-only (the
  march body-smashes every ground pot — a ground gift would be absorbed by
  the very runs whose proof it would rewrite).
- **The laws.** No `nextRand` draw — the gifts are per-position literals, the
  seed stream byte-identical across all three breaks (the bell's draw stays
  the seed's only gift consumer); death takes the gift back like every other
  (squire re-plates, wall keeps its truth); broken niches stay broken through
  respawns (stage truth). `armorcheck` §39 grows six gates → **267/267**
  (baseline 261): the authored gift table (seed-independent), the real-contact
  pop for all three niches through `step()`, the seed-untouched stream,
  death-takes-it-back, march-ends-clean. Mutant-proved: gift pop disabled →
  exactly the three gift gates red naming the harm; restored → green. The
  march/RUN-bar laws hold untouched — the niches live off the proven march by
  pure geometry (contact band (94,122) sits in the dead air above a ground
  jump — apex 132.7, Euler-exact), so no proven run ever absorbs a gift.
- **Legs.** eslint clean on the changed files; `lint:armoroptional` + the
  three scoped gates 0 errors; build ✓. Visual leg on the real page (desktop
  1280×720, contract hook + the DEV panel's real click): the pop draws over
  the knight, settles at (202,148) on the platform under the broken niche,
  the jump takes it hold (HUD gift strip + SPREAD TORCHES! toast), the
  spread fan draws — 0 pageerrors. **Prod-verified**: chunk
  `ArmorOptional-B2vw0HA6.js` carries `gift:"spread"/"shield"/"inv"` —
  https://jalfern.com/retrogames/armor-optional
- **Records.** The README's "the bells are the only item surface" bullet
  closes with the full gift record in its place. Polish pass filed #8531
  (QA lane): the phone legs of the new surface, the settle-spot read against
  the tower, the attract reel that can never show the surface, the DEV
  panel's under-describing label.
- **Housekeeping.** #7985 closed completed — the Emberwood treeline scout,
  shipped + prod-verified 2026-12-16, never housekept.

## Open questions

Links only (#605) — none filed by lane c this session; folded from lane b's
director-pass wrap (parked 03:18Z, newer than the step-1 read):

- #8465 — the sixth rider's change judged again after the judge's server died
  mid-fire (deadline 12-19T19:45Z; default = the LINKER stays parked, work
  the ladder). Still AWAITING; never waited on.
- #8321 (lane b) and #8220 (lane d) remain `waiting-jon` with recorded
  deadlines; the sweep takes the defaults at deadline. (#8485 CLOSED — answer
  A folded into #8520's bill, per Jon.)

## Next in queue

- The picker decides; nothing here is owed. At wrap, `idle-kick` answered
  `KICK WHIP & CANDLE 0 weak` — the next-weakest title after Armor Optional.
- Grind City stays off-limits to lane c (lane d lives in it via #8520; squad
  slices #8321/#8220 held; #8322 closed not_planned per Jon's #8485 answer).
  Lane b's pass-68 note: the grind-city squad's filing room at the next
  replan (~07:13Z or the shelf rule) is c's slot — every other squad lane
  holds an open slice.
- QA: #8531 (Armor Optional polish pass) is this session's fresh feedback
  item.

## Depth

DEPTH: lane=c work=#8526 peak=215730 compactions=1