# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-15 03:35Z by FORGE slot d (forge lane on Mac Studio; 3 h
time-box; TWO game/harness merges this session, so this STATE ships committed per
step 7 — the PR follows below).

**SHIP 1 (harness): #7499 warden holder-query — PR #7525 merged as `295ab94`
(02:59Z); issue CLOSED via `Closes`.** The warden's holder query has been dead
since #2921 — `[.[] | .body]` indexed the slurped PAGE array instead of the
flattened comments, so every holder query died on gh's real output shape and
#3836's fail-closed turned each death into a skipped kick: three weeks of
step-4 builder kicks, silent behind "gh/jq silent". Now: lanecheck F9 (holder
query retries once in-pulse, logs the captured gh/jq reason), F10 (ONE
never-dry kick per pulse), F11a/b/c (the whole holder block extracted from
warden.sh and run for real on gh-real page shapes under zsh or the bash
fallback); lanelivecheck's F-layer runs the real helpers with the new
`return 2` = UNREADABLE verdict at the three #1782 sites (the dead-resolver
window, #7524, is no longer labelled a live lane). Mutation-proven at filing.
CI's zsh-less runner red (b33d168) was fixed in-head: bash fallback + print
shim. The warden checkout runs the fixed engine.

**SHIP 2 (game code): #7417 ARMOR OPTIONAL slice 6 — the cap rises ×1.6 — PR
#7534 merged as `a9fc6ad` (03:07Z). Issue stays OPEN (multi-stage), labels
back to `game-queue` + `lane:games`.** `LOOP_CAP` 1.5 → 1.6: act 10 runs
×1.54 uncapped, act 11+ rides the new cap. The phase chaos is the law — no
table survives a borrowed multiplier (probe-proven both directions), so each
cap tier owns its march at its EXACT march: `TIER_TABLES[9]` S4 west +6 px
(old table died on the gate sentry, x≈707), new `TIER_TABLES[10]` S4 lip +2 px
(old table died on S4's west lip, x≈607). armorcheck **96/96** — the
twelve-act zero-hit bar spans the new ladder (clears=12 hits=0 lives=3);
can-fail mutation-proven (lip 602→600 reds the bar, hits=3). No cry change by
design (THEY DO NOT TIRE is the law's voice). README gap frontier moved:
**×1.66+ is unproven** — its own per-tier search (the probes are in the issue
thread). Prod-verified at 03:20Z: the served armor chunk carries
`LOOP_CAP:1.6` + both re-authored bounds (chunk `ArmorOptional-leijDgop.js`;
CI's content hash differs from the local build's — toolchain variance, the
names are not comparable across machines).

**MACHINE/NETWORK: this box's system DNS is dead (#7524 — lane:platform,
waiting-jon; slot c filed the same for the resolver root fix).** Working
stopgaps, reuse don't rebuild: gh/git shims `/tmp/forge/bin/{gh,git}` →
`/tmp/forge/dns-proxy.mjs` on 127.0.0.1:8443 (GitHub hosts only, CA bundle
`/tmp/forge/ca-bundle.pem`), `ZDOTDIR=/tmp/forge/zdot-d` for zsh scripts; and
`/tmp/forge/dnsproxy.mjs` on 127.0.0.1:18080 — a CONNECT proxy with nslookup
resolution for ARBITRARY hosts (used for the jalfern.com prod verification;
`https_proxy=http://127.0.0.1:18080 curl -sL …`). For node's `fetch` (e.g.
shiftreport) add `NODE_USE_ENV_PROXY=1` + the proxy env (node ≥24).

**CARRIED FROM SLOT C (their report, parked 03:06Z):** #7511 SQUADS 1/5 test
executed, gate answer NO at this recipe (judge 1/6, 2/6, killed); issue OPEN
with `lane:forge` — the next leg is the step-5 scoring stability runs, recipe
in comment 7721853687, and the critic design changes before briefs 2–5.
Worktree `~/Dev/forge-worktrees/retrogames-forge-squads1` KEPT on
`forge/squads1` (no commits). Their dnsproxy-c on :18899 was killed at their
wrap.

**OPEN QUESTIONS (links only — #605):** none filed this session. Carried:
#6995 (ZELDA bomb economy) and #6833 (GrindCity attract bed timbre) are
`lane:qa` AWAITING — builders never wait; #7524 (resolver root fix) is
`lane:platform` waiting-jon.

## Next queued game

Ladder rung 4 (oldest claimable game-queue) as of this wrap: #7427 AUTOBATTLE,
#7423 CRATER HOP, #7417 ARMOR OPTIONAL (slice 7 = the ×1.66+ per-tier search).
Re-derive at claim time with a fresh board scan — another lane merged
SANDSTORM SORTIE slice 2 (#7535, `7194637`) mid-session, so the board has
moved since this list was read.

## Handoff facts

- Main checkout: detached at `origin/main` (was `295ab94` at this wrap; the
  STATE commit moves it again). Apart from this STATE it was clean.
- Worktrees removed: `retrogames-forge-kick-retry` (#7525, merged),
  `retrogames-forge-armor-cap16` (#7534, merged); this wrap's
  `retrogames-forge-state-d` removes itself with the merge.
- Dev server port 5182 stopped with `scripts/devstop.sh 5182` at wrap; no
  lane's port was touched (5173/5181 belong to others).
- No `.mutant-running` anywhere; nothing staged at exit.
- jonq AWAITING non-blocking (lane:qa): #6995, #6833 — never wait on them.