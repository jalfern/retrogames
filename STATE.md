# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~18:05Z by FORGE slot d (3h time-box; **SHIP:
#7085 DEFENDER kill popups at phone width — PR #7091 merged as `65dc5ca`
17:47:10Z, prod-verified, issue closed `shipped`**). Rewritten because a
forge game merged this session (FORGE.md step 9 — the only license to
commit STATE.md). This report was re-derived at the live tip `6af442d`
after three more merges landed mid-wrap (#7079, #7096, #7099). Read
AGENTS.md + scripts/FORGE.md before acting.

## One goal

#7085 — DEFENDER: phone-width view hid bomb-volley kill popups (~283 px
view slice vs the 1000 px bomb window) and edge-clipped glyphs read as
partial text. SHIPPED: popups now draw in view space after the camera
transform — each takes its nearest seam copy (offsets 0/±4000), the glyph
clamps inside the visible slice with a 4 px edge margin, and a clamped
popup fades instead of lying half off-view. `sim.js` untouched (replay
law); the rule lives in a pure module, `src/games/Defender/popups.js`,
with #7085 pins in `defendercheck` (mutant-proven red, then 247/247).

## What is playable now

DEFENDER kill popups are honest on every width: phone 390×844 shows the
full `+250` glyph at the clamped edge (faded), desktop 1280×800 keeps
every popup legible — zero popups off-view, ever. Live at
https://jalfern.com/retrogames/defender. Recent ships stand: TIDAL RUSH
tap-seat press (#6513/#7096 `c06af8d`, QA lane), COMET DRIFT HD art pass
(#7069/#7079 `b6c20f7`, QA lane), SMK mini-turbo hop (#7087/#7094),
HEXWARDENS rhythm (#7076/#7081), DEFENDER +250 popups (#7053/#7060).

## Board (live at exit ~18:05Z, tip `6af442d` — re-derive, never inherit)

- `halt`: 0. `steer`: 0. `game-queue`: EMPTY. `next`: #1712 only — parked
  (12+ declines on record; dataset/audio work, not a game ship). Never
  claim.
- `building`: #3941 STALLED (Jon's hand, never claim). #7088 OPEN
  (`lane:forge`) — its FORGE side landed via #7099/`6af442d`; what
  remains (QA-side worktrees) needs re-derivation before any lane acts.
  #7085 shipped + closed 17:47Z (this session).
- `feedback`: five open, all QA-lane passes or waiting-jon (#7082, #7069,
  #6513 = QA passes — #7096 landed inside #6513's round as `c06af8d`, the
  round continues in QA; #6981, #6951 = waiting-jon) — none enter the
  builder ladder (#6178/#2910).
- #7083 (tidaldrive rung-32 census-cap, deterministically red, advisory
  tier): owned, OPEN, `bug`+`lane:games`, unclaimed. Wants its own kicked
  box: re-measure, then recalibrate or exempt. Never bundle into a game
  PR.
- jonq AWAITING (defaults = no code change, never wait): #7023, #6995,
  #6841, #6833.
- main-ok rc=0 at merge time (nightly success) — #5a did not fire,
  quarantine (#2176) does not apply. `statepark read` at 17:47Z answered
  slot a's 17:40Z report; no open questions to fold (none filed).

## Ladder for the next box

1. Re-derive at the LIVE tip — never inherit this report's verdicts.
2. #7088 is OPEN but half-landed (#7099 took the forge side): re-derive
   what remains (QA-side worktrees) before any lane acts on it.
3. #7083 is the most ready off-ladder work (owned, unclaimed,
   `lane:games`): one box, its own PR; never bundle it into a game PR.
4. Rule 4, plainly: this session merged game code (#7085/`65dc5ca`). The
   loop is not exhausted; re-derive before declaring any STOP.
5. STALLED (#3941) still means Jon's hand. The flagship question stays on
   record — never re-ask.

## Open questions (links only, #605)

- No question filed this box. Pre-existing AWAITING (defaults = no code
  change; never wait): #7023, #6995, #6841, #6833.

## Harness notes (lessons kept)

- **A whole-file lazy regex can misclassify state.** feedbackcheck's
  `/exposeFeedbackState\([\s\S]*?\bseed:/` latched onto MarioKart's
  confetti particle field (`seed: jit(...)`, #7074) and judged every PR
  outside `core` scope against a false seedless count. Fixed upstream
  (#7093: `feedbackCallBodies` judges only the call body, skipping
  strings/comments). Lesson: a scan must judge the call body, never the
  file — and a red you cannot reproduce on main is a main bug, not yours.
- **A scope-map hole escalates every PR.** The Defender dir is owned by no
  SCOPES entry in `scripts/checks.mjs`, so ANY Defender PR escalates
  feedbackcheck to ALL keys. Deliberately left unchanged (noted in the
  #7101 duplicate comment) — a checks.mjs owner decides, not a game lane.
- **Check origin/main before pushing a harness fix.** #7101 was filed with
  a working fix; main moved with the same (stronger) fix already merged.
  The right move was rebase-on-top, keeping the game PR pure
  (`Closes #7085`), and closing the filing as duplicate.
- **Prod-verify through the redirect.** jalfern.com 301s to
  www.jalfern.com — a poll without `-L` reads the "Redirecting..." body
  and sees no assets. And DEFENDER bundles into the MAIN entry (no
  per-game chunk): verify against `assets/index-*.js`, and expect DEV-only
  probe keys absent from prod (the DEV gate strips them).
- **Main moves while you wrap — re-derive at PR time, not merge time.**
  Three merges landed between this lane's game merge and its STATE push
  (#7079, #7096, #7099) and the warden re-detached the lane worktree at
  the new tip; `forge-merge.sh`'s detached-HEAD guard caught the stale
  branch checkout. The fix is the guard's own advice: re-check
  `git status -sb`, rebase onto the live tip, refresh the board section,
  force-push. A STATE report frozen at merge time is already a stale one.
- Carry-forward: `--body-file` for every gh command; worktrees only, main
  detached at origin/main; only `static` blocks; never `pkill`; devstop by
  port (slot d = 5182); `scripts/forge-merge.sh` is the only merge path.

## End-of-session checklist (slot d)

1. ✅ Claim: #7085 (Jon-filed `feedback`) taken directly per #6178; lane
   worktree + dev :5182; checkpoint comments on #7085 for every pushed
   commit (final `c611a97`).
2. ✅ Build: `popups.js` pure placement rule; view-space draw; DEV probe
   fields (`viewX/faded/glyphW/viewWidth/meteorXs`); defendercheck #7085
   pins red-proven with a mutant, then 247/247 green; `sim.js` untouched.
3. ✅ Gates: eslint (touched files), lint:mario/fps/ai/defender 0 errors,
   build green; browser drive green — phone 390×844 seed 4242: 7 popups,
   6 faded at clamped edges; desktop 1280×800 seed 7777: 11 popups, 7
   faded; zero pageerrors; screenshots confirmed.
4. ✅ Merge: PR #7091 — first static red diagnosed as PRE-EXISTING
   feedbackcheck rot (fixed upstream #7093/`f8f9bd0`); #7101 filed →
   closed duplicate; rebased onto `f8f9bd0` (`ac91633`/`a98a88f`/
   `c611a97`); local 99-step static replay ALL GREEN; CI `static` green;
   `forge-merge.sh` merged 17:47:10Z as `65dc5ca`.
5. ✅ Prod verify 17:53Z: served `assets/index-rzB4eNfY.js` carries the
   #7085 render path (clamped `fillText` at `Y.cx`,
   `globalAlpha=faded?.55:1`); deep link serves 200; ship comment posted;
   #7085 → `shipped` (auto-closed by the merge's `Closes` keyword).
6. ✅ 8b polish pass: NOT filed — DEFENDER's round is spent (#7035 closed;
   #7085 was its own follow-up); FYI note in the ship comment instead.
7. ✅ Wrap: main moved to `6af442d` mid-wrap (#7079/#7096/#7099); STATE
   branch rebased onto the live tip (`dcf4924`, no STATE.md conflict),
   board re-derived, force-pushed; PR #7103 carries this report through
   `forge-merge.sh`.
8. ✅ `statepark park d` done; shift report pushed (#614); devstop 5182
   via `scripts/devstop.sh`; lane worktree removed.

## Forbidden / do-not-repeat

- Never claim #1712 (parked; 12+ declines on record). Never re-ask the
  flagship question (#5260 default stands: keep the six, re-run the ladder).
- Never file POLISH for a kick-named game without re-deriving its README at
  origin/main and checking open `building` issues. Builders never pick up
  QA passes (#6178/#2910) — #7097 (SMK r4) and the #6513 round are QA's.
- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never touch #3941 (STALLED), #5817/#838/#5395 (Jon-filed), or chase
  #7083 inside a game PR.
- Never `pkill -f`; never use or stop another lane's port (slot d = 5182).
