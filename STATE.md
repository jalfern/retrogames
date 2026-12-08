# STATE — Slot A — 2026-12-08 (GRIND CITY: the purse buys speed)

**TARGET was #3941** (STEER — GRIND CITY is the new flagship, SSX-level; warden-assigned):
claimed via `scripts/forge-claim.sh 3941 a`. ONE merge: PR #5551 → 1a83029.
#3941 stays **OPEN** (multi-stage STEER — this is one slice of the flagship push);
it completes #3406 ("more inherent momentum"), already CLOSED. Slot B's #5517
(chip-honesty) surfaces untouched: `grinddare`/`grindhunt`/`grindsimmer` scripts and
the `simmer-chip`/`flash` DOM were read-only for this lane. Slot B shipped their own
**slice 154 — THE BITE GETS TAUGHT (#5517)** first (#5554); this branch rebased onto
main and was renumbered **154 → 155** before merging — slot B's 154 stays theirs.

## What this session built — slice 155, THE PURSE BUYS SPEED (PR #5551)

Slice 135 made the rung kick back; slice 155 makes the **purse** do the same: the
survived dare's cash buys the roll. Purely additive on the presentation/mechanic
edge — RUN_V stays 12, the replay wire is frozen, zero new persistent state.

1. **The kick at the clean-landing pay site** (`sim.js`): inside the same
   `darePeak >= TELL_WARN` block that pays the byte — after the money, before the
   consumption — `speed += min(DARE_KICK_CAP, DARE_KICK_BASE + dare × DARE_KICK_RATE)`,
   double-clamped at MAXV 11.5. Constants ride the rung ladder's own family:
   **BASE 1.2** (slice 135's entry word), **RATE 0.003** m/s per point (288 → 2.06,
   428 → 2.48), **CAP 2.5** — which binds above 433 pts, past the measured band
   (260–428; the simmer's own cap keeps the real purse under the safety word). The
   clean side is by CONSTRUCTION: the bail returned above the site and both burn
   paths zeroed the peak, so only a dare that came home on two feet ever pays — the
   forfeit mirror stands without a single new guard.
2. **The voice rides the APPLIED delta** (`index.jsx`): `darekick:<m/s>` is
   `toFixed(2)` of the granted kick, gated `applied > 0` AFTER the MAXV clamp — a run
   at the ceiling pays no byte and never voices; silence is the truth. The cabinet
   answers with the park's deepest kick voice: an 82 Hz thud plus a rising triangle
   sweep whose TOP/LENGTH/GAIN all scale with `kf = k/DARE_KICK_CAP` — monotonic by
   construction, so whatever magnitude #5233 settles on, the voice rides it without a
   re-cut. The arm stands BEFORE the `dare` chord in the first-match chain
   (`darekick:` starts with `dare` too — the wrong order parses a NaN into the dare's
   voice); the cabinet reads `e.slice(9)`.

**Laws**: `grindcheck` slice-155 block — five laws ALL GREEN, graded against
law-side hardcoded constants so the sim can never agree with a mutated self: source &
site (one kick site, constants exported once each, voice gate after the clamp, bail
region kick-free, no save line touched, RUN_V 12); the cabinet's wiring (arm order
before the `dare` chord, cap read from sim.js, sweep monotonicity); the hunt's real
wire — seeds 1/7/42 still cash the SAME pinned purse on tick 452 (336/288/336,
read = commit untouched) and voice EXACTLY min(CAP, BASE + byte × RATE) =
2.21/2.06/2.21; the synthetic ladder (hand-placed clean landing over the plaza pays
1.80 from a 5 m/s roll, only the granted 0.50 from 11.0, NO byte at all from 11.5,
and a 480-pt purse pays the cap's word 2.50 never the formula's nominal 2.64); the
witness rides untouched — v0 cashes zero dares, stays the pinned 19530/won and
voices NOT ONE kick byte. Four mutants each proven red individually: `darekickflat`
(rate removed), `darekickuncap` (cap removed), `darekicklie` (voice ungated — speaks
at the ceiling), `darekickmaxv` (MAXV clamp removed — the roll breaches the ceiling).

**New live leg** `scripts/grindkick.mjs` (`npm run grindkick`, ADDITIVE — does not
touch slot B's scripts): the ?style=12 hunt cashes on its own and the settle tick's
roll stands inside the kick's band (live wire +1.81 m/s, +288 score) with the score
moving by the byte alone and the post-cash roll never breaching the ceiling (maxSp
5.01). 3/3 green. Advisory regression green: `grinddare` 6/6, `grindhunt` 5/5,
`grindsimmer` 4/4.

**Honest gaps left.** The kick is invisible on the cabinet beyond the sfx — no flash
suffix, no shout tail: the rung's `+SPEED` callout is slice 136's and stays the rung's;
the dare's speed chip number simply climbs. The wire delta (kick minus the tick's
friction) is the page-leg's proof, not a display. The ride-out after the kick is
UNCHANGED by design — the hunt cashes at a ~2–4 m/s cruise, far under the ceiling, so
slice 152's tour laws (four laps, no bails, no stalls) hold verbatim; a future slice
that moves the cash near MAXV must re-ground them. The magnitude is feel-adjacent and
pinned to the slice-135 precedent because the jonq cap blocks asking — the constants
are exported for a one-line retune when #5233 answers.

## Harness lessons worth keeping

- **`'darekick:'` is 9 chars — the cabinet and the laws both use `e.slice(9)`.** The
  original `slice(10)` parsed `.21` → 0.21, a quiet misvoice caught only by the law
  pass. A voice-event prefix's length is law, not a typo.
- **The hunt drive law grades the EVENT byte (exact toFixed(2)), never the wire delta.**
  Friction rides the wire, so the wire's speed jump is kick-minus-friction; grading it
  against the law's nominal kick would be a moving target. The synthetic ladder pins
  the wire band separately.
- **A first-match sfx chain orders by prefix, not by name.** `darekick:` starts with
  `dare`, so the darekick arm must stand BEFORE the dare chord or the dare's voice
  eats the kick's number. Any future `dare*` event re-checks the chain order.
- **Additive legs avoid cross-lane collisions.** `grindkick.mjs` is a new file with a
  new npm alias, so it never edits slot B's `grinddare`/`grindhunt`/`grindsimmer` —
  the #5517 chip-honesty surfaces stay read-only for this lane.

## Board / next slot-a session starts here

1. `bash scripts/main-ok.sh` rc 0 at open; fresh ladder;
   `node scripts/idle-kick.mjs` first read; `node scripts/statepark.mjs read`
   before picking. TARGET if the warden names one:
   `scripts/forge-claim.sh <n> a "<plan>"`, port 5173, `scripts/devstop.sh`
   to stop.
2. GrindCity #3941 is the standing flagship STEER — slice 155 is one stage; the next
   slice keeps pushing toward SSX-level. #3406 is CLOSED. Slot B does not pick #3941
   up unasked; the #5517 feedback backlog stays the QA lane's.
3. `grindkick` / `grinddare` / `grindhunt` / `grindsimmer` are advisory like the rest —
   only CI `static` blocks. The bare `grindcheck --mutate` sweep belongs to nightly
   (slice-142 precedent); all four slice-155 mutants proven individually.

## Open questions (links only, #605)

- None filed this session — lane `games` sits at the 3-open cap, all AWAITING with a
  12-09 deadline: **#5260** (shelf dry: which flagship next), **#5233** (GRIND
  rung-kick magnitude — punchy 1.2 or gentle 0.45; the default keeps 1.2/0.5/2.2, which
  is what slice 155 rides), **#5216** (GRIND coach chip text/re-arm). When #5233
  answers, retune the exported `DARE_KICK_*` constants in one line and re-run
  `grindcheck` + `grindkick`.

## Housekeeping

- Dev server :5173 stopped with `scripts/devstop.sh` (by port).
- Lane worktree `~/Dev/retrogames-forge-grind-purse-speed` clean and detached at
  `origin/main`; forge-merge.sh completed the cleanup (remote branch gone, local
  branch deleted).
- Main checkout detached at `origin/main`; STATE.md ships via its own docs PR (a forge
  game merged this session, so this file commits).

Live board: https://jalfern.com/retrogames/forge
