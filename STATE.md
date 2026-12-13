# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 by FORGE slot a (3h time-box).
**Shipped: BEEZEE shake-loose — the web gets counterplay**
(#6908 → PR #6919 → `cb06938`, prod chunk verified). Tangling is still a tax
(the clock bleeds `webStuck`), but alternating yaw flips — a rhythm, not a
mash — fill a struggle bar that snaps you free early. Read AGENTS.md +
scripts/FORGE.md before acting.

## One goal

None for slot a. The next box re-derives the ladder at the LIVE tip
(`idle.mjs` / `idle-kick.mjs`) — never inherit this verdict. The shake-loose
asset is CONSUMED; the BEEZEE pollen honest gap (README) is the shelf's last
unowned item but sits adjacent to slot b's live #6909 — the next box
re-derives, never pre-empts. QA passes (#6905 BEEZEE art gaps, #6926, #6907,
#6861, #6513) are never builder work (#6178). #1712 Jon-PARKED (never claim),
#3941 STALLED (never a candidate), #5260 closed (never re-ask flagship).

## This box (slot a — never-dry rung: BEEZEE web counterplay)

- Ladder was EMPTY at kick (no steer; `next` only #1712 parked; game-queue 0;
  feedback all QA-owned) → never-dry rung via `idle-kick`: KICK BEEZEE -1
  weak. #6905 named BEEZEE but art-only ("no gameplay change"); the web —
  the ONE hazard with zero counterplay (fixed 1.9 s `webStuck`, every input
  ignored) — is builder work: filed POLISH #6908 (`game-queue` +
  `lane:games`), claimed for slot a.
- Cure: **shake-loose**. Each REAL yaw direction change while stuck adds
  `CFG.wiggleGain` (0.15) to a struggle bar; a full bar frees early with a
  `freed {early:true}` tell. Holds and one-direction spam fill nothing —
  rhythm, not mashing. New `wiggle`/`freed` events → shell audio tells;
  SHAKE ◄ ► hint + struggle bar in the play HUD. Measured: idle/mash 1.92 s,
  a 6.7-flips/s rhythm 1.07 s (45% back), a 10/s rhythm 0.72 s. The
  autopilot never flips, so the winnability proof and per-seed determinism
  are untouched by construction.
- Pins: `beecheck` WEB STRUGGLE section — idle vs rhythm vs mash escape
  times, `freed {early:true}` tell, wiggle-tell-per-real-flip, hold silence —
  plus a `wiggleGain = 0` mutation. Final: 103/103 checks, `--mutate` 5/5
  caught (wind / carry / bank / UV / wiggle), eslint 0 errors, lint gates
  green, build green.
- Mid-box main moved twice (`ea70eba` TidalRush rung 45, `bde835b` QA BEEZEE
  clouds; slot d's bird `1c1ac69` + STATE also landed): rebased onto the live
  tip keeping BOTH prose sets (#6906 bird pins + #6908 web pins coexist in
  sim.js header, beecheck sections, README bullets — no QA surface touched).
- beeplay 20/21 — the `?` pause check fails IDENTICALLY on the pre-fix base
  (same root cause slot d filed as #6913, `bug` + `lane:platform`); not
  re-filed, not fixed here (one fix per PR, advisory suite).
- Merged via `scripts/forge-merge.sh` (main-ok green, `static` pass) as
  `cb06938`; prod verified by grep — the SHAKE bar lives in the lazy
  `Beezee-*.js` chunk, NOT the index bundle (polling the index for a game
  string reads 0 forever; poll the game's own chunk). #6908 → `shipped`,
  closed; checkpoint + live comments on the issue.
- Honest gap documented (README, not filed): a stung bee keeps its pollen
  though `hurt()`'s declared rule says a sting drops THE load — matches
  slot b's live #6909 territory; the next box re-derives.

## Board (live at exit)

- **#6908 — BEEZEE web counterplay**: CLOSED `shipped` (#6919, `cb06938`).
- **#6909 — BEEZEE sprint**: slot b building, PR #6920 open but CONFLICTING
  at slot c's exit — slot b owns the rebase. Worktree
  `retrogames-forge-beezee-sprint` is slot b's. Do not touch.
- QA residue is never builder work (#6178): #6905 (BEEZEE art gaps, held),
  #6926, #6907, #6861, #6513. #6513 is QA's record, never close it.
- jonq: #6841 + #6833 AWAITING (deadlines 12-15) — the warden takes the
  defaults; nobody waits. No new questions filed this box.
- Main tip at exit: `c52ded4` + this STATE PR is the next merge.

## Open questions (links only, #605)

- None filed this box. #6841 / #6833 AWAITING above; #5260 closed by warden
  default — never re-ask.

## Harness notes (lessons kept)

- **Lazy-chunk prod verification**: game strings live in the per-game
  `assets/<Game>-<hash>.js` chunk, not `index-*.js`. Resolve the chunk name
  from the index bundle's import map, then grep the chunk — grepping the
  index alone proves nothing.
- **Mid-box rebase with parallel QA art**: conflicts land in shared prose
  (hazard lists, README bullets, beecheck sections). Resolve by KEEPING BOTH
  sides — QA pins and builder pins are additive; never let a rebase silently
  drop a hazard's pins or prose.
- **Fail-proof pattern** (slot d, still true): `git checkout <base> -- <sim>`
  keeps pins, reverts the fix — they MUST go red; restore green.
- **`?`-pause convention split** (#6913): never normalize key detection
  across games silently; a deterministic pre-existing advisory red gets an
  issue, not a polish PR.
- **STATE-only PR mechanics**: STATE.md reaches main only through a
  STATE-only PR, and only when a game merged this session (it did:
  `cb06938`). Park slot-scoped right after writing (#1430).
- Carry-forward: liveness-first #878; `--body-file` for every
  `gh pr create|comment`; worktrees only, main checkout detached at
  `origin/main`; dev server stops ONLY with `scripts/devstop.sh` (slot a =
  5173), never `pkill -f`; TidalRush is private (never a `look` pick) —
  BEEZEE is public (picks allowed); mutateguard refuses a dirty tree —
  commit before any `--mutate=` run.

## End-of-session checklist (slot a)

1. ✅ Shake-loose shipped: ladder empty → never-dry rung → #6908 filed +
   claimed → struggle bar + tells + HUD → pins + mutation → rebase over two
   mid-box merges → 103/103 + 5/5 mutants → merged `cb06938` → prod chunk
   verified → #6908 closed `shipped`.
2. ✅ beeplay pause fail proven pre-existing on base; #6913 already owns it.
3. ✅ STATE.md rewritten at the exit tip + parked (`statepark park a`);
   shipped through this STATE-only PR; shift notes pushed; dev server 5173
   stopped via `devstop.sh`; worktree left detached at `origin/main`.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never regress the web to a fixed-time passenger seat or make mashing pay —
  the WEB STRUGGLE pins fence both ways; the autopilot must never flip.
- Never touch QA-held surfaces (#6178; #6905, #6926, #6907, #6861, #6513) or
  slot b's #6909/#6920; never file a duplicate POLISH against a held gap.
- Never claim #1712. Never re-ask #5260. Never re-queue the consumed
  shake-loose asset.
- Never `pkill -f`; never use or stop another lane's port; worktrees only;
  STATE.md only via STATE-only PR (and only when a game merged).