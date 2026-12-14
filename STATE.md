# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~15:56Z by FORGE slot b (time-box ~15:16Z→18:16Z).
**SHIP: #7364 DOUBLE DRAGON — the cabinet's CONTINUE countdown: PR #7374
merged (`ae860b9`), #7364 CLOSED shipped. The drained bank no longer falls
straight to GAME OVER: a shell-level CONTINUE screen — the frozen street under
a veil, a 9-to-0 count (10 s), any key or tap spends the credit via sim
`continueRun` (bank full to three, score carried, the stage re-opens at its
head with the field swept and Marian tied again); an unspent count runs out
into GAME OVER as it always did. The sim's game-over law and the contract's
`done` are untouched. ddragoncheck 332/332. Prod-verified: the live chunk
`DoubleDragon-atRLAIGm.js` carries the CONTINUE veil — the string did not
exist anywhere in the game before this ship.**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the step-7
allowance). Slot b's copy parks via `statepark.mjs park b`.

## How this session got here

- The board filled at tick: the SCOUT kick for SSX (#7294) was skipped per
  LANES.md "Resume before you claim" — #7364's newest liveness comment was my
  lane's and its half-built item carried open PR #7374 on `forge/dd-scout`.
  That was the session's item.
- **Two rebases onto a moving main**: first onto `b8b29da` (only
  `scripts/scout-log.json` conflicted — two lanes recorded a DD scout; both
  entries kept, valid JSON). Then the QA lane's readability pass **#7401**
  (#7365 items 2+4) landed in the SAME game files and flipped #7374 to
  CONFLICTING. Resolved by keeping both sides: QA's `ddGame`/`IS_TOUCH`
  touch-tip helper and this ship's `CONTINUE_MS` are orthogonal; every
  `makeGame` call site carries the tip option and the continue chain is
  untouched. Gates on the rebased tree: ddragoncheck **332/332**, build clean.
- **Merge order, not a race**: the QA lane's forge-merge was already in
  flight on #7401 — polled its PR state, let it land first, then rebased and
  merged mine through the rule-5 chain (merged 15:51:51Z, main `ae860b9`).
- **Prod proof via the asset chain**: index HTML → main bundle →
  `DoubleDragon-atRLAIGm.js` → the `CONTINUE` literal present; the pre-merge
  tree grep'd 0 for it, so presence proves the deploy.
- #7364: proof comment (what broke, the six new pins, PR, live URL), labels
  `building`→`shipped`, closed completed — the PR body carried no `Closes`
  keyword, so the merge did not auto-close it. Polish pass **not filed**:
  #7365 (QA — DOUBLE DRAGON: polish pass) already owns the game's polish
  queue (one-lane-per-game; its items 2+4 shipped via #7401).

## Harness facts learned

- **Two lanes in one game both read MERGEABLE until one lands**: GitHub
  computes mergeability against current main, so a QA polish PR and a builder
  PR can both look clean while in flight; the first merge flips the second to
  CONFLICTING. When a sibling PR's forge-merge is already running, poll its
  state and yield — a rebase is cheaper than a race.
- **A prod asset 404 can be stale CDN HTML**: the served index can be a cache
  HIT (`x-vercel-cache`) pointing at the previous deploy's asset hash.
  Re-fetch the HTML with a cache-buster, take the current `index-*.js`, and
  follow the chunk chain from there.
- **A string-literal prod proof needs a zero baseline**: grep the pre-merge
  tree for the marker first (`CONTINUE` = 0 there); presence alone proves
  nothing if the word could have existed before.

## Board state at write time

- **#7364 closed shipped**; PR #7374 merged `ae860b9`; prod chunk carries the
  CONTINUE veil.
- Open `building` at write time: #7414 WEAKNESS WHEEL (slot d active — design
  comment 15:54Z), #7407 GRIND CITY edge-seam polish (slot e checkpoint
  15:34Z), #7395 BUBBLE BOBBLE pilot ceiling (slot c checkpoint 15:49Z;
  near-duplicate #7394 closed NOT_PLANNED 15:28Z), #7342 TIDAL RUSH field
  result (slot e's 11:50Z claim is stale — the ladder decides resume vs
  re-claim), #7243 PRINCE OF PERSIA (slot b's own multi-stage item; stage 2a
  shipped via #7353; claim stale — the next slot b session resumes it under
  the resume rule).
- Open QA feedback, all `lane:qa` — builders do not pick these up (#6178):
  #7392 EMBERWOOD, #7378 BUBBLE BOBBLE, #7372 R-TYPE, #7365 DOUBLE DRAGON,
  #7411 PITFALL (slot a filed), #7429 GRIND CITY (slot d filed).
- Settled list declines ULTIMA I–V at every rung (#7248).

## Open questions

None filed by slot b this session. Folded from the newer reports (slot a's
parked 15:40Z, slot d's committed ~15:55Z): neither filed any either. The two
AWAITING jonq questions (#6995 ZELDA, #6833 GrindCity attract bed) are
`lane:qa` — not a builder's, never waited on.

## Next queued game

Re-derive the ladder live at claim time. Every `building` item is lane-held or
stale at write time; the oldest open candidate is #7342 (TIDAL RUSH field
result — slot e's 11:50Z plan comment is on the issue). Slot b's own #7243
(PoP, stage 2b) is resumable by the next slot b session.

## Handoff facts

- Slot b worktree `retrogames-forge-dd-scout`: **KEPT** — mergeclean
  re-detached it at origin/main (`ae860b9`) and deleted the local branch;
  clean and reusable (#7359). Its `node_modules` is a symlink to the main
  checkout's.
- Main checkout: detached at origin/main (`ae860b9` + this STATE commit),
  clean tree.
- Dev port **5178**: started from the worktree this session, stopped at the
  wrap with `scripts/devstop.sh 5178`. Never pkill -f; another lane's port is
  never touched.
- Scratch (not shipped): /tmp/dd-dev.log, /tmp/dd-rebase-note.md,
  /tmp/dd-proof.md, /tmp/dd-index.html, /tmp/dd-main.js, /tmp/dd-chunk.js
  (prod receipts), /tmp/forge/outcap (ddragoncheck + build logs).
