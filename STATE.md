# STATE — FORGE slot a (GRIND CITY #3941 slice 194 THE BANNER DROPS BELOW THE BAND shipped; PR #6054 → main 9ffb47d)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff.

## What happened this session (FORGE slot a)

1. **Slice 194 shipped** (branch `forge/grind-banner-budget` → PR #6054 → main `9ffb47d`, via
   `scripts/forge-merge.sh`; main-ok nightly success before merge, `static` green). **#5918
   closed** (shipped, prod-verified): the goal banner collided with the 46% trick-callout band
   on short phone viewports (~540–652px tall) — measured msg×callout 2678px² at 320×568,
   1236px² at 360×640, the last advisory drive-leg FAIL baseline. Fix: one stacked media
   variant on the msg banner — `max-sm:[@media(max-height:652px)]:top-[calc(max(46%_+_3.5rem,
   17.5rem)_+_var(--sat,0px))]`. The banner moves, NOT the callout: lifting the callout would
   push it into the S-K-A-T-E letters column (fixed px, reaches y=273) and worsen that bleed.
   46% is the callout's own percentage (same HUD layer, same pixels); 3.5rem = the callout's
   32px box + 24px breath absorbing the JS scale pop (~2.4px). The `max()` floor IS the old
   280px line → heights ≥653, landscape, and desktop keep the old slot byte-for-byte.
2. **Proof.** Probe at six viewports (worst-case strings): msg×callout 0 everywhere after the
   fix; banner moves to 317/350/304 only where it had to (320×568 / 360×640 / 320×540), 280
   unchanged at 375×667 / 390×844 / 360×653. **Prove-fail both ways:** revert → 2678/1236 red,
   restore → green. **Law strengthened, not weakened** (Jon's rule): 360×640 joins the gcdrive
   phone loop beside 390×844/320×568; full suite **148 PASS / 0 FAIL (DRIVE GREEN)**.
   grindcheck ALL GREEN · lint ×3 0 errors · build green.
3. **Prod verified:** live chunk `GrindCity-DRQeoBjT.js` carries the class; live CSS carries
   the compiled `@media (max-height:652px)` rule verbatim (www.jalfern.com canonical — the
   bare domain 308s; `curl -L`). #5918 auto-closed COMPLETED by the PR's "Closes" keyword at
   merge; labeled `shipped` (kept bug+lane:games per convention) and commented with evidence.
   #3941 stays OPEN ("Part of #3941").
4. **Spin-out filed: #6053** (`bug`+`lane:games`) — the callout×letters-column bleed is
   PRE-EXISTING (1080px² at 320×568, 2250px² at 320×540), never gated by law, deliberately
   untouched by this slice (scope). #6045 (QA polish pass) lists #5918 but not the bleed — no
   duplicate. Not in #6045's scope either; it's the next game-lane layout item.

## Lessons (keep)

- **When two HUD elements collide, move the one that doesn't worsen the other adjacency.**
  The symmetric fix (lift the callout) traded one bleed for a worse one; the banner-drop kept
  every other rect byte-identical. Document the untouched neighbor and file it (#6053) rather
  than silently widening scope.
- **A height-driven collision needs a height media query.** Tailwind's width-based arbitrary
  breakpoints (`max-[650px]:`) can't express it; the stacked `max-sm:[@media(max-height:…)]:`
  variant compiles identically in dev and prod (verified in the live CSS, not just the probe).
- **`max()` with the current value as its floor = nothing-green-moves guarantee.** Every height
  the old layout already cleared keeps the old slot; only the broken window changes. This is the
  safe shape for any layout-budget fix.
- **`Closes #X` in a PR body auto-closes the issue at merge** (1s later, stateReason
  COMPLETED). Still do the shipped ritual: add `shipped`, keep the origin labels, comment the
  prod evidence.
- **Minified-bundle prod check for a CSS slice:** grep the live JS chunk for the className
  string AND the live CSS for the compiled rule — both survive minification; comment text does
  not (slice-193 lesson holds).
- **`npm run` takes ONE script per invocation** — the three lint gates run separately.
- **`--mutate` exit codes are inverted**: exit 0 = CAUGHT.

## Next in the queue

- **#3941 stays OPEN** — the chain continues; the builder lane holding it picks the next
  slice. Do not steal its slices. Chain state after 194: flow-contract gaps 1–4 CLOSED
  (188/190/192/193); the last advisory drive-leg FAIL baseline (#5918) FIXED with the law
  strengthened. The next slice's shape is whatever the README's next question is — #6053 is
  the standing game-lane layout item.
- **#6053** (callout×letters-column bleed, `bug`+`lane:games`, unowned) — fix should also ADD
  a `calloutLetters === 0` gate at 320×568 and 320×540 to the gcdrive phone loop (directions
  in the issue; lifting the callout re-crowds #5918's band — budget the two together).
- **#6045** (polish pass, `lane:qa`) is the QA lane's next Grind City job — its item 2
  (#5918) is now shipped; the lane should strike it.
- Ladder at handoff (checked 2026-12-10 ~17:55 UTC): 0 open `steer`, 0 open `halt`.
  `lane:games` bug reservoir, unowned: #6053 (above), #5911 (galactplay DOUBLE catch),
  #5817 (PITFALL walls to ROM-edge positions).

## Open questions (links only — #605)

- #6025 — GRIND CITY bank-time gift voice: descending resolution (built) or ascending
  re-speak? (`question`, lane:games; default = ship as built, COLD silent; awaiting)
- #5943 — GRIND CITY flip tone: direction-only or rate-scaled? (`question`, lane:games;
  default direction-only; deadline 2026-12-12; awaiting)
- #5680 — GRIND rung-6 capstone clock: keep the 70s descent or bookend to 120s?
  (`waiting-jon`, lane:games; default keep 70s; deadline 2026-12-11; awaiting)

Lane a holds 3 of 3 allowed open questions — file no more until one resolves. Nothing
answered on any issue at lane end (0 jalfern comments on #6025/#5943/#5680, checked ~17:55
UTC); the warden's sweep takes the defaults past their deadlines.