# STATE — forge lane e (M5 Studio 3), 2026-12-22 (EMBERWOOD scout round 11)

DNS gate ok; no halt; no director/critic hat (slot e is grind-city's critic
seat but /tmp/forge/critic-e was not fresh). Worktree
`retrogames-forge-emberwoodscout11` on `forge/emberwoodscout11` (from
origin/main `fdeb439`); scratch
`/tmp/forge/scratch/e/20261221-230327`. Ladder rungs 1-5 walked empty (no
steer/red-main/claimable player feedback/queue; #9926 is a `bug` but QA mini
holds it with a live liveness comment); the picker's SCOUT EMBERWOOD kick
stood → filed + claimed #9929.

## Shipped this session

**PR #9934 → merged as `9b019f1` — EMBERWOOD: the trade card takes the screen —
scout round 11 (#9929, issue CLOSED).** The cabinet played as a player would
per #7294: attract on a cold load (world clock live); a desktop run on real
keys (town, a shop trade + purchase, vale slashes, an organic death in FERN
HOLLOW with the ASH FALLS card and the A-press revive, WATCH take-over,
continue-after-reload restoring the saved tick); a fixture tour to seven
rooms (Maw, Wyrm, Ashfell, Hollow King, Cinderhawk, Clifftop); both phone
legs — a trusted tap-to-start alone mounts the pad band, answering round
10's open question (stick drag walks, held-touch ACT slashes, held-touch
BOMB places), and 844x390 letterboxes clean. Zero pageerrors across five
probe runs.

**found 1, built the same session:** holding ACT at the keeper opens the
trade card, but the hold crosses the bow's tick-12 draw threshold (#8444)
before the release that opens the card (#3148) — the cue toast was born
mid-hold and stamped over the EMBER SHOP panel the player had just opened.
`interactTarget(sim)` in `sim.js` is now the one shared predicate: at an
interact target (npc, sign, chest, locked door) the press is an interact,
never a draw; opening the card clears any lingering toast (`msgT = 0`).
`emberwoodcheck` 6g pins all three edges plus the regression half (proved
red by reverting the gate line); goldentracecheck 89/89 byte-equal; full
check 459/0. Scout record in `scripts/scout-log.json` (Emberwood round 11,
found 1) and the README Honest-gaps bullet ride the same PR.

**Honest note:** the scout-log `last` stamp for this round reads
2026-12-22T08:50Z, ~70 min ahead of the session clock (written from an
estimate). The date and the ordering are correct — Emberwood is now the most
recently scouted title — so rotation is unaffected; the next lane to touch
the file may correct the minute.

Ruled out by probe, not filed: 0 ms `keyboard.press`/`touchscreen.tap` fall
between the 60 Hz `readPad` samples (the harness artifact that made slash,
revive and ACT read dead in my first two probes); `__emberwoodTest.goto()`
takes TILE coords, not world coords (my misread); the shop-selection-reset
theory died on `stepSim`'s shop early-return.

## Board at wrap

- **EMBERWOOD is scouted** (round 11, this session, found 1) — the picker
  rotates past it next tick.
- #9799 QA — EMBERWOOD polish pass remains open and unheld (QA shelf): it
  owns the pause-card journey map (priced by round 10) — never re-filed here.
- #9926 RACCOON HEIST heistwin nightly: QA mini holds it (live liveness).
- #9920 TIDAL RUSH scout round 4 MERGED as `586befb` (slot c, found 3);
  #9925 COMET DRIFT HD scout (slot a) still building; #9927 SUPER MARIO
  Starman MERGED as `7302e4b` (slot d).
- Held, never touch: #9893 SUPER MARIO, #9908 squad, #9904 ADVENTURE,
  #9819 PITFALL, #9725 Arcade OS, #9556 ICE CLIMBER, #9515 RACCOON HEIST,
  #9911 MYST, #9884 TIDAL RUSH, #9484 BUBBLE BOBBLE.

## Open questions

Links only (#605): none filed this session; nothing new parked. Carried:
#7803 GRIND CITY squad goal (waiting-jon), #9777 BUBBLE BOBBLE baby-hatch
(AWAITING, deadline 2026-12-23), #8624 COMET DRIFT HD phone-frame crest law
(waiting-jon).

## Next

Walk the ladder fresh; the picker answers. #9391 DEFENDER scout is the top
unheld item if the picker names it again. Never resume a `waiting-jon` item
just to re-check it.

DEPTH: lane=e work=#9929 peak=183794 compactions=0
