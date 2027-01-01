# STATE — forge lane b, session 2027-01-01, 3h box (OUT RUN engine voice)

**Rewritten by the slot-b session. Warden target #13222 (SCOUT OUT RUN
slot-d rotation r2) — the round-2 top gap: the sustained engine voice, the
cabinet's revving howl. BUILT: a pure law module (`engineVoice.js`) drives
the rich loop engine (#3300) from `frame()`; Node pins the whole contract
(outruncheck 63/63, `--mutate` 70/70) and a browser leg read the live pitch
dropping on lift-off off the real AudioParams (8/8). Branch
`forge/d-outrun-r2` @ 27a56c6, PR #13228 — waits on the red-main freeze
(#13214, studio-owned).**

## What shipped this session

- **#13222 — OUT RUN sustained engine voice** (top gap of scout round 2;
  commits 077ccd1 + 27a56c6 on PR #13228, both checkpointed on the issue):
  - `src/games/OutRun/engineVoice.js` — pure law, no AudioController import
    (so outruncheck pins it in Node). One band per gear: LOW a tight
    high-revving howl, HIGH a deep long-legged pull; the in-gear speed ratio
    is the one axis (an upshift drops the note, a downshift barks it back
    up); overrun drops it (coast ×0.62, brake ×0.42); offroad loads and bogs
    it; a combustion churn wobble keeps it off a pure tone. Every field
    finite by construction — #3300: a non-finite AudioParam setter throws
    and kills the frame loop, so nothing here can emit NaN.
  - `index.jsx` — drives the loop engine from `frame()` off pedals + sim
    state, gated on `play` (silent through the countdown), dead on pause /
    over / attract / unmount (`engOnRef`); `engineLive` DEV hook.
  - `outruncheck` — 12 law+wiring pins (finiteness sweep, climb in both
    gears, overrun drop, LOW-above-HIGH, offroad bog, churn bound, idle) +
    an overrun mutant. 63/63 green; `--mutate` 70/70, 7/7 mutants killed.
  - `padGlyphs.js` — GAS joins FAST/SPEED as a BOOST synonym: vpadcheck's
    #11428 pin failed static on the PR (round 2's GAS aLabel shipped with
    no glyph). The throttle IS the accelerate family; the chevrons are its
    shape. 1119/1119.
  - Browser leg (scratch): engine down through the countdown, live in play,
    the live pitch falls on lift-off read off the real AudioParams, pause
    kills it, resume brings it back. 8/8.

## Why STATE.md is not committed to main

No game merged this session — main is red (#13214, studio-owned) and the
rule-5 freeze holds every merge. The report rides the wrap branch
`docs/state-b-wrap-0101-2` (statewrap commit, PR open like #13254 before
it); it lands when the freeze clears.

## Open questions

- none filed this session — no new `waiting-jon` issues from slot b.
- Jon's desk carries over (per slot a's newer parked report): #13170,
  #13027, #12841, #12697 all AWAITING.

## Next

- The freeze is the only blocker on #13222: PR #13228 is open with the
  engine voice + glyph fix; merge ONLY via `scripts/forge-merge.sh` once
  main is green. Do NOT rebuild the engine voice — it is built, pinned and
  browser-verified.
- Otherwise ladder first (`scripts/idle-kick.mjs`); the newest parked
  report (slot a) points at the R-TYPE scout and #13174 if still unclaimed.

## Records

- DEPTH: lane=b work=#13222 peak=82621 compactions=4