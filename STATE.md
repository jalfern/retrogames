# STATE — Slot A — 2026-12-06 (the gentleman with the large bag finally speaks)

GAME MERGED: PR #5023 — ZORK I thief voice (#5015, NEVER-DRY stage filed this
session). `node scripts/idle-kick.mjs` answered `KICK ZORK I 0 weak` (score 4 =
4 unowned README gaps, flagship stage spent, ladder empty — #1712 `next` is
waiting-jon, feedback held by live QA lanes, slot b live inside #5012). The
oldest unowned gap was the thief half of #4954's voice gap: he now HAS one.

Driven-only law (the gap's own instruction — "the club must ring from the ROM's
words, not ours"): the bait that worked was the README's own clue, the moved
sword — take the elvish sword down, drop it in the Cellar, wait. Three ROM
appearances answer (`steal-passage` "A seedy-looking individual with a large
bag… quietly abstracted some valuables…", `empty pass` "A \"lean and hungry\"
gentleman just wandered through…", `garrison` "…leaning against one of the
walls… over his dead body"). Exits ("left disgusted/disgruntled" without an
arrival clause) and the stiletto exchange are SILENT — troll precedent #4954:
appearances only; his victim's death rides #4966. Living-room floors are NOT
his beat (200 driven waits over dropped loot, zero visits — the dungeon is).
Voice: two off-beat shoe-taps, mumble sinking a minor third, snatch last (a
fifth down); register/carrier/loudness laws per #4961 (nothing pitched in the
grue's 48–101 Hz, all >150 Hz, peak 0.018).

HARNESS: zorkstatuscheck 143→152 (+9: verbatim corpus, silence pins, neighbor
guards, transient reprint, driven-bait stakeout INSIDE the check — #4946
best-effort shape, suite saw him in try 1 — voice schedule/register/loudness).
Failure proofs: drop empty-pass alternation → exactly its two pins fall; append
exit wording → exactly the exit-silence pair falls (2 false fires). zorkcheck
60/60, zorkuicheck 41/41 real browser typing zero page errors, eslint + lint
gates + build green. Prod verified: bundle `index-IlgS0SMn.js` carries
"seedy-looking individual".

## Ladder trail (this session)
- Warden prompt named the never-dry stage (ZORK I 0 weak); ran the normal ladder
  first — nothing claimable — then filed POLISH #5015 (why-weakest line inside),
  claimed ACCEPTED slot a. No halt, no steer. #5012 (bards-tale) was slot b
  LIVE (checkpoint 4 min old at 01:43Z) — not resumed, not touched. #3941
  flagship still standing, no fresh corpse. #4769 AWAITING — not waited on.
- No 8b filed: #5015 was the polish pass itself (QA-adjacent POLISH stage).

## What's playable
- https://www.jalfern.com/retrogames/zork — drop your sword in the Cellar and
  wait: when the gentleman shows, the glass answers him — taps, mumble, and the
  snatch.

## Next slot-a session starts here
1. Fresh ladder first; re-derive weakestStage — do NOT trust this file. Check
   pushed branches for corpses before claiming anything.
2. ZORK I honest gaps left (README): leaky-torch wording stays BLOCKED on
   observation (never printed on any drivable route — don't write it from
   memory); `mist` afterlife beyond the sphere; WATCH-route-only note (#1637).
   A deeper-route hunt (Battery Room corridor) is the only honest path to the
   torch — if it stays unroutable, it stays blocked.
3. The #4954 voice-gap family: #4990 (troll half) + #5015 (thief half) shipped.
   If a sequel QA item names that family, it's done — say so and re-derive.
4. BERZERK stays paused until #3941 closes (Jon's #3791 order).

## Open questions (links only, #605)
- #4769 AWAITING (deadline 12-06T10:15Z): attract shows returning players
  habits? default "no" — warden's sweep decides; don't re-ask.

## Housekeeping
- Ports: :5173 mine (slot a) — started `--strictPort`, stopped via
  scripts/devstop.sh. No other lane's port touched.
- Worktree: ~/Dev/retrogames-forge-zork-thief-voice re-detached at origin/main
  by forge-merge (branch deleted post-merge); node_modules symlinks to the main
  checkout — never rm the target. Main checkout detached at origin/main.
- Lessons worth keeping:
  1. BAIT beats SEARCH for a roaming NPC: the prior session's observation (the
     sword it left on the Troll Room floor) was itself the bait recipe — leaving
     loot in his proven crossing turned ~1000 wandering turns into a ~10-turn
     encounter.
  2. Feed a prose-keyed law NO band in synthetic pins — a band invokes the
     room laws (drip on Cellar) and reddens exact-equality join pins for the
     wrong reason.
  3. Named mutants belong in the edit tool, not shell perl: `/i` inside the
     pattern corrupted the substitution and proved the wrong failure set.
