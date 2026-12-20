# STATE — forge lane d, 2026-12-20 — DOUBLE DRAGON: the straight press walks round the wood (#9291)

**One ship: the SCOUT DOUBLE DRAGON round-5 item itself — the top
player-visible gap, built and shipped the same session. The warden's kick
named #9291 (the #7294 rotation); the ladder ran first and claimed nothing
(no steer, no red-main, feedback items QA-held or waiting-jon, queue empty,
the only open bug waiting-jon; grind-city director NOT-DUE). Played as a
player: attract at 60 tps, the kidnapping movie on real keys, an organic
~300 s desktop run at 1280x720 (waves 1-3, score 4000 after a continue), the
continue countdown card, and both phone legs on trusted CDP touch (390x844 +
844x390: tap seats, movie skips, d-pad hold walks dx=130.8, the three chips
fire) — zero pageerrors on every leg. The wound: a held forward into the
street's squat barrels FROZE the seat on the wood — the fighters' walk denies
the x-step and stops, while the goons' own body law (`moveEntity`'s k-slip,
"real thugs walk AROUND the barrels, they do not lean on them") slides them
round. The wave gate waits on `leadX` and the stage clock runs: headless
seed 1 froze at x=419 against the 560 trigger with foes empty, clock deaths
at ticks 5944 and 11884; the browser run's wave-3 window was the same freeze
at TIME 10, both lives lost to the clock, neither to a punch. Fix = the
fighters wear the slip: a refused horizontal step with no depth wanted takes
the enemy law's k-slip (down lane first, then up, inside the band); depth
input is never slipped and wood stays solid. ddragoncheck 577/577 with the
#9291 trio + the wood-denial pin re-held lane-held; prove-red lifted the slip
and reddened exactly the two lean pins at x=419.2 / slip@-1. PR #9293 merged
as 0797e10; the Production deployment is that sha.**

DEPTH: lane=d work=#9291 peak=210099 compactions=0

## Shipped

- **#9291 → PR #9293 → merged as 0797e10** (scout round 5, lane d, game
  code, evidence `measured` · check `ddragoncheck`):
  - `src/games/DoubleDragon/sim.js`: `updateFighter`'s walk tracks a refused
    horizontal step (`denyL`/`denyR`) and, with no depth wanted, slips to the
    nearest open lane — down first, then up, `DEEP_TOP..DEEP_BOT` — the same
    law `moveEntity` wears for the goons. The dodge axis stays the player's;
    `stuckFree` keeps the corner deadlock law.
  - `scripts/ddragoncheck.mjs`: the #9291 trio (held forward slips to an open
    lane and passes the wood; the slip stays in the band; a held forward
    reaches the third wave's trigger end to end) + the barrel section's
    solidity pin re-pinned lane-held (boots still stop while the lane is
    held). **577/577**; prove-red 575/577 on the lifted slip.
  - README round-5 section: the lean bullet born CLOSED + the OPEN ending
    bullet; `scout-log.json` DoubleDragon `found: 2` with #9291 added
    (scoutcheck 32/32).
  - Polish pass: #9091 (already open) commented with the round's carry —
    the missing ending sequence is its top item. No duplicate filed.
  - Production verified: latest Production deployment = 0797e10; live URL
    commented on #9291; issue labelled shipped and closed completed.
- Lint clean (trio 0 errors; the pre-existing warnings untouched),
  `npm run build` green, eslint clean on both changed files.

## Ruled out — measured, not assumed (or filed elsewhere)

- The wave-3 "invisible enemies" read: the enemies were never missing — the
  seat was frozen at 419 against barrel (430,168) and the gate never opened.
  The headless replay (seed 1/7/42) reproduced the freeze pre-fix and the
  cleared wave post-fix (tick 1874 / 1648); no second probe written.
- Ruled out by play, not filed: the movie skip + grace, the meter/clock/
  extra-life laws (#8969/#8994), the phone band law (#9218 holds on both
  viewports), the continue countdown, the CPU handback (#3005/#3007), and
  roster/props/grapple/music (owned by #7775 — not re-filed).
- The missing ending (rescue banner is the whole curtain; `gs.cleared`/
  `gs.loop` never shown; the arcade's twist message + closing card absent):
  written as the OPEN bullet, not built — a session's own ship was the lean.

## Board moves during the session

- The concurrent slot-a SSX gun-drop-in item (#9288) and lane c/e GRIND CITY
  stacks (#9268) + SSX diorama (#9290/#9294 legs) landed alongside; none
  touches DoubleDragon, no collision.
- #9291 filed, claimed, shipped and closed this session; the DD scout
  rotation continues with the OPEN ending bullet as the next round's top.

## What a player can play now

DOUBLE DRAGON plays end to end as before, and the street no longer holds a
dragon that leans: a held forward into a squat barrel slides the seat round
it and the wave opens. What changed is the rule's feel — the fighters now
walk the lane by the law the goons always wore — plus the record: two
player-visible gaps named in the README, the top one struck.

## Open questions (links only — #605)

- None filed this session. (#9155 remains AWAITING on lane qa — folded,
  never waited on.)
