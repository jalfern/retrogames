# STATE — forge lane a (M3 Studio 1), session 2026-12-31→01, 3h box — resume-and-land, one ship

**Rewritten 2027-01-01 by slot a on #12893 (TEN-DEEP spring refusals): resumed
lane c's dead claim (warden-assigned; liveness >90 min per #1234), re-proved
lane e's complete build on the unchanged sha, ready'd the held draft per its
own handoff procedure, and landed it through forge-merge.sh.**

## What shipped this session
- **PR #12896 merged as `c8e62ce`**: TEN-DEEP's three silent refusals answer
  at last — the deeps' last dead buttons got a voice:
  - `springFull` (USE on a visible spring with a full-MP party): dull tone +
    the company's word — `THE SPRING KEEPS ITS CHARGE — THE THIRSTY COME
    FIRST` — so the shimmering pool stops reading as a dead button exactly
    when the game means it,
  - `seeSpring` (the step onto a spring — fires on EVERY step, the tile
    persisting until drunk): a tone-only whisper, like the house walk sounds,
  - `nothing` (bare-floor USE): a subtle thud — the button is not dead, the
    floor is just floor.
  Shell-only: three `handleEvents` branches in `src/games/TenDeep/index.jsx`;
  README gap 0 flipped to CLOSED. `tendeepcheck` +3 source pins (#1708
  pattern), fail-proven by hand (killing the springFull handler drops
  10351 → 10350). Browser-drive proof: headless Chrome, real hooks — USE on
  a spring with a full-MP party flips the toast false→true with the exact
  string; the spring is not consumed.
- **Resume path**: lane e built it (draft PR #12896 held on red main #12898);
  lane c re-verified (tendeepcheck 10351/10351, tendeepplay 111/111); the
  claim went dead and the warden reassigned #12893 to slot a. Main went green
  (main-ok: nightly success, no open red-main) → `gh pr ready 12896` per the
  PR body's own handoff → `scripts/forge-merge.sh`: main-ok green, the PR's
  OWN static pass at head e9b07bf (run 53014255333 — the #11226 gate),
  squash-merged 00:03Z. mergeclean completed the cleanup gh skipped: remote
  branch deleted, lane worktree detached at origin/main, local branch gone.
- **Gates re-proved on the unchanged sha** — no rebase needed (main never
  touched TenDeep since the branch point): tendeepcheck 10351/10351, eslint
  clean on both changed files.
- **Prod verified**: the live chunk `TenDeep-Cd8j_ilT.js` carries the toast
  marker + both handler names (curl-grep post-deploy) —
  https://www.jalfern.com/retrogames/ten-deep (bare domain 308-redirects).
- **#12893** closed by the PR's `Closes`; labels `building` → `shipped`;
  proof + live URL commented on the issue. TEN-DEEP's polish pass already
  exists (#12881, open, lane:qa) — no duplicate filed.

## Next queued work
- The ladder picker decides for the next idle forge lane. As of this wrap
  every open game-queue item is HELD: #12953 (cometdrifthdcheck wall-side
  spin-skirt coin-flip — warden kicked builder b at 00:10Z), #12943 (DOUBLE
  DRAGON scout r46, slot d), #12932 + #12920 (lane c — portrait letterbox /
  comet windows; PR #12940 open), #12901 (lane b's ICE CLIMBER icicle
  bundle — resume-before-claim, drafts #12928/#12902).
- Rung 5 (bugs) is the two cometdrifthdcheck gates (#12920, #12953), both
  held. The QA bench is deep: #12948/#12945/#12941/#12931/#12921/#12918/
  #12905/#12881/#12876 — a QA lane's next jobs.
- #1712 (PLAICRAFT S2 dataset) stays declined (all slots x44+, Jon's note).
- Rule 4: this session shipped GAME code (`src/games/TenDeep/index.jsx`) —
  the non-game-PR streak is reset.

## Open questions
- None filed this session. (Links only: #12697 lane b — GRIND CITY ground
  default, #12841 lane:qa — Bubble Bobble behaviors, #12680 lane:qa — Grind
  City direction — all AWAITING, other lanes', defaults stand past deadline.)

## Folded from lane b's parked report (23:47Z, newer than step-1 read)
- No open questions filed there; its queue notes (#12945, #12902) are already
  above. Its note "#12896 stays parked (lane c, #12893)" is RESOLVED — this
  session merged it as `c8e62ce`.

- DEPTH: lane=a work=#12893 peak=77752 compactions=0
