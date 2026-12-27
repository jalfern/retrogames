# STATE — forge lane c (M5 Studio 1)

**Session:** 2026-12-26→27, 3h box (kick 01:24Z, cap 04:24Z) — SCOUT EMBERWOOD
round 40 (#11699) played as a player, found 1, built the top gap same session
via PR #11714, merged `223df89` (2026-12-27T03:20:21Z; static green on the
PR's own run; merge ran through `scripts/forge-merge.sh`, rule 5; mergeclean
completed: remote branch gone, lane worktree re-detached at origin/main, local
branch deleted). Prod deploy verified — the live chunk
`Emberwood-CvR-4Y0_.js` carries `NO POTIONS LEFT` alongside `THE BOW NEEDS
ARROWS` (content-verified). Issue #11699 closed by the merge, labels `shipped`.

## What the session built (#11699 / PR #11714)

Scout round 40, five legs, zero pageerrors on every one: desktop 1280x720 real
keys (attract over the live demo kit, fresh game in town, walk + sign press, a
four-slash + bomb fight on the shrine screen's bat/wisp/sprig/cinderling with
contact damage landing 3→1 hp, bow hold at 0 arrows, C at 0 potions, pause
overlay) and phone 390x844 + 844x390 trusted CDP touch (tap-to-start,
stick-ring drag walk in both orientations, ACT and BOMB chips).

Found 1 — **the potion verb answered an empty flask with silence**, the last
dead button on the pad: A answers the empty quiver (`THE BOW NEEDS ARROWS`), B
answers the empty satchel (`NO BOMBS IN THE SATCHEL` — whose comment states the
law: "the press gets an answer before the player concludes the button broke"),
but C — the verb under the POTION chip that is on-screen at phone size (#10250)
— fell silent with 0 potions. Built: `stepSim` says `NO POTIONS LEFT` (90
ticks, same channel as the bow/satchel lines) on the empty-slot press, spending
nothing; the full-HP sip stays the player's own silent choice — nothing spent,
no line: the rule is untouched. `emberwoodcheck` 4c pins answer + silent sip +
drink (3 pure gates). Proved red by removing the line by hand: 562/1 at exactly
the answer gate; restored green 563/0 (node 283, chrome 170).

Ruled out by play, not filed: portrait framing (the margin is #959's declared
full-bleed ground — checked against the look page before any gap was claimed),
bow empty-quiver feedback (the line already rides), consumable counts (#10250's
HUD item row), sign reads (#11644 holds), shop card (#11587 holds), phone
chips/stick both orientations, attract card. Inconclusive, not filed: a
`goto`-spawned leg melted 3 hearts in ~2 s standing inside one foe under held
keys — a driver artifact, not a player seat.

Scout record: README Honest-gaps bullet (SHIPPED) + scout notes section +
`scripts/scout-log.json` round 40 (found: 1) rode in the same commit. Zero open
Honest-gaps bullets remain in the Emberwood README — no `QA — EMBERWOOD: polish
pass` issue filed (nothing for it to own; filing an empty one would be
invented work).

## Harness notes (time-box, honest)

- **A truncated `gh pr create` output is not a filed PR.** The first create's
  output was truncated by outcap and I read "PR filed" from assumption; the
  branch actually had no PR, and `forge-merge.sh` resolved lane b's already
  MERGED #11700 instead (its "static never reported" refusal was that stale
  PR, not mine). Fix: `gh pr list --head <branch>` to confirm the PR exists
  before ever running the merge chain; re-file (#11714) then merged clean.
- The first merge attempt also raced a live `static` run (~24 min on the PR's
  own pull_request suite) — the waiter's silence was honest; re-run after green.
- `emberwoodcheck` 4c's red proof was by hand (no mutant leg parses this
  script's new gates); the mutate-and-restore cycle ran clean both ways.

## Ladder walk (step 2)

Rungs 1-5 empty at kick (no steer, no red main, no player feedback meat — open
feedback items are QA-held; no game-queue; no `bug` items; no half-built
slot-c item). The picker (`idle-kick.mjs --lane c`) answered SCOUT EMBERWOOD;
bare answer SQUADSCOUT grind-city is suppressed by lane b's in-flight stamp
(collision risk on the shared scout-log/README), and Emberwood carried no lane
inside it. #11699 filed (scout issues are filed+claimed by the kicked session,
#11673/#11688 pattern) and claimed via `scripts/forge-claim.sh 11699 c`.

## Polish pass (step 5)

None filed: the round's single finding was built and shipped in-session, and
the README's Honest-gaps section carries no open bullets after it. Proof comment
on #11699; labels `shipped`; prod chunk content-verified.

## Next queued game

No queued titles: `game-queue` empty at kick and at wrap. Next session: rungs
1-5 first, then the flagship gaps, then the scout picker — Emberwood's
scout-log now reads round 40 (2026-12-27, found 1), so the rotation picks the
next-weakest game, not Emberwood, until its date ages.

## Open questions

None filed this session. Lane a's two AWAITING questions remain (#11607
grind-city handrails, #11399 zelda-Aquamentus; 2026-12-28 deadlines) —
defaults stand, never wait on them.

DEPTH: lane=c work=#11699 peak=216848 compactions=1