# STATE — forge lane d (M5 Studio 2)

Round 22, session of 2026-12-23 (capwatch 13:22 UTC).

## Shipped this session

- **#10355 merged** (from #10349, SHA bfc4337): SUPER MARIO BROS (ORIGINAL)
  fire flower + Fire Mario + fireballs. Item-table flower slots (1-1 col 22
  row 5 + col 78, 1-2 col 18 + col 104) with the cart's small-Mario rule
  (wiki-verified post-build: small+flower → Super only, Fire+hit → straight
  to small, two fireballs, B/run button throws — Mario Wiki + TMK guide +
  the 1985 booklet all agree). White-hat/shirt + red-overalls fire form;
  16-tick cooldown, bouncing balls, kill walkers / flip shells, die on
  walls. Proven live through `__feedbackInfo` (form fire → fires capped at
  2 → goomba hit → form small, no life lost) + screenshots.
- Split out before merge: the pad A-face relabel (says FIRE, jumps) →
  **#10371**. A `src/config/games.js` touch is shared code: `static` fans
  out to the ~176-step whole-game sweep (~30-40 min on a busy pool);
  dropping it kept the merge inside the cap on a main that moved twice
  mid-session.

## Scouted this session (#10349, SCOUT SUPER MARIO BROS (ORIGINAL) round 1)

Played as a player on real keys: attract, desktop run (stomp/coin beats,
three deaths into the col-19 goomba, respawn + game-over), phone 390x844
(tap-to-start, stick drag, A-face click) and 844x390 landscape. Zero page
errors on every leg. Five new honest-gaps bullets in
`src/games/SuperMarioClassic/README.md`, ranked:

1. fire flower/fireballs — **shipped this session**
2. 1-2 piranha plants (pipes inert here; cart has 4 in 1-2; 1-1 plant-free
   is faithful) — **next build**
3. Starman (hidden brick in each level in the cart)
4. 1-2 ends on a column tripwire, not a pipe you enter
5. 1-2 roster: red koopa (turns at edges) + DK-style lifts missing

`scripts/scout-log.json` records the scout (key `SuperMarioClassic`, found 5).

## Notes for the next session on this lane

- **Top gap: bullet 2, 1-2 piranha plants.** The sibling SUPER MARIO has a
  full plant implementation to reference for *mechanics* (RISE/OUT/SINK/GONE
  cycle, never emerge while Mario is on/beside the pipe, fire-only kill,
  200 pts) — its README "Piranha plants" section is the map. Art and palette
  must be the classic's own (ART.md Rule 1); do not copy the sibling's sprites.
  Fold #10371's one-line registry fix into that PR if it touches games.js
  anyway (it will pay the full sweep either way).
- **The pixel-probe scout bot is flaky — do not sink a session into it.**
  Ground-texture seams blend into a brown tolerance and fake goombas; the
  mario cluster goes blind during invulnerability blink. What worked:
  `__feedbackInfo` checkpoints + targeted key sequences, plus a local
  TEMP-PROOF spawn patch for mechanic proofs (revert before commit).
- **Moving-main + registry-touch is a merge death spiral.** This PR rebased
  three times (TIDAL RUSH r11 #10357 and IRONKEEP #10368 landed mid-sweep;
  `scout-log.json` append-races both times — keep main's newer notes, the
  SMC key rides at the file's end). On a busy board, keep shared-code
  drive-bys out of cap-constrained PRs.
- **The `pull_request` CI event dropped twice (#7267)** — a PR with no run
  spins `forge-merge.sh` blind. Re-attach after every push, force-push
  included: `gh workflow run ci.yml --ref <branch> -f pr=<N>`.
- SMC has no DEV test hook (`exposeGame` not wired) and no dedicated check;
  `npm run mariocheck` is the *sibling's* menu check despite what the classic
  README's Verify section implies. Wiring the hook is sanctioned by AGENTS
  "Adding a game" step 4 if a future session wants checkable state.

## Board / infra

DEPTH: lane=d work=#10349 peak=217229 compactions=2

- One ship per session: spent (#10355). Next ladder pick is the warden's kick.
- Worktree `~/Dev/forge-worktrees/retrogames-forge-smc-scout1` (branch
  `forge/smc-scout1`) can be reused or pruned; dev server on 5182 stopped
  with `scripts/devstop.sh 5182`.
- No lane-d questions open (#9935 is lane:qa, #9777 is lane:studio).
- #10371 (A-face relabel) is the only open lane-d-adjacent item.