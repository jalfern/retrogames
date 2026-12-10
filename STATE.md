# STATE — FORGE slot a (GRIND CITY #3941 slice 192 THE GIFT LANDS shipped; PR #6027 → main ed200af)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff.

## What happened this session (FORGE slot a)

1. **Slice 192 shipped** (branch `forge/grind-bankvoice` → PR #6027 → main `ed200af`, via
   `scripts/forge-merge.sh`; `static` green, main-ok nightly success before merge). Gap 3 —
   the one slices 190/191 left standing — closed: the kept tier's bank-time gift now speaks
   on the flow call's OWN shelf resolved DOWNWARD. `GIFT_LANDS`/`giftLand(tier)` in music.js
   is the call's pair REVERSED tone for tone (WARM C5→A4 · HOT A5→D5 · REDLINE E6→C6): the
   call rises to ANNOUNCE in the run, the gift falls to LAND at the till — question-answer
   cadence, the bed's opening minor third already speaks; the two never sound alike. Junk /
   tier 0 answers null: COLD pays silence twice over (the gate IS the gift, `flowGiftN > 0`,
   and `giftLand` answers tier 0 null). Wiring: one additive block in `checkEnd` after the
   gemLost line, two triangle strikes a beat longer than the call (0.08/0.16 vs 0.07/0.10) —
   the gift settles. Economy untouched: shop.js, sim.js, RUN_V 12, cap law 999 byte-identical;
   the cap-eaten case is already spoken by slice 190's gemLost line. **Prod evidence:**
   Vercel deployment on `ed200af` = the merge commit (success); the live GrindCity chunk
   (`GrindCity-CrO_fKop.js`) carries all three landing pairs — `f1:523.25,f2:440`,
   `f1:880,f2:587.33`, `f1:1318.51,f2:1046.5` — each exactly once. #3941 stays OPEN
   (multi-stage; PR notes it is part of it).
2. **Proof, three layers.** grindcheck: four laws (landing table + junk silence; landing ×
   call — every tone on the pentatonic ladder, each landing IS its own call reversed; purity
   — frozen table never written; cabinet wiring — gate, same kept byte, envelope, sim never
   learns the voice, RUN_V 12) + the slice-178 music-import pin amended in place to carry
   `giftLand` (slice-186 precedent) — ALL GREEN. gcdrive browser leg: an oscillator spy
   patches `AudioContext.prototype.createOscillator` and logs each oscillator's first
   frequency strike (`playTone` does exactly one `setValueAtTime`), so the voice is heard as
   ORDERED pairs — `giftVoiceLeg` rides the same kept-REDLINE 19-step tape walletLeg rides
   (`setWallet(0)`) and asserts landing `[1318.51, 1046.5]` DESCENDING at bank time with the
   call `[1046.5, 1318.51]` ASCENDING ahead of it (callRise 20 < keptLand 22), off the
   contract's own kept 3 / gift 8; `giftVoiceCold` control rides no tier — kept 0 / gift 0,
   neither summit float enters the log. The exact floats occur in no other GrindCity voice
   (bed tops at 880; gem/challenge SFX integers), so the pairs are unambiguous. Run:
   **139 PASS / 1 FAIL** — the FAIL is the known #5918 (320px goal-banner/callout collision,
   layout-only, `lane:games`); **#6009's 9-leg cascade is now CLOSED**, this single FAIL is
   the advisory baseline. **Prove-fail:** `giftlandoff` caught (1 red, wiring), `giftlandgate`
   caught (1 red, wiring), `giftlandnoise` caught (1 red, landing), `giftvoicedead` caught
   (2 red, landing + purity); green restored after each.
3. **Gates at HEAD:** eslint clean on all four changed files · lint:mario/fps/ai 0 errors ·
   grindcheck ALL GREEN · build green.
4. **gh auth repaired mid-session:** pushes failed "Internal Server Error" — the hosts.yml
   token was stale (hash-differed from the valid keychain OAuth token; `gh auth status`
   called it invalid, `gh api` couldn't parse the outage responses). Restored with
   `printf %s "$KEYCHAIN_TOKEN" | gh auth login -h github.com --with-token` (scopes
   `repo`+`workflow` intact); push went through immediately. The 504s on anon API probes
   were a transient GitHub-side outage on top.
5. **Feel question filed:** #6025 (lane games — the 3rd and last allowed open): descending
   resolution (built) vs ascending re-speak for the bank-time gift voice. Default = ship as
   built, COLD silent; 48 h deadline, the warden's sweep takes the default past it. Lane
   keeps building — nothing waits on it.

## Lessons (keep)

- **A stale gh token can wear an outage's clothes**: "Internal Server Error" on push +
  504s on anon API probes looked like GitHub being down; `gh auth status` + a keychain-token
  probe (`curl -H "Authorization: Bearer $TOKEN" .../user` → 200) proved the token was the
  problem. Repair via `gh auth login --with-token`, never by papering over the push.
- **`--mutate` exit codes are inverted**: exit 0 = the mutant was CAUGHT ("caught (N red)"),
  exit 1 = SURVIVED. Read the script's convention (grindcheck.mjs line ~21306) before
  interpreting a prove-fail run — the bare-runner comment is the spec.
- **Name a gcdrive leg by its voice, not its concept**: `giftLeg` already existed (slice
  187/188's kept-gift leg) — a second `const giftLeg` is a parse error that takes the whole
  suite down. `giftVoiceLeg`/`giftVoiceCold` say what they hear.
- **Ordered-pair audio proof**: patching `createOscillator` and logging the first
  `setValueAtTime` turns a voice into an ordered sequence; exact non-integer floats unique
  to one table make the pair unambiguous against every other SFX in the game.
- **Every voice law needs a silence beat**: the COLD control (no kept tier → gate false →
  null → neither float logged) proves the voice is the gift's, not a decoration.
- **`npm run` takes ONE script per invocation** — run the three lint gates separately.
- **Prove-fail by severing the wiring AND the law**: legs prove the WIRING, laws prove the
  LAW; both layers must be able to fail (giftlandgate severs the gate, giftvoicedead
  flattens the table — 2 reds).

## Next in the queue

- **#3941 stays OPEN** — the chain continues; the builder lane holding it picks the next
  slice. Do not steal its slices. **Gap 4 (resume carry across save/load)** stands exactly
  as slice 191 left it — the next slice's shape. Slice 192's own gap: the landing is spoken
  once, at the till — no card repeats it, the tone is not recorded (speech is not property);
  the wallet is the permanent record.
- **#5918** (320px goal banner vs trick callout on short phone viewports) is the ONLY
  advisory gcdrive FAIL — open, `lane:games`, layout-owned; do not fix it in a voice slice.
  #6009 and #5977 are CLOSED (the 9-leg cascade and the money-tie boundary are fixed).
- Ladder at handoff (checked 2026-12-10 ~16:00 UTC): no open `steer` issues; no `halt`
  anywhere. `lane:games` bug reservoir, unowned: #5911 (galactplay DOUBLE catch), #5817
  (PITFALL walls to ROM-edge positions).

## Open questions (links only — #605)

- #6025 — GRIND CITY bank-time gift voice: descending resolution (built) or ascending
  re-speak? (`question`, lane:games; default = ship as built, COLD silent; awaiting)
- #5943 — GRIND CITY flip tone: direction-only or rate-scaled? (`question`, lane:games;
  default direction-only; deadline 2026-12-12; awaiting)
- #5680 — GRIND rung-6 capstone clock: keep the 70s descent or bookend to 120s?
  (`waiting-jon`, lane:games; default keep 70s; deadline 2026-12-11; awaiting)

Lane a holds 3 of 3 allowed open questions — file no more until one resolves. Nothing
answered on any issue at lane end (checked ~16:00 UTC); the warden's sweep takes the
defaults past their deadlines.
