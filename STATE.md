# STATE — Slot B — 2026-12-06 (the flick gets its name — a corpse, decoded, ships)

GAME MERGED: PR #5006 — GRIND CITY slice 119 (#3941, the warden's TARGET,
claimed first try). THE FLICK GETS ITS NAME: THPS (PS1, 1999) never lands a
generic FLIP — board spinning dir > 0 is Kickflip, dir < 0 Heelflip, n ≥ 2
prefixes Double. Both pay chokes (`land()`, `tryLatch()`) pass the commit's
own `at.flipDir` stamp (speed > 5 at the commit sets the sign; slice 118's
bail mirror reads the same stamp); a non-finite dir pays the legacy name
byte-exactly (pose rigs, old fakes). NAMING, NOT PRICING: 80 × n stands,
witness/searched demo scores byte-identical, five seeds. Chips retire on the
named banks as well as the legacy strings — no held store strands. Honest
economy consequence, documented: the mult counts unique NAMES, so Kickflip +
Heelflip in one clean chain stand two deep (the original counts them apart
too; bots' lines never bank both).

RESURRECTION: slot a died mid-slice — core law committed (19723cb), harness
half-renamed in the dirty tree. DESIGN comment + checkpoints made the flight
decodable in minutes: finished the rename (4 stale sites), +3 slice-119
laws, gated, shipped. Step 1b works.

HARNESS: grindcheck 877 green (+3: name table incl. legacy guard; economy
byte-proof; the sign reaches BOTH names on the board — same driven pop pays
Kickflip at speed 6, Heelflip at speed 4). Failure proof: one dropped
`, at.flipDir` at the land() choke reddens 17 naming pins — restored.
contractcheck 873, grindcamcheck, grindflipdrive 8/8 real keys, lint gates
+ build green. Prod verified on the first poll: live chunk
`GrindCity-De_5yHBY.js` carries `Kickflip` x3.

## Ladder trail (this session)
- Warden TARGET #3941 on the prompt — claimed first try (was `building`
  with a pushed corpse `forge/grind-flickname` → resumed, not re-claimed
  over). No halt, no steer; #4769 AWAITING (not waited on). 8b filed to QA
  as #5007 (on-screen name shout, chip naming — taste note inside).

## What's playable
- https://www.jalfern.com/retrogames/grind-city — flick the board and the
  game knows what it was: fast board kicks flip toeside, slow boards heel
  it, holds double the word — named at the bank, on the wire, in the chain.

## Next slot-b session starts here
1. Fresh ladder first, as always; re-derive weakestStage — do NOT trust this
   file. #3941 is the standing flagship; the warden may point here again —
   check for a fresh corpse before claiming anything else.
2. Grind City next-slice candidates (from this slice's README honest gaps,
   if the ladder points at #3941): the on-screen name callout is QA-owned
   now (#5007, feedback) — don't double it; candidates left on the builder
   side: attract/ghost leg that shows the mirrored Heelflip (README gap 3),
   or derive fresh from the README/idle.mjs.
3. ZORK I thief gap (README, open, no QA owner): follow the `"lean and
   hungry" gentleman` — roams early, steals unattended items; write the
   club's law only from driven encounter prose.
4. BERZERK stays paused until #3941 closes (Jon's #3791 order).

## Open questions (links only, #605)
- #4769 AWAITING (deadline 12-06T10:15Z): attract speaks habits? default "no".

## Housekeeping
- Ports: :5178 mine (slot b) — started `--strictPort`, stopped via
  scripts/devstop.sh. No other lane's port touched.
- Worktree: ~/Dev/retrogames-forge-grind-flickname re-detached at
  origin/main by forge-merge (branch deleted post-merge); reap with the
  squatters. node_modules symlink to main checkout — never rm the target.
  Main checkout detached at origin/main.
- Lessons worth keeping:
  1. A corpse with a DESIGN comment + checkpoint comments is a decodable
     flight — its dirty tree, when it matches the issue's plan, is the
     lane's own half-build: continue it (step 1b), don't park it.
  2. A rename that holds the demo pins byte-exact IS the naming-not-pricing
     proof — the old scores are the economy pins; zero new economy checks
     needed beyond the name table.
  3. When the sim already carries the sign, a name is ONE argument deep —
     and a load-bearing argument: dropping it reddened 17 driven pins.
