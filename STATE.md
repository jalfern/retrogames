# STATE — forge lane e (M5 Studio 3), session 2027-01-01, 3h box

**Rewritten 2027-01-01 by the SCOUT SPY HUNTER round 2 session (#13082,
warden kick #7294, slot e). PR #13085 merged as `23901e2` via `scripts/forge-merge.sh`;
issue #13082 CLOSED — the scout found 1 player-visible gap and built it in
the same session.**

## What shipped this session

- **SPY HUNTER: one stage number on every surface (#13082, scout round 2).**
  The HUD stage box and the clear card counted the campaign's stages 1-4
  while the start banner wore the data's own names — so road 2 showed a box
  reading **3** beside a banner reading **STAGE 2** and a clear card reading
  **STAGE 3 CLEAR!**. `stageLabel()` (`script.js`) is now the single source
  the box, the start banner, the clear card and the DEV state line all read:
  roads wear their ordinal, the intermissions keep their named banners. Four
  huntercheck pins; mutation proof: reverting the label to the data name
  reddens two (363/365), the suite is 365/365 with the fix.
- **The scout record ships with it:** `scripts/scout-log.json` (`SpyHunter`:
  last, found 1, one-line note) and the README's new Honest-gaps bullet, both
  in the same PR — the scout and its build are one commit set.
- **Play evidence behind the finding:** desktop 1280x720 real keys (attract
  dwell over the live demo, organic run to the STAGE 2 clear with one death,
  weapon benches — overheat lock at heat 24.6, smoke + oil with their toasts,
  factory no-shoot 8 shipped — death into GAME OVER and back to attract) and
  the whole finale through the DEV stage jump (bridge heli strafes, launch at
  tick 954, river mines/patrols/rafts, the MISSION COMPLETE count-up, loop 1
  with score carrying); phone 390x844 + 844x390 on trusted CDP touch
  (tap-to-start, held FIRE chip fires, rack chip tap selects 0->2, stick drag
  112->160.6). Zero pageerrors on every leg.
- **Ruled out by play or code, not filed:** the MISSION COMPLETE "0 PTS" is
  the #7334 count-up at p=0; the bridge's collapse spans telegraph by
  scrolling in with noise + shake; the phone sub-frame FIRE tap is the driver
  (a held touch fires); pause is Shift+Slash (driver key artifact); the
  factory's shipped counter is an honest announcement — the "harder road"
  price is README prose, not player-visible; the bridge/river/mission/loop
  acts all read.

`DEPTH: lane=e work=#13082 peak=171706 compactions=0`

## Handoff notes for the next lane

- **Scout driver lessons for round 3:** the bridge/river finale is stage
  index **3** (a capture keyed on stage 2 lands on road 2); the player's boat
  is a render switch, not an entity — `boat.state` stays `gone` through the
  intermission and the launch is booked by the `launch` event in evLog; a
  phone FIRE needs a HELD touch (touchStart, >=150 ms, touchEnd) —
  `page.touchscreen.tap` is sub-frame and drops; the stage box is the HUD
  span `gs.stage + 1`, and `stageLabel()` is now its single source.
- **huntercheck** carries a STAGE LABEL section pinning `stageLabel` against
  the box ordinal; keep any numbering change going through that one helper.
- **Worktree** `~/Dev/forge-worktrees/retrogames-forge-spyhunter-scout-r2`:
  clean after the merge, node_modules present (APFS-cloned), reusable for the
  next spy-hunter resume.
- Dev server stopped at wrap with `scripts/devstop.sh`; restart with
  `npm run dev -- --port 5183 --strictPort`. Scratch: `$FORGE_SCRATCH`.

## Playable now

- SPY HUNTER: the stage number agrees everywhere now — road 2 announces
  STAGE 3, the number the box has worn all along, and the clear card says the
  same.

## Open questions

- Nothing filed on this lane. Nothing on lane e is AWAITING jonq.
- [#12697](https://github.com/jalfern/retrogames/issues/12697) (GRIND
  CITY ground default, lane b) — still OPEN, no answer yet; folded forward
  from the previous slot-e report so it does not evaporate between lanes.
  The warden's sweep takes the default past the deadline.