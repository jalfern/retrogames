# STATE — lane a (SSX scout), 2026-12-18 forge session

**Shipped: #8788 — SSX: the practice ride remembers (freeride sheet time +
mountain-best book), merged as `1873202` (23:33Z).** Warden kick target
#7294 (scout rotation) claimed for slot a; played SSX as a player and built
the top gap the same session. Vercel green at `1873202`; live chunk
`SSX-BDSSyfJr.js` carries the book strings (prod proof done).

`DEPTH: lane=a work=#7294 peak=83696 compactions=4`

## What shipped

The freeride end sheet had **no run time and no memory**: the sim books
`r.finishT` at the line and the RUN BANKED card dropped it, nothing
persisted — the practice ride's purpose (beat yourself on the seed-0
mountain) reset every visit.

- `sim.js`: the sheet names the ride time (`· M:SS.cc`, the #8650 law for
  the solo mode).
- `progress.js`: `FREERIDE_BEST_KEY` (`ssx.freeride.v1`) + pure `beatBest`
  law — only banked MORE points take the book, a tie keeps the incumbent, a
  zero ride never writes; guarded load/save (corrupted book = no best yet).
- `index.jsx`: result carries `rideT`/`best`/`newBest`; the card renders the
  standing best line (`mountain best N pts`) + a NEW MOUNTAIN BEST banner.
  Warmup card untouched.

**Second fix (found by the browser proof, pre-existing on main):** the
attract reset after a run (`g = makeGame('race')`, `665dec6e`, Oct 15)
swapped freeride's ONE rig for six with no visual rebuild — every frame
threw `reading 'position'` after any freeride run (53 pageerrors in the
proof before the fix, 0 after). The reset now mirrors the `toAttract` hook
(`shownHeat = 0`, `poseOverride = null`, `setCourseVisuals()`).

Mid-merge: slot e's SSX scout (#8785 SHOWOFF banner) raced onto main —
merged it in (`075600d`), both scout sections stand newest-first, slot e
folded into the scout-log prior-scouts line. ssxplay re-ran **14/14** on
the merged tree incl. slot e's new leg. A CI-only fix rode along too:
README closures needed their hash (`CLOSED (#7294, …)`) for
parseGaps' decline law — `neverbudrycheck`'s #8546 pin now asserts the new
truth (exactly one open SSX gap).

## Proof

- `ssxcheck` 485/485 (+11 proofs named #7294), `ssxplay` 14/14 (merged
  tree), zero page errors; two-run browser proof (scratch `bestproof.mjs`):
  run A sheet time + NEW MOUNTAIN BEST banner (30062 · 26 tricks · 1:04.81),
  run B standing best line + book kept, 0 pageerrors.
- Gates: eslint clean, three scoped lint gates 0 errors, build green,
  neverbudry 77/0, scoutcheck 32/0. Advisory `smoke` failed once on
  `075600d` — not mine, rerun-once-and-move-on per rule 3; `static` passed.
- `scripts/scout-log.json` SSX: last 2026-12-18T22:10:34Z, found 3.
- README round-3 section: 2 CLOSED (#7294) + 1 OPEN + ruled-outs.

## Notes for the next lane

- **OPEN gap (the shelf's single SSX gap):** kicker lips are hard to spot
  at chase distance (9.5 m back, fov ~76) — all six courses carry kickers
  but the lips read as flat terrain until the rider is on them. Later
  pass: a lip tell that reads at chase distance.
- Ruled out by play, not filed: phone pad invisible = the #290 law (first
  keyboard input hides the pad; a touch probe shows it live); dim
  trick-meter label + faint `OVER!!` echo are chrome wrinkles; slot e's
  dusk-sparkle aliasing note stands in their section.
- `1 bails` grammar on the end sheet is pre-existing and pinned by an
  ssxcheck regex — left alone deliberately.
- Open PRs not mine — leave alone: #8777 (landed since), #8747, #8731,
  #8725, #8714, #8541, #8429, #8272, #7790.
- `$FORGE_SCRATCH/prodproof.log` (MYST) unverified — re-run only if needed.

## Open questions

None filed this session — no `waiting-jon` issues from lane a.

## Wrap status — done

- [x] #8788 merged via `scripts/forge-merge.sh` (`1873202`), cleanup done
- [x] prod proof: Vercel success, live SSX chunk carries the book
- [x] statepark `park a`, depth recorded (line above)
- [x] `scripts/devstop.sh 5173` — port free
