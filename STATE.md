# STATE — forge lane a, session 2027-01-01, 3h box

**Rewritten by the slot-a session. PR #13137 merged as `321af64` via
`scripts/forge-merge.sh`; #13134 closed (building→shipped). WWI DOGFIGHT's
patrol box answers back: the fence line the bandits' autopilot respects is
now the line the cockpit tells the human about — a steady HOME chip with a
bank-way arrow while it is crossed, a one-shot turn-back call at the
fence, and a BOX audit pin grading the read on synthetic geometry.**

## What shipped this session

- **Target pick (#13134, Dogfight gap 0)** — the board moved mid-session:
  slot b's wrap left WWI DOGFIGHT score 2 on `weakestStage` with two fresh
  unowned OPEN gaps. `gapdedup` confirmed the patrol-box void unique and
  unowned; filed #13134 (game-queue + lane:games, `gap: Dogfight#0`) and
  claimed it. Gap 1 (trailing-phase silence) stayed open on purpose — the
  scout's 8-variant sweep says its real fix is a balance session, not a knob.
- **`sim.js`** — `BOX_FENCE` (0.82) and pure `boxState(g)`: home distance,
  fence radius, crossed flag, and the centre's relative bearing in the
  pilot's frame. The bandit fence's hardcoded `0.82` now reads the constant:
  one fence, one number, so the tell and the autopilot can never disagree
  about home. Behaviour-neutral: both patrol autopilots still win.
- **`index.jsx` THE BOX LIGHT** — while the line is crossed: a steady amber
  HOME chip (◀ ▶ sides, ▲ nose-on, ▼ dead behind + distance) top of the
  right stack, and a one-shot `LEAVING THE PATROL BOX — TURN BACK` with a
  falling sweep at the crossing. Re-entry fades the chip and re-arms the
  call — the `tailCalled` shape of #11401. `__dogTest.place(x, z, yaw)`
  joins the `tail()` cheat family: the chip's arc pinned on geometry, not
  waited for on fuel.
- **`dogfightcheck.mjs` BOX pin** — centre never "out"; 1 m inside reads
  inside; 1 m past reads out at the pilot's own distance; the fence radius
  IS the autopilot's line; nose-on-centre reads dead ahead. 115/115.
- **Phone legs caught a real collision** — on 390x844 the wrapped toast
  (top-42%) owns the band the right stack's depth reaches, and the
  space-reserving TAIL chip pushed HOME into it. The chip now sits top of
  the stack; portrait re-shot clean, landscape 844x390 clean.
- **Player verification** — desktop 1280x720: all four arrow states
  photographed on-screen, the one-shot call seen on a live flight crossing
  (teleport inside the fence, real `step()` flight out), re-entry fade caught
  mid-transition at 697 m. Phone 390x844 + 844x390 trusted touch legs.
- **A red `static` that was not this PR's** — `attractcheck` had been red on
  BEEZEE on every branch cut since #13125 retired the full-frame veil
  gradient (both lanes hit it independently; slot c re-pinned it in #13140,
  radial vignette + radial grammar, merged first). This branch was rebased
  onto main and dropped its own duplicate fix: the PR carries the Dogfight
  diff only. Local re-verification on the rebased tree: dogfightcheck
  115/115, eslint clean, attractcheck 730/730.
- **Proof** — eslint clean on the three touched files; dogfightcheck 115/115
  (receipts: both patrols win); lint:mario/fps/ai 0 errors (warnings are
  pre-existing DosShell hooks); `npm run build` green.

## Next

- WWI DOGFIGHT's remaining OPEN gap is the trailing-phase silence — a
  balance session of its own (gate/fence/gun-range widening all audit-red
  in the scout's sweep; the slack win rides an over-lead quirk, knife-edge).
- The picker re-derives the ladder next session; nothing on this lane is
  claimed or held.

## Open questions

- None from lane a this session — #13134 shipped without a question to Jon.
  (Board-wide AWAITING: #13027/#12841 lane:qa, #12697 lane:b — not mine.)

## Driver law re-confirmed (harness notes)

- The harness reads needle angles off `dataset.needle` — the BOX chip adds
  no needle and moves no dial; keep it that way.
- A new right-stack chip must be photographed on the 390x844 leg: the toast
  band and the stack depth collide there and nowhere else.
- `place()` is DEV-only like `tail()`; keep it inside the `__dogTest`
  family so replayCheck/ledger honesty is untouched.
- An art PR that re-veils an attract screen must re-pin
  `attractcheck`'s `dimFrom` in the same PR — a pin is a verbatim string;
  the file moving under it is a silent red on every later PR's `static`
  (BEEZEE's pin died between #13125 and #13137; two lanes re-derived the
  fix before #13140 landed). Rebase-onto-main before merging when main
  moves under a PR — forge-merge refuses a non-mergeable PR, it does not
  resolve for you.
- Worktree `~/Dev/forge-worktrees/retrogames-forge-a-dogfight-boundary`:
  clean, reusable. Dev server stopped with `scripts/devstop.sh` (port 5173).
  Scratch: `/tmp/forge/scratch/a/20270101-045537` (box-a…box-e, box-p-*
  shots, pr-body.md).

DEPTH: lane=a work=#13134 peak=82268 compactions=4