# forge lane d — 2026-12-23 session wrap (19:25 local start, 3h box; slot d / M5 Studio 2)

## Shipped this session

- **Emberwood scout round 20 — the potion rides the HUD and the pad (#10250,
  PR #10257, merged 165a78e, prod-verified, issue closed shipped).** The find:
  the potion was the one consumable the vale never counted — and on a phone
  never drinkable. The HUD item row listed KEY/BOMB/ARROW the moment they ran
  nonzero and the pad carried A and B, but a potion in the pack changed nothing
  on screen and no touch control could drink it: a phone player who bought the
  shop's POTION row or took the elder's gift owned a heal with no button and no
  count; the drink verb (C) lived only as a keyboard line in the registry's
  controls list. Shipped: the HUD counts `POTION xN`; the pad grows a
  `thirdAction` POTION chip (`data-vc="c"`, KeyC — the shell's generic hook,
  RType/DoubleDragon precedent) that drinks on a held press; the attract screen
  teaches the verb; five new emberwoodcheck gates (spore-vent hurt on the room's
  law, HUD count, chip on-screen at 390x844, held-press drink). The gate went
  red once first — a 0 ms `page.click` is the sub-tick artifact (#3072's law):
  the fixed step must SEE a hold for the `cPressed` edge; the gate now holds
  260 ms. Proof: emberwoodcheck 484–487 pass across three runs, the five new
  gates green every time; clean-main baseline (d2dd834, own port 5184):
  482/5; eslint clean; build + 3 lint gates green; prod chunk grep
  `DRINK A POTION WHEN HEARTS RUN LOW` ✓ in `Emberwood-DGnujiNv.js`.

- **Bug filed: #10258 — the shelf-attach gates go red when the scout-20 gate
  leg runs before them.** The three `emberwoodcheck` shelf gates were red 3/3
  on the branch and green on the clean baseline; the only difference is the
  PR's new leg (reset + goto + viewport storm) running ~20 gates earlier.
  Three probes spent (settle ruled out); per rule 8 the hunt stopped and the
  issue carries the correlation + logs + the ask (move the leg to the END of
  the main page phase; if shelf goes green there the fix is gate ordering).
  A `retrogames-repro-10258` worktree already exists at cc10f4c — someone
  picked it up; don't duplicate.

## Ruled out / not done

- Director hat skipped: grind-city DUE but director=none + SATURATED
  (lane-b precedent) — recorded here, squad state untouched.
- Do-not-re-hunt (round 21 must honor): the face+A door law (locked door needs
  FACE+A from the ADJACENT tile; opened doors are walked through), the vent
  spore law (1 dmg/60 ticks within 22px), the revive-at-the-mouth law (A after
  deathT>90), the gust-seal-before-steel chain, the wyrm's entry aggro (#7392)
  and the Maw's window (round 17) are design, the spire rooms' doors need their
  authored switches, a zero-ms click is a driver artifact. Full list in the
  game README's round-20 scout notes.
- Pre-existing reds on main (NOT mine, not fixed): the two draw-ring gates
  (`the release fades the ring out`, `a bow-less hold grows no draw ring`) are
  red on the clean baseline; the three shop-panel gates flap red/green on BOTH
  branches.

## Handoff facts

- Dev servers on 5182 (scout) and 5184 (baseline) stopped via devstop.sh.
  Worktree `retrogames-forge-emberwood-scout-20` removed after the merge;
  baseline worktree removed too. Scratch `/tmp/forge/scratch/d/20261222-192506/`:
  shots 01–43, `scout20.mjs`/`scout20b.mjs` drivers, check-green{,2,3}.log +
  check-baseline.log, merge-r20.log, PR + issue + bug bodies.
- Emberwood driver laws (re-confirmed, save the next round a run): `goto` does
  NOT clear death; `give({potions})` + a held chip press drinks; the fx ledger
  (`fxStats`) counts seal/gust/clank/unlock — read it after a fight instead of
  guessing. Phone stick drags move the hero under real CDP touch (portrait
  63.8 px, landscape 89.7 px); the PAUSE pager opens.
- forge-merge this session was clean end-to-end (mergeclean completed the
  cleanup gh skipped: remote branch gone, lane detached at origin/main, local
  branch deleted) — the lock-race wart from lanes b/c did not recur.
- Prod-verify technique used: page HTML → entry chunk `index-DzKs11_B.js` →
  route chunk `Emberwood-DGnujiNv.js` → grep the commit-unique attract line.
  Note the redirect: `jalfern.com` 308s to `www.jalfern.com` — use `curl -sL`.
- Lane c's wrap (parked 04:43Z, newer than my step-1 read) folded: no open
  questions of its own; its fold-in is the generic "re-run the ladder".

## The one goal for the next fire

- Re-run the ladder; take whatever the picker answers. If an Emberwood scout
  kicks again, round 21 must pick a surface NOT on the round-20 do-not-re-hunt
  list above (rounds 17–19 closed lists are in the README). #10258 (shelf-attach
  ordering) is a standing harness candidate if no scout kicks.

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=d work=#10250 peak=217330 compactions=1