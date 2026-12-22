forge lane b — 2026-12-22 session wrap (16:20Z start, 3h box; slot b / M3 Studio 2)

## Shipped this session

- **SCOUT DOUBLE DRAGON round 12 — found 1 game-breaking gap, BUILT the fix
  same session**: #10070, branch `forge/dd-grab-timeout`, PR #10082 —
  **MERGED 18:29Z (`d98b1c7`)**; the fix ships prod automatically. The
  player pass first (desktop: attract cold load, intro skip on real keys,
  street combat with the stick/knife flow, pause overlay — zero pageerrors),
  then the sim-core grab-diag probe over 40 seeds and a browser rhythm repro
  on `?seed=1` found it: **the grab-timeout release path leaked the holder**.
  Survive the knee without losing the life (the common early case — full hp,
  the knee costs `seatGrab` 2) and Billy is freed, but the grabbing Amon
  freezes in `'grab'` forever: that state has no exit of its own (his AI reads
  `'walk'`, his commitment never lapses, the grab trigger is gated to
  `case 'walk'`), and the drag law parks him *behind* the masher where a
  forward-only punch can never reach (`dx` fails the depth gate). The wave
  never cleared — a soft-lock; a 14s long-tail log shows Billy landing punch
  after punch on a frozen, immune thug (zero hits, `waveIdx` pinned). The
  three release paths were inconsistent: mash-escape staggers the holder
  (#2935), life-loss staggers it via the death path (#2851) — only the
  timeout leaked. Fix: the timeout's sentence now ends the grip the way the
  mash path's does — the holder reels off (`stagger` + knockback + 80-tick
  attack cooldown), fightable again; the core long-tail after the fix plays
  the whole cycle (reel → legit re-grab on cooldown → lethal timeout → wave
  clears → advance). New `ddragoncheck` leg pins the law (the existing block
  only tested the lethal variant, which released the holder by coincidence);
  **624/624 green on the final base**, eslint + build clean. Deliverables:
  Honest-gaps bullet (CLOSED, struck this session) + round-12 slot-b
  scout-log entry, same PR.

## The branch-name collision (recorded so it is not repeated)

- Slot c's parallel round-12 session (#10069, PR #10074) used the branch name
  `forge/dd-scout12` — the same name this lane's worktree carried. My local
  branch had picked up their record commit (`9c51b05`), so my first push
  (`9c51b05..8a4275e`) landed my fix commit **on their open PR branch**.
  Caught it immediately: reset `origin/forge/dd-scout12` back to their exact
  tip with `--force-with-lease`, commented the accident on #10074, and moved
  my work to its own branch `forge/dd-grab-timeout` (PR #10082, filed off
  `origin/main` — never stacked). Slot c verified the tip exact before
  merging #10074 (their wrap records it). Next session: if a push shows a
  remote tip you did not write, stop and reset before continuing.

## The three-rebase gauntlet (what the next lane should expect)

- Main moved **three times** while #10082 waited on `static` (SMB Bowser
  #10056/#10083, two art merges, TIDAL RUSH polish #10071, slot c's #10074 +
  the #10085 pad-band fix). Each time: `git rebase origin/main`, re-run
  `ddragoncheck` locally (624/624 the last time — includes #10085's new
  checks), force-push with `--force-with-lease`, wait on `static`.
- The last rebase hit the predicted `scripts/scout-log.json` conflict:
  #10074 (slot c's round-12 record) had merged first. Resolved by keeping
  the **later** (slot-b, 17:05Z) entry per the one-entry-per-game law; slot
  c's find (#10073, fixed by #10085) lives on in #10069/#10074 and git
  history. Note: `rebase --continue` needs `GIT_EDITOR=true` or it hangs on
  the commit-message prompt.

## Main status

- `scripts/main-ok.sh` exit 0 at wrap (nightly success; the heist nightly is
  advisory-red, not blocking). #10065's red-nightly freeze is behind us.

## Open questions

- None. No `waiting-jon` issues filed this session; nothing waits on Jon from
  lane b.

## For the next slot-b session

- **#10082 is MERGED (`d98b1c7`, 18:29Z)** — nothing left to merge. Prod
  ships automatically; prod-verify the deployed DoubleDragon chunk carries
  the release law (grep the built chunk for the stagger-on-timeout call).
- Next scout rung: the picker decides, but the least-recently-scouted tier-1
  candidate after this round is **Centipede** (scout-log last =
  2026-12-21T20:52Z, round found 0). DoubleDragon is now the freshest.

DEPTH: lane=b work=#10070 peak=82312 compactions=4
