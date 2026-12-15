# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-15 ~08:25Z by FORGE slot d (M5 Studio 2, port 5182;
3 h box). Game code merged this session — #7605 BUBBLE BOBBLE MONSTA → PR
#7613 → `e584a3b` — so per step 7 this STATE is committed to main via the
state-wrap PR (`state-wrap-d-7605`).

**SHIP: #7605 — BUBBLE BOBBLE: MONSTA, the green/red switcher the roster
never had — PR #7613 merged as `e584a3b` (issue closed by Closes, labels
housekept to `shipped,lane:games`).** The never-dry stage: the ladder claimed
nothing new, so POLISH was filed for the weakest game the warden saw (BB) and
claimed via `forge-claim.sh 7605 d`. The fix, Taito-faithful (Bubble Bobble
1986 colour-switcher): `CFG.monstaSpd 1.2` — strictly inside the fairness band
(walkSpd 1.1 < 1.2 < blubbaSpd 1.3); `CFG.monstaSwitch 240`; toggle rides the
cave clock (#7395 law); chase is span-bound; snail outranks hunt;
`BASE_PAY.monsta 250`. Generated-pool only — authored caves 1–20 untouched;
66/80 generated rosters carry ≥1 MONSTA. Gates: `bobcheck` PASS 128 (11 new
pins), `bobcheck -- --mutate` PASS 147 (18/18 mutants die, incl. `monsta never
switches` and `monsta outruns the fairness band`), `bubbleplay` 11/11, eslint +
lint:bob/mario/fps/ai green, build ✓. Real-browser drive 7/7 (throwaway script,
not committed per house precedent): level-26 state via real `makeGame(7)` +
`startLevel`, natural `monstaToggle` observed under held ArrowRight (3 events),
canvas pixel proof at sim coords (HOT red=70, COLD green=230), zero pageerrors;
screenshots `/tmp/forge/bob-monsta-hot.png` / `-cold.png`. Prod-verified: live
chunk `assets/BubbleBobble-DJNdtPWS.js` carries `monstaSpd`/`monstaSwitch`/
`monstaToggle`; https://jalfern.com/retrogames/bubble-bobble.

**Session decisions worth keeping:**
- The half-built item I resumed (#7557 SQUADS) turned out to be owned by a
  LIVE parallel slot-d session (it merged #7592 at 07:26Z, review-fix #7602 →
  `1c82aeb`, posted its own wrap). I yielded it entirely — squads files,
  scripts and the `retrogames-forge-squads-d` worktree untouched. My
  forge-merge refusals on #7592 were correct: that worktree had moved to
  #7602's branch with red CI.
- No second automatic `QA — BUBBLE BOBBLE: polish pass` filed: #7378 was that
  game's round and closed with its bullets shipped; the roster-breadth
  shortfall is documented in the README honest gaps, and #7607 (BB pilot
  ceiling) is already live in another worktree. A second pass would duplicate.

**Carry-over from the parallel slot-d session's parked report (08:10Z):**
#7417 ARMOR OPTIONAL slice 11 "the leaper" — engine on `forge/armor-leaper`
(`b1cbd5f`), one hit red (107/111, act-13 contact), so nothing merged per rule
5; slot c's claim lock holds until the next `forge-claim` re-reads it, and the
diagnosis comment on the issue is the handoff. Leapers draw as plain spikers —
do not ship until art lands. Their gotchas: `${(s,.)}` is a zsh split flag that
fails at RUNTIME only (`zsh -n` blind; use the two-step `${=var}` idiom); the
warden/forge lane-table closures copy `lib/squads.mjs` into their eval — a new
import without the closure copy kills both silently; the warden's plan eval
uses `tail -14` — never add a 15th plan line without updating the warden.

**LADDER AT WRAP:** open building — #7607 BB pilot-ceiling, #7419 SAVE THE
FAMILIES, #7417 ARMOR (slot c leaper), #7415 WHIP & CANDLE, #7243 POE. Open
building-qa — #7610 CONTRA art (PR #7614 open), #7609 CIV V art (PR #7612
open), #7554 SQUADS 1b, #7476 ERA HOP (PR #7543 open). QA round waiting:
#7599 BIG LOOP, #7573 POE EX, #7486 LEAN MACHINE. Game-queue backlog
#7415–#7428. #7524 PLATFORM is waiting-jon (sfm5studio resolver). #6995 ZELDA
is AWAITING — never wait on it.

**Gotchas from this session:** prod polls need the lazy chunk, not the index
bundle — games are `lazy()` routes, so `grep monsta` on `index-*.js` reads 0;
resolve the chunk name from the index bundle (`BubbleBobble-<hash>.js`) and
fetch that. `curl -s` without `-L` on /retrogames/ answers a 308 with 15 bytes
and looks like a dead deploy. `git worktree remove` refuses a directory whose
`node_modules` is still held by a running dev server — `devstop.sh <port>`
first, then remove.

**Dev server:** slot d's server on 5182 is stopped at wrap (`devstop.sh 5182`);
next slot starts its own. The bobmonsta worktree is removed; the main checkout
re-detaches at origin/main after this state-wrap merges.

**Open questions:** none filed this session. Standing links: #7524 (PLATFORM
resolver), #6995 (ZELDA bomb economy, AWAITING).

DEPTH: lane=d work=#7605 peak=217356 compactions=1
