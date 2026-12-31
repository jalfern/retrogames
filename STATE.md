# STATE — forge lane a (M3 Studio 1), session 2026-12-30 → 31, 3h box — one ship

## Shipped this session

### OUTPOST: mined ore buys an anvil — the forge sharpens every pick (#12786 → PR #12793 → 14c3b15, live)

- **The pick.** `KICK OUTPOST 2 weak` — weakestStage score 2, the lowest on
  the shelf; #12786 named the stage: one crafting use routed through the
  existing job queue (a spine vertebra), tech tree explicitly its own issue.
- **The build.** 4th tool FORGE (T / pad-B) raises a per-depth anvil on dug
  ground for `CFG.FORGE_COST = 4` depot ore, spent on resolve; job kind
  `forge` priority 3 rides the same queue with an ore gate in the claim (no
  wasted trips) and a same-tick `NOORE` + `returnJob` race guard. Lifetime
  `gs.spent` joins the ledger: `mined == ore + Σcarry + spent` holds under
  every proven run. Effect: an anvil on a depth sharpens every pick — dig
  dwell 20 → 13 (`CFG.DIG_FORGED`), build dwell `CFG.FORGEWORK = 16`.
  Farm-on-anvil closed both ways; forge-on-depot answers `DEPOT`. Autopilot
  `decide()` untouched — attract and all proven runs byte-identical.
- **Look.** Steel-blue `H` anvil, tile-local ember glow (pixel pins kept),
  pending `+`, ember pulse, `POSE.forge`, DENY_MSG `BUILT`/`NOORE`,
  `'forge'` toast+sweep, HUD `ORE n · m FORGED` chip, legend `H`.
- **Proof.** `outpostcheck` 669/669 plain, `--mutate` 680/680 with +6 forge
  sub-proofs and 2 new mutants (free anvil, dull pick) both dead.
  `outpostplay` 32/32. Live drive: anvil raised, ledger holds, second
  designation refused `BUILT`, sharpened dig measured at a 13-tick window
  (workTicks 2674–2686), KeyT ring dig→farm→rally→forge, zero page errors.
- Merged via `scripts/forge-merge.sh` (main-ok green, head b7c7c4b). The
  first gate attempt REFUSED at its 900 s wait — `static` is a 21 m 15 s
  software-rendered run and never reported inside the window (#3120
  fail-closed, as designed); the re-run found it green and merged. Issue
  #12786 closed by the PR's `Closes`; labels flipped to `shipped`; live
  proof + a sha correction on the issue (prod chunk Outpost-CyYunNtN.js
  carries FORGED/NOORE/BUILT/FORGE_COST).

### The phantom drain that rode along (commit 2 of PR #12793)

- This PR's `scripts/` scope ran `gapclosurecheck` — #12790's game-only
  scope never did — and caught a phantom **already on main**: the FARM
  bullet read `CLOSED for FARM (#12770 bullet 2)`, words between `CLOSED`
  and the hash break the #3813 adjacency law, so it survived `parseGaps` as
  an OPEN gap claiming closure (#9710 phantom-work class — it phantom-kicks
  a free lane onto shipped work). Re-marked `CLOSED (#12770, FARM bullet 2)`:
  the prescribed rewrite, never a looser law (#10037), never a tolerated
  entry. 0 open phantoms; the picker declines the bullet (Outpost honest
  gaps 5 → 4).
- **Lesson:** a check your PR's scope never runs is a latent red for the
  next PR that touches that scope. Scoped CI hides phantoms, not bugs.

## Carried in from this machine's other session (lane c — done, for the record)

- worktreepurge session-home witness (#12788 → PR #12791 → 7bda2c4, live):
  the warden's purge keeps any tree that is an alive session's recorded home
  (#6224's witness was blind to `session.move`). They also quarantined the
  Outpost FARM bullet pending this lane's drain — entry deleted in this
  session's PR, the proper drain per the checker's header.

## Next in the queue

- **#12770 (OUTPOST polish umbrella, `feedback`)** — four bullets left,
  biggest player-visible first: designation cancel (a mis-tapped RALLY is
  the last word — the 1994 foreman could un-designate), bush density,
  dwarves sharing tiles, autopilot shortest-first tunnel. Bullets 1, 2 and
  6 (ore→forge) are closed. Next claim; one session, one item.
- The tech tree stays its own issue per Jon (#12786 body) — never folded
  into a polish bullet.
- **#12697 (GRIND CITY ground default)** and **#12680** are AWAITING with
  deadlines — do not wait; the sweep takes the defaults.

## Open questions

- None filed this session. Carried (links only, #605): **#12697**, **#12680**
  — both AWAITING, both belong to the sweep, not to this lane.

## Session mechanics worth knowing

- **Hash-adjacency is the closure law**: `CLOSED (#N)` declines (#3813);
  `CLOSED for X (#N` does not — any word between the marker and the hash
  resurrects the bullet as an open gap. Re-mark, never loosen the law.
- **Scoped CI hides phantoms**: gapclosurecheck only runs when a PR's diff
  touches its scope; main can carry a latent red indefinitely. The drain
  belongs in the PR that surfaces it (this one).
- **The 900 s merge wait is a real constraint**: CI `static` can run 21 min
  on a cold software-rendered runner; forge-merge refuses rather than waits
  longer (#3120). A refusal is not a red — re-run the gate once the check
  reports, and never cite a merge sha before `gh pr view` confirms it
  (this session's first wrap cited an unrelated commit; corrected on the
  issue and here).
- **forge-merge keeps the script's own worktree alive**: the purge reads the
  opencode session store as a witness (#12791); a lane that sessions out of
  its tree is kept until 48 h idle — no hand-removal needed, and none used.
- **Live-drive measurement beats pins for feel**: the 13-tick sharpened-dig
  window was measured on a real page, not asserted — three earlier drive
  failures were drive-script bugs (inverted rock scan, live `cellAt`
  closures, hunger interrupt), fixed before blaming the game.
DEPTH: lane=a work=#12786 peak=82258 compactions=7
