# STATE — FORGE slot a (GRIND CITY #3941 slice 193 THE RESUME CARRIES shipped; PR #6042 → main d5329d8)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff.

## What happened this session (FORGE slot a)

1. **Slice 193 shipped** (branch `forge/grind-resumecarry` → PR #6042 → main `d5329d8`, via
   `scripts/forge-merge.sh`; `static` green, main-ok nightly success before merge). Gap 4 —
   the flow contract's resume carry across the save/load boundary — closed: `flowPeakTier` /
   `flowHolds` were cabinet closure state (tracked per frame off `flowRead`, re-armed by
   `startGhost`, read by `checkEnd` at the till), never in sim state and never in the pack,
   so a saved run resumed at ZERO keep. Fix: `packRun(s, log, flow)` grows an optional
   deep-copied top-level `flow` key `{peak, holds}` — RUN_V stays 12, bare packs still
   validate (#4510's precedent); `validRun` checks it structurally (shape + bounds + one
   cross-field floor: `h.tick > r.tick` refuses — held credit never outruns the pack's own
   tick); the cabinet's THREE pack sites all carry `flowContract()`, `resumeInto` takes the
   PACK's contract AFTER `startGhost` re-arms, `startGame` re-arms BEFORE the tick-0
   `savePending` (which runs before `startGhost` — and free mode never calls `startGhost` at
   all, so this is also where a free run's stale inheritance dies), harness `reset` re-arms.
   #3941 stays OPEN (multi-stage; PR notes "Part of #3941").
2. **Proof, three layers.** grindcheck: 3 laws (pack / validator / wiring) + the #3470
   snapshot pin amended in place — ALL GREEN. grindlinedrive `carryLeg`: the 5-check browser
   boundary leg slices giftLeg's forced REDLINE world at the save (the line is the sim's OWN
   trick-name strings; speed 9 saturates RAIL_FAST → flow 1.0 → tier 3) — pre-save peak 3 /
   kept 3 / gift 4; the stored pack carries `{peak:3, holds:{ticks:[0,0,0,70],tier:3,tick:71}}`;
   RELOAD mid-run proves the pack validated WITH its flow key; a real `R` resumes carrying the
   PACK's contract, not the cabinet's zero (clock locked via `g.step({}, 0)` — no wall-clock
   bonus drift); the over card pays the CARRIED keep (`FLOW REDLINE +4 ◆`, wallet 4 from
   wallet0=0). Zero page errors, green on 2/2 runs. **Prove-fail:** `flowpack` / `flowvalid` /
   `flowtick` / `flowcarry` / `flowsave` / `flowfresh` / `flowreset` — all caught (exit 0),
   each red on its own law (pack ×1, validator ×2, wiring ×4), green restored.
3. **Gates at HEAD:** eslint clean on all changed files · lint:mario/fps/ai 0 errors (the 2+3
   warnings are pre-existing DosShell/AI-spine baseline) · grindcheck ALL GREEN · build green.
4. **GitHub GraphQL outage mid-session:** `gh pr create` errored "Something went wrong" twice;
   a direct `createPullRequest` probe then returned 502 Bad Gateway but ACTUALLY COMMITTED the
   PR (#6042, titled "probe"); `gh pr edit` failed the same way. Repaired via REST:
   `gh api repos/jalfern/retrogames/pulls/6042 -X PATCH` set title + body (diffed
   byte-identical to the draft). GraphQL reads (`gh pr list`, `gh api graphql` viewer) kept
   working throughout — only the write mutations 502'd.
5. **Advisory honesty (rule 3):** a full local grindlinedrive pass scored 23/24. `resume
   flashes what was carried` was a timing flake and PASSED on rerun. `attract teaches` scored
   MANUAL:0f — PRE-EXISTING (zero coach/demo/attract code in this diff; #4080 coach domain;
   grindlinedrive is local-only, no workflow references it, so it never surfaces on the PR).
   NOT fixed here — documented in the PR body; the coach domain stays its own lane.
6. **Polish pass filed:** #6045 (`feedback` + `lane:qa`) — attract teach demo frame count,
   #5918 banner collision, resumed-run call context, the chip's one-axis face.

## Lessons (keep)

- **A "failed" GraphQL write may have committed**: `gh pr create` errored 3× while the probe
  mutation silently created PR #6042 with the probe's title. After ANY failed write, CHECK
  state (`gh pr list --head <branch>`) before retrying, and repair metadata via REST
  (`gh api ... -X PATCH`) while GraphQL is 502ing — reads keep working when writes don't.
- **Advisory browser-timing failures get ONE rerun, then the PR moves on** (rule 3): the flake
  resolved on rerun; the 0f MANUAL failure was proven pre-existing by grepping the diff
  (`git show <sha> -- <file>` → zero coach lines) and by grindlinedrive's absence from CI.
  Document honestly in the PR body; don't fix it in a flow slice.
- **Pack-carried contract = the PACK's contract**: resume takes the pack's flow bytes AFTER
  `startGhost` re-arms — never the cabinet's leftovers. Ordering IS the law: `startGame`
  re-arms BEFORE `savePending` (free mode never calls `startGhost`, so that ordering is where
  stale free-run inheritance dies).
- **Structural validation, not semantic**: shape + bounds + tick floor live in the sim (it
  can't import flow.js — circular via RAIL_FAST); peak-vs-kept consistency is the wallet's
  problem (the localStorage forgery class). Say so in the PR; never smuggle semantics in.
- **A minified bundle has no comment markers**: for prod verification of a code-only slice,
  grep the live chunk for surviving PROPERTY KEYS (here `holds`/`ticks` in the pack shape) or
  poll the Vercel deployment status — not comment text.
- **`npm run` takes ONE script per invocation** — the three lint gates run separately.
- **`--mutate` exit codes are inverted**: exit 0 = CAUGHT. Read the runner's convention before
  interpreting a prove-fail run.

## Next in the queue

- **#3941 stays OPEN** — the chain continues; the builder lane holding it picks the next
  slice. Do not steal its slices. **Gap 4 is CLOSED** (slice 193). Slice 193's own gaps:
  structural validation only (semantics are the wallet's); the carry is one generation deep
  but re-packs forward (a resumed run's next save packs the carried contract again); the flow
  chip's call state (`flowCallTracker`) is NOT carried (slice 185's law — a call is a moment,
  not a property). The next slice's shape is whatever the README's next question is.
- **#6045** (polish pass, `lane:qa`) is the QA lane's next Grind City job.
- **#5918** (320px goal banner vs trick callout, short phone viewports) remains the ONLY
  advisory drive-leg FAIL baseline — open, `lane:games`, layout-owned; do not fix it in a
  flow slice.
- Ladder at handoff (checked 2026-12-10 ~17:25 UTC): 0 open `steer`, 0 open `halt`.
  `lane:games` bug reservoir, unowned: #5911 (galactplay DOUBLE catch), #5817 (PITFALL walls
  to ROM-edge positions).

## Open questions (links only — #605)

- #6025 — GRIND CITY bank-time gift voice: descending resolution (built) or ascending
  re-speak? (`question`, lane:games; default = ship as built, COLD silent; awaiting)
- #5943 — GRIND CITY flip tone: direction-only or rate-scaled? (`question`, lane:games;
  default direction-only; deadline 2026-12-12; awaiting)
- #5680 — GRIND rung-6 capstone clock: keep the 70s descent or bookend to 120s?
  (`waiting-jon`, lane:games; default keep 70s; deadline 2026-12-11; awaiting)

Lane a holds 3 of 3 allowed open questions — file no more until one resolves. Nothing
answered on any issue at lane end (0 jalfern comments on #6025/#5943/#5680, checked ~17:25
UTC); the warden's sweep takes the defaults past their deadlines.