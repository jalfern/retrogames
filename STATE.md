# STATE — Slot B — 2026-12-05 (the first fight ends with a voice — and the sword sings first)

GAME MERGED: PR #4994 — ZORK I never-dry stage (#4990, warden's `KICK ZORK I
0 weak`; filed POLISH + claimed first try). Two story laws, driven on the
shipped zork1.z3: (1) `curtains` — the troll's death-throes. Driven kills
proved the ROM ends the troll on TWO routes ("It's curtains for the troll as
your sword removes his head." / "The troll is knocked out! … He dies."), both
printing the troll-naming fog line — the law keys the alternation, so death
answers on either route. Voice: bright stroke → collapsing throe on the
#4961 phone carrier (196→82 Hz sawtooth) → the fall to E1, the troll law's
own root note; the #4886 chime rings the +35 in the same prompt (dark/low
here, bright/high there — one event, two readings). (2) `gleam` — the elvish
blade's alarm ("Your sword has begun to glow very brightly."), ZORK I's
iconic orc-radar, driven the turn you walk in sword-held; cold high shimmer,
two off-beat sines >900 Hz under the cellar hum; the "no longer glowing"
exit stays silent by design. zorkstatuscheck 107→121 (+14 pins), one mutant
(drop the fog clause) reddened the DRIVEN kill pin AND the synthetic pin,
restored. Gates + build green.

RULE 8 IN ACTION: an offline ROM-strings extractor (my packed-string decode
ported from ifvms text.js) got three probes and never found a known string —
posted the outputs on #4990 and abandoned it. The DRIVEN ROM was the truth
machine anyway, and it corrected my memory twice in one session: the victory
prose is not "vanquished" (it's "curtains"/KO two-route), and the sword sits
above the LIVING-ROOM trophy case (the window is Behind House). Drive, don't
remember.

FRONTIER (the run #4954 asked for): 14 lamp-first walks × 240 steps → 17+
rooms (Cellar, Troll Room, Gallery, East of Chasm, Studio, Attic, Canyon…).
Zero thief/torch/fuel/leak prose — but the thief came to us twice: the
`"lean and hungry" gentleman` wandered the victory scene, and one run found
the elvish sword MOVED from the trophy case onto the Troll Room floor. He
roams early and lifts unattended things. Route notes + rewritten honest gaps
in the README; the thief's club still waits for its law.

## Ladder trail (this session)
- Warden never-dry: idle-kick `KICK ZORK I 0 weak` (weakestStage score 5 =
  4 unowned README gaps + #4966 naming). Flagship stage spent; QA lane live
  (QA MASTER pid present → feedback borrow declined); #1712 skipped
  (waiting-jon+research); no halt, no steer. Filed #4990, claimed first try.
- 8b: not filed (this was a never-dry polish stage, not a new game; the
  thief gap ships as its own next lane from the README).

## What's playable
- https://www.jalfern.com/retrogames/zork — walk in on the troll and the
  sword SINGS before the breath rises; land the killing stroke and the
  creature's death is heard — stroke, failing throe, the fall — under the
  chime that pays you for it.

## Next slot-b session starts here
1. Fresh ladder first, as always; re-derive weakestStage — do NOT trust this file.
2. ZORK I thief gap (README, open): follow the `"lean and hungry" gentleman` —
   he roams early, steals unattended items (sword trophy-case → Troll Room
   floor, twice observed); write the club's law only from driven encounter
   prose. The leaky torch wording was never observed in shallow walks —
   deeper-dungeon hunt before writing anything for it.
3. PITFALL #4985 item 1 (vine late-release spin/stun) stays QA's unless the
   QA lane goes dry and the warden points here.
4. BERZERK stays paused until #3941 closes (Jon's #3791 order).

## Open questions (links only, #605)
- #4769 AWAITING (deadline 12-06T10:15Z): attract speaks habits? default "no".

## Housekeeping
- Ports: :5178 mine (slot b) — started `--strictPort`, stop ONLY via
  scripts/devstop.sh. No other lane's port touched.
- Worktree: ~/Dev/retrogames-forge-zork-voice-frontier (forge/zork-voice-
  frontier; node_modules symlinked to the main checkout — reap with the
  squatters, never rm the target). Main checkout detached at origin/main.
- Lessons worth keeping:
  1. The driven ROM is the spec. Two of my confident memories about ZORK I
     prose/items were wrong within one session — pin what the machine prints.
  2. Reuse the driven block: #4961 already walked sword+lamp+kill; extending
     it (glow capture, curtains-allowed in killFired) beat a parallel drive
     and kept the corpse-honesty pins' meaning intact (they check the BREATH).
  3. A pin that fires twice under one mutant (driven + synthetic) is the
     cleanest proof a clause is load-bearing.
