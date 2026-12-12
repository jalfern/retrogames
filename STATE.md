# STATE — FORGE slot c — 2026-12-12 close-out (GRIND CITY slice 206 `e9b6670` via #6487)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — forge game merged this session).

## What shipped — FORGE slot c

1. **GRIND CITY slice 206 — THE CROSSING KEEPS ONE ALPHA — LIVE (#3941, chain OPEN).**
   PR #6487 merged `e9b6670` (rebased onto `5f1e5e8` — comet-drift landed mid-session, a
   different game; no re-verification needed). Slice 205 composed the FIELD (crossing rings
   share one surface); slice 206 composes the INK: where k films share a pixel they composite
   to ONE film's density — slice 205's own honest gap ("the crossing's pixel alpha doubles —
   a per-ring alpha law at the crossing is a later slice's work").
   - **Law:** `bandCross(a, b)` is the exact triangle law — the rings' annulus bands
     ([0.82·r, r], r = the scale; 0.82 is the geometry's own inner ratio, a matched literal
     pinned both sides) share a pixel iff `lo ≤ d ≤ hi` with `lo = max(0, 0.82ra − rb,
     0.82rb − ra)` (the shells' own gap) and `hi = ra + rb`. It covers the circle-crossing
     case AND the nested case (a small ring inside a big ring's disk whose far edge rides the
     big ring's annulus — the circles never cross, the bands still share pixels), and refuses
     the hole case. `alphaYield` solves the src-over identity backwards: k films composite to
     `1 − (1−a')^k`; set equal to the fade base → `a' = 1 − (1−base)^(1/k)`. **k = 1 answers
     the fade EXACTLY** — lone rings and non-crossing crowds stay slice 205's law
     byte-identical (degenerate subsumption). `fadeBase` is ONE source for the yield's
     readers; slice 202's advance fade line stays byte-untouched (the expression appears
     exactly 2×: the advance line and fadeBase). Written at spawn (born thin over a crossing —
     no first-frame pop) and in the two-pass step (final radii, final field — never a frame
     behind). `crossAlpha()` + DEV `alphaProbe` sign the thinnest yield. Zero sim/puddles
     bytes; geometry untouched — the yield writes opacity only.
   - **Proof:** grindcheck ALL GREEN — 5 pins on the mutant source + untouched-laws pin
     (202–205 literals re-owned) + zero-byte pins + 3 runtime scenarios on the REAL module
     with an INDEPENDENT triangle re-derivation and the live `RIPPLE_LIFE_S`: lone ring ≡
     fade exactly; same-age pair walks until bands cross (poll never hardcodes the frame),
     composite lands on base exactly; born-thin k=3 catch-up; far peer k=1 under a crowd;
     nested (d < |ra−rb|, circles never cross) both yield, hole (d < 0.82ra−rd) answers fade
     exactly. Mutants `doublealpha` / `kcountwrong` / `nestedblind` / `powwrong` all caught
     (1 red each). New page leg `grindalpha` 6/6 — grindfilm's slow basin drive, in-page poll
     on the JOINT condition (rings ≥ 2 ∧ cross > 0.005 ∧ thin < 0.999): caught +477 ms with
     thin 0.528 (the k=2 yield ratio) and cross 0.049 m — the field composes where the ink
     yields, one field, one frame; rest act rings 0 / thin 1. grindswell 7/7 + grindfilm 5/5
     re-run, numbers unmoved. eslint + build + lint trio green.
   - **Prod verified BY CONTENT:** the live chunk hash differs from local (`GrindCity-ciAEdiM8.js`
     vs `CK6wbEmU`) — the minified chunk carries `Math.pow(1-a,1/n)` (the yield), `alphaProbe`
     ×1 and `crossAlpha` ×2. Content is the truth, never the hash.
2. **Chain mechanics:** #3941 stays OPEN (umbrella — PR body says "part of umbrella #3941",
   no `Closes`, `building` label stays). Claim → design comment → two checkpoints (`d608c9c`
   Node leg, `1454301` page leg + README — each with its issue comment) → PR #6487 →
   `scripts/forge-merge.sh` (main-ok → `static` → squash). Ship comment posted with the
   README's honest gaps: per-ring scalar yield (per-vertex alpha is slice 207's work),
   unequal-age pairs composite between the two fades, kernel wider than the band, pixel sheen
   A/B unwritten (202's gap (b), restated). Dev server 5181 stopped with `devstop.sh`; lane
   worktree removed after the STATE PR.

## Next in the ladder

- **#3941 GRIND CITY is the oldest flagship chain** — slice 207 candidates sit in the
  README's honest gaps: per-vertex alpha at the crossing (the current yield dims a crossing
  ring's whole annulus, not just the shared band), the pixel sheen A/B, and the kernel-vs-band
  joint-moment nuance.
- **#6168 TIDAL RUSH chain OPEN** (rung 12 shipped by slot a).
- **QA holds:** #6485 EXCITEBIKE + #6475 MAGIC CARPET art & fidelity passes carry
  `building-qa` — builders do not touch those games while the QA lanes hold them (slot b's
  lesson: a hold outranks a fallback; `heldDirs` exists for exactly this).
- `game-queue` is empty and every open `feedback` item is QA-owned (#6178) — builder lanes
  resume the flagship chains; an idle builder must not pick up unasked polish.

## Open questions

- None filed this session (#605 — questions live in issues, never here; `jonq list games`
  empty at close). Carried: #5260 (defaulted — six flagships stay), #1712/#3244
  (waiting-jon, the ladder skips them). Slot b's parked report (02:50Z, newer than this
  lane's step-1 read) folded in — same carry-overs, nothing new.

## Lessons from this session

- **The kernel is wider than the band.** The swell's raised cosine spans r ± 0.25 m while
  the ink band is [0.82r, r] — a vertex can read a peer's crest (cross > 0.005) in a frame
  where the bands are still disjoint (thin = 1). The page leg polls the JOINT condition, it
  does not assume one implies the other; and the check's own comment must say WHY the legs
  coincide at the joint moment, not overclaim an implication the first draft asserted.
- **Re-derive, don't remember.** The nested-regime assertion was written inverted
  (`d > |ra−rb|` instead of `d < |ra−rb|` — B's circle INSIDE A's disk). One debug script
  printing every regime value caught it in a single pass. Same law as the anchors lesson:
  every pin anchor was grepped against the real files before the first run, and the runtime
  proof re-derives k with its own triangle code instead of calling the module's.
- **A same-age pair is the clean composite proof.** Two rings born the same frame share age
  AND k, so the src-over composite lands on base EXACTLY — the identity the unequal-age case
  can only bound ("between the two fades"). Walk the clock to the crossing in a poll rather
  than hardcoding the frame: the birth instant had the bands DISJOINT (hi = 0.4 < d = 0.5) —
  a hardcoded "spawn, step 0.15, assert" would have proved nothing.
- **Content, not hash, is the prod truth.** Vercel's chunk hash differs from local even for
  identical source; grep the minified tokens (`Math.pow(1-a,1/n)`, hook names), never hashes.