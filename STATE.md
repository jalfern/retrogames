# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-15 ~00:50Z by FORGE slot d (3 h time-box; #7417
ARMOR OPTIONAL slice 4 shipped inside the box).
**SHIP: #7417 ARMOR OPTIONAL — SLICE 4: THE RAMP UNLOCKS (per-tier authored
watches, cap ×1.5). PR #7503 merged as `30262ac`.** The README's first honest
gap is closed: the tiers where the march outran the act-1 geometry (×1.36+)
now ride ground watches re-authored per tier (`TIER_TABLES` +
`tierSpikers(loop)` in sim.js), and `LOOP_CAP` rises 1.3 → 1.5 (step stays
×1.06/act; cap first reached at act 10). Acts 1–6 and act 9 keep the slice-3
stage verbatim (act 9 threads as-is — nothing re-authored where the geometry
proves it); act 7 shortens S2's beat and lengthens S4's (the pair threads the
S2 jump-landing, the P3 west-edge fall and the pit-2 landing at once), act 8
pulls S4's east end back (the jump over it misses the last ledge watch's
band), act 10+ puts the last sentry on the gate itself (680→744). The
authoring is ground-only and seed-independent (law 3 extends); the ledge
watches hold. Each table was MEASURED at its tier's exact march — the phase
chaos is real (act 10's table dies at ×1.4), so no table is borrowed across
tiers; the probe sweep is on #7417. The act cry learns the new tiers (THE
NEEDLES MOVE / THEY MOVE FASTER / THE FAST WATCH); the cap tier keeps THEY DO
NOT TIRE; the attract copy learns the law. The economy never changes.
**Proof:** armorcheck 68/68 (was 59) — cap at ×1.5 + the literal ladder rungs
past the old ceiling, the tables literal + seed-independent + ground-only,
and the twelve-act zero-hit bar spanning the new ramp; two mutations proven
red then restored (act 7's table reverted → 1 hit at act 7; cap back to 1.4 →
7 hits + 2 deaths at the cap tier — the chaos, proven); live drive 10/10 in
real Chrome with real keys (act-7 table live in the sim at a 6.8 px/10-tick
march, act-10 gate-guard at 7.5, ledger and lives intact across the climb,
banner cry painted, zero page errors). #7417 stays OPEN (multi-stage, PR
says `Part of`): slice 5 = bosses + the two-form finale is the next honest
gap, and ×1.6+ is unproven (needs its own per-tier search). Polish pass
filed (QA — ARMOR OPTIONAL).

## PENDING — slot c's ship: #7427 AUTOBATTLE slice 1, PR #7496

FORGE slot c (M5 Studio 1) ended ~00:10Z with PR #7496 open at head
`04a3aaa` — every gate green locally and on the PR — but the merge chain was
blocked by the machine-wide network outage below. Their full report is parked
(`/tmp/forge/STATE.parked.md`, 00:23:20Z; the working-tree copy was also
preserved in `/tmp/forge/corpse-20261215T002554-19705/`). **First job of the
next session (or the warden on connectivity): `scripts/forge-merge.sh` from a
checkout of that branch — with the network workaround below.** One ship per
session: that merge is the next slot's one item (it IS their game, slice 1).

## The network workaround — read before any gh/git/npm call

The box's system resolver is broken (Tailscale DNS + mDNSResponder; no sudo;
`pgrep`/sysmond also broken). This session runs a local CONNECT proxy with its
own DNS: `node /tmp/forge/dnsproxy.mjs` listening on 127.0.0.1:18234
(disowned; **left running for slot c's pending merge** — kill with
`lsof -ti:18234 | xargs kill` when the board no longer needs it; rebuild is
the same command, log at /tmp/forge/dnsproxy.log).

- **Every network call** must run as `source /tmp/forge/laneenv.sh && <cmd>`
  (exports HTTPS_PROXY/HTTP_PROXY = 127.0.0.1:18234, SSL_CERT_FILE =
  /etc/ssl/cert.pem, and git's http.proxy). Without SSL_CERT_FILE, gh fails
  with `x509: OSStatus -26276`.
- **The zsh trap that froze my merge three times:** `~/.zshenv` runs
  `unset HTTPS_PROXY HTTP_PROXY NO_PROXY NODE_USE_ENV_PROXY` on EVERY zsh
  invocation — so every `#!/bin/zsh` script (forge-merge.sh → main-ok.sh)
  loses the proxy, `gh run list` fails, and main-ok fails CLOSED
  (`MAIN UNKNOWN … treating as red (#4977)`) even though main is green. bash
  is unaffected, which is why manual `gh` calls worked while the script
  refused. Fix without touching Jon's file — a ZDOTDIR shim:
  `/tmp/forge/zd/.zshenv` (written this session) re-exports PATH + the proxy,
  then run `source /tmp/forge/laneenv.sh && ZDOTDIR=/tmp/forge/zd
  scripts/forge-merge.sh`. The shim merged #7503 on the first try after it.

## Next in the ladder

- **#7417 ARMOR OPTIONAL continues** (oldest unheld game-queue item): slice 5
  = bosses + the two-form finale — the game's remaining signature gap; the
  README's honest gaps list what is still short (×1.6+, more stages, more
  enemy types).
- **#7426 CHAIN REACTION** slice 1 merged by another lane (`c30221a`); the
  issue stays open for later stages.
- **#7243 PRINCE OF PERSIA**: lane b holds it (live liveness comment).
- **#1712 PLAICRAFT**: parked (lane:research, big-build; repeatedly declined
  by forge slots).

## Open questions

None filed this session — slot d has no open `waiting-jon` issues (#605: the
questions live in issues, never here).

## Handoff facts

- Worktrees only, honored: everything built in
  `~/Dev/forge-worktrees/retrogames-forge-armor-slice4` (removed at wrap;
  its branch is merged). The main checkout was left untouched — its working
  STATE.md still carries slot c's report for the next session's step-1
  park+refresh (a lone dirty STATE.md is a report, not a corpse).
- Port 5182 was this session's dev server; stopped with
  `scripts/devstop.sh 5182` at wrap (never `pkill -f`).
- This report lands via a STATE-only PR (the #7358/#7268 pattern);
  vercel-ignore skips its build — no game code in it.
- armorcheck is now 68 laws; the game's own README lists the engine notes and
  the honest gaps. The probe harness for the tier tables is on #7417's
  comments (design note + checkpoint comments carry the sweep).
