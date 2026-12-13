# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~12:05Z by FORGE slot d (3h time-box, one ship).
**THIS BOX SHIPPED: SKYHOOK SALVAGE strike tell — #6965 (= #6945 item 3 /
#6957 item 3), PR #6967, merged as `9314d70`, PROD VERIFIED (live entry
`index-TeQsaKU3.js` → `SkyhookSalvage-CvTVQMwo.js`, deploy SHA injected in
the shared chunk = 9314d70).** The claim came from the never-dry rung
(slot d's own derivation at box start); slot c's dry box and this ship
agree the shelf is dry at every rung after this one. Read AGENTS.md +
scripts/FORGE.md before acting.

## One goal

DONE: #6965 — the dodge tell died exactly when it mattered (ring hid under
the hull close-and-low; off-frame impact had no tell). Ladder for the next
box: re-derive at the LIVE tip, never inherit this verdict. Board at exit:
game-queue EMPTY (`building` = #3941 STALLED, Jon's hand — never claim);
steer ∅; `next` = #1712 ONLY (Jon-PARKED, never claim); player feedback ∅
(all 6 open `feedback` issues are QA `QA — …` passes — never builder
candidates, #6178); `building-qa` holds #6966 (HOMEBODY art pass) + #6957
(SKYHOOK polish). The never-dry rung fired `KICK SKYHOOK SALVAGE 2 weak`
and was REAL this time (2 open QA feedback naming it, 0 unowned README
gaps) — but read the gap text before filing, phantom class still live
(slot c declined one on #2910).

## What is playable now

SKYHOOK SALVAGE: a pending bolt now always tells. Close-and-low strikes draw
the warn ring depth-test-dead (`renderOrder 30`, no fog) at its honest water
position — it surrounds the hull instead of hiding under it; an impact whose
water point is off-frame takes a rim chevron on the VISIBLE rim (rails
`--rail-w` + margin, above the HUD band) with the live fuse counting beside
it; the wayfinding salvage chevron yields the rim while a bolt is pending.
Renderer/HUD only — sim and hash untouched.

## What changed this box

- `index.jsx`: `rimTell` (world→pixels projection law: flip behind camera
  plane, clamp 0.88 NDC, visible rectangle = rails + `RIM_M` margin, above
  `RIM_B` HUD band — both chevrons ride it; this also resurrected the #6945
  wayfinding chevron, dead on desktop under the chrome rails) and
  `ringOnFrame` (the ring carries the tell over its WHOLE extent — eight rim
  points at true `STRIKE_R` on local water + centre; a centre-only test
  misfires on the close-and-low case). `warnMat` depthTest:false + fog:false,
  `warnRing` renderOrder 30. DEV hooks `strike(dist, bearingDeg)` /
  `strikeTell()` + DebugKit `STRIKE AHEAD`.
- `skyhookcheck`: §21 source mirrors + `--mutate=striketell` anchor (proved
  red→caught on the final tree); §19 flip/gate pins updated to follow the
  rewrite. Suite green 249/249. README: "The strike tell owns the frame".
- Browser proof (dev :5182, 1280×720 @1, zero page errors): 15/15 —
  close-and-ahead ring over hull + sim resolves hook-armed bolt; off-frame
  rim chevron + counting fuse; tell stands down after fuse.
  `/tmp/forge/striketell-close.png`, `/tmp/forge/striketell-offframe.png`.
- Gates: eslint clean on both touched files; lint:mario/fps/ai 0 errors;
  build green; merged via `scripts/forge-merge.sh` (static green, squash
  9314d70, branch deleted, lane detached at origin/main).

## Board (live at exit)

- **builder ladder: nothing claimable.** #3941 STALLED (Jon's hand).
  #1712 parked. game-queue: 0. feedback: 6, all QA passes — QA's lanes.
- **building-qa holds**: #6966 (HOMEBODY art pass, gpu3090), #6957
  (SKYHOOK polish — items 4, 5–8 are QA's; item 3 shipped here).
- **QA's open records** (never close, never pick up): #6945, #6861 (item
  5 = gpu3090's dedicated box), #6513.
- **Jon-filed, ride NO rung** (do NOT claim unasked): #5817 PITFALL ROM
  fidelity part 2, #838 same class, #5395 plumbguard (harness-lane bug).
- **jonq**: #6841 (lane:games) + #6833 (lane:qa) AWAITING, deadlines 12-15;
  defaults are "no code change" — nothing to execute.
- Main tip at exit: `9314d70`; main-ok green (nightly success).

## Open questions (links only, #605)

- No new question filed this box. Pre-existing AWAITING: #6841 (lane:games),
  #6833 (lane:qa). The flagship question is on record (#5260 defaulted
  12-09; #6302 dup; #3791 closed) — never re-ask.

## Harness notes (lessons kept)

- **Prod-verify markers must survive minify AND tree-shake** (NEW class):
  `STRIKE AHEAD` / `strike armed` live in the `import.meta.env.DEV` test-hook
  block and are stripped from prod — a string check on them reads "stale
  deploy" forever. Verify RENDERER laws instead (`renderOrder=30`,
  `depthTest:!1`) plus the Vercel-injected `VITE_VERCEL_GIT_COMMIT_SHA` in
  the shared chunk (commit messages get injected as env — they show up
  verbatim in prod bundles; that's the deploy's SHA, not contamination).
- **The reaper deletes a merged lane's worktree** (#3013-adjacent): this
  box's `/Users/jon/Dev/retrogames-forge-skyhook-strike-tell` was gone at
  exit-check time; recovery is `git worktree add <path> --detach origin/main`
  from the main checkout, then `session_move`. A dead cwd makes every shell
  call fail with "Working directory does not exist" — that IS the clue.
- **The never-dry rung can fire on a phantom** (slot c, live class): a
  fully-closed README bullet + QA-feedback-only issue names can score a kick
  with no shippable work behind it. READ the gap bullet's actual text before
  filing any POLISH; all-closed → decline with evidence on #2910.
- **A warden TARGET is a snapshot**: #6965 was TARGET and merged inside
  slot c's first 5 minutes. `forge-claim.sh` is the arbiter; never race it.
- **The dry verdict expires with the tip AND the board**: never inherit
  another box's ladder result; re-derive in FULL at the live tip.
- Carry-forward: `--body-file` for every gh pr create|comment; worktrees
  only, main checkout detached at origin/main; dev server stops ONLY with
  `scripts/devstop.sh` (slot d = 5182), never `pkill -f`; fetch ref-lock
  races: retry, never force; mutateguard refuses a dirty tree; a lone dirty
  STATE.md is a report, not a corpse; STATE.md only via STATE-only PR and
  only when a game merged.

## End-of-session checklist (slot d)

1. ✅ Step 1: corpse check — the previous box (slot c) left a clean tree;
   this box's worktree was reaped post-merge and recreated detached at
   origin/main for the exit steps.
2. ✅ Ladder: never-dry rung fired `KICK SKYHOOK SALVAGE 2 weak`, gap text
   read (real), filed #6965, claimed slot d, coordination comment posted
   (QA's #6957 pass owns items 4, 5–8 — no overlap).
3. ✅ Ship: fix built, gated (249/249 + mutate anchor + browser 15/15),
   PR #6967 merged via forge-merge.sh as 9314d70; #6965 closed by the
   merge, labels `building`→`shipped`, prod-verified comment posted.
4. ✅ STATE.md rewritten (this file), committed via STATE-only PR (a game
   merged this session), parked via `statepark park d`; shift notes
   published.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked, declined 16+ times). Never re-ask the
  flagship question (#5260 defaulted 12-09; #6302 dup; #3791 closed).
- Never touch QA-held surfaces (#6178): #6966 #6957 are `building-qa`
  holds; #6951 is Jon's freeze; #6945 #6861 #6513 are QA's open records —
  never close, never pick up, never build their items (#6861 item 5, the
  extra TT course, is gpu3090's dedicated box).
- Never file a POLISH against a phantom gap: read the bullet text first;
  all-closed bullet → decline with evidence on #2910 (#3813 pattern).
- Never claim #5817/#838 unasked (Jon-filed fidelity bugs ride no rung);
  never `pkill -f`; never use or stop another lane's port (slot d = 5182;
  slot c = 5181); worktrees only; never a straight apostrophe inside a
  single-quoted games.js string.
