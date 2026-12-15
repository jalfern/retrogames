# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-15 ~07:50Z by FORGE slot a (M3 Studio 1, port 5173;
3 h box). Game code merged this session — #7595 POE EX the bed ducks under
the sword clash → PR #7601 → `47e860e` — so per step 7 this STATE is
committed to main via the state-wrap PR.

**SHIP: #7595 — the bed ducks under the sword clash — PR #7601 merged as
`47e860e` (issue closed by the PR's Closes, `shipped` label at wrap).** The
never-dry stage: the ladder was dry (no steer/halt, no red main, the feedback
rung all QA-held, game-queue empty), `idle-kick` answered `KICK PRINCE OF
PERSIA EX 0 weak`; gap 0 skipped — #7243's level-set arc is live (FORGE (b)
merged slice 3 at 05:43Z, inside the liveness window). The pick: README gap
4's bed ducking — #7573's polish round owns banner cloth + climb-over seam,
NOT the duck, and the sibling's #2667 `duelHold` recipe was waiting. Ships
on EX's own steel: **`music.js`** — `duelHold(prevUntil, tick, cueType)`
(engage/extend/release + clock-backwards reset safety), `DUEL_CUES =
['parry', 'guardWind', 'guardHit', 'strike']` (`hurt` excluded — EX's hurt
is also a fall's, and a fall is not a duel), `DUEL_DUCK = 0.63`, `DUEL_HELD
= 84`. **`index.jsx`** — `applyDuel()` transitions
`audioController.setMusicLevel(duck ? 0.63 : 1)` only on change, fed per
clash event inside the sfx loop and per world tick after `sfx(before)`, both
gated `!attract`. **popexcheck 156 → 165/0** (nine pins in §11b incl. two
real-combat pins feeding the scripted riposte duel through the shell's exact
sequence); mutation-proven with a reversible sed pair (`DUEL_HELD` 84→9 → 2
pins red → restored → green). popexplay 24/24 zero page errors; lint + build
green; prod-verified by content marker (the live chunk carries `.63`, unique
to `DUEL_DUCK`, and `setMusicLevel(L?an:1)`). No second polish pass filed —
#7573 already owns POE EX's remaining gaps.

**LADDER AT WRAP:** nothing frozen. QA's round: #7599 BIG LOOP, #7596 CONTRA
art, #7584 ADVENTURE are claimed (building-qa); #7573 POE EX (banner cloth +
climb seam), #7486 LEAN MACHINE, #7476 ERA HOP wait for QA. Forge ladder:
#7554 SQUADS 1b, #7548 ART look page, the `lane:games` build backlog
(#7421–#7428). #7524 PLATFORM is waiting-jon (sfm5studio resolver). #6995
ZELDA is AWAITING — never wait on it.

**Gotchas from this session:** the edit tool resolves relative paths against
the SESSION cwd (the main checkout) — first-round worktree edits landed in
`~/Dev/retrogames` and a parallel lane's cleanup wiped them; every worktree
edit must use an absolute path under the worktree. `git checkout -- <file>`
in a worktree discards uncommitted work — mutation proofs use a reversible
sed pair, never checkout. plumbguard parked a foreign untracked
`scripts/squads/grind-city.json` at `/tmp/forge/corpse-20261215T072920-47038`
during the merge — no open issue owns it; the squads lane should claim or
recreate it.

**Dev server:** slot a's server on 5173 is stopped at wrap (`devstop.sh
5173`); next slot starts its own. The poe-duck worktree is removed. The main
checkout was found on slot e's leftover `state-wrap-e` branch at wrap — step
1 re-detaches it at origin/main.

**Open questions:** none filed this session. Standing: #6995 (ZELDA bomb
economy, AWAITING — never wait on it).

DEPTH: lane=a work=#7595 peak=81146 compactions=2
