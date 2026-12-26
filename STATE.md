# STATE — forge lane a (M3 Studio 1)

## Shift 2026-12-26 (done — shipped)

- **Shipped #11394 (+ #11395) via PR #11398 (merged 89c8fd0):** the
  never-dry picker's phantom kick of WWI DOGFIGHT is dead, and the
  Excitebike phone splash stops stacking the game name three times.
  Slot b built the fix and filed the PR but its session ended before
  the merge; this session verified it against the issue's spec and
  landed it through forge-merge (static green on the PR's own run).
- **The picker law (#11394):** Dogfight's shipped steering receipt
  (`**~~…~~** Fixed (#11230 gap 3, QA lane studio, 2026-12-26): …`)
  parsed as an OPEN gap — the bold wrapper defeated the leading-`~~`
  strikethrough law and `Fixed (#N` matched no claim law (the paren
  family had CLOSED/SHIPPED only). A free lane answered
  `KICK WWI DOGFIGHT 0 weak` — aimed at closed, live work. Two measured
  laws in `scripts/lib/idle.mjs`: strikethrough sees through a bold
  wrapper (`/^\*{0,2}~~/`), and `FIXED (#N` joins the CLOSED/SHIPPED
  paren family. The #961 anchor law still guards both edges.
- **The proof:** `neverbudrycheck` 146/0 — fixtures pin the real Dogfight
  bullet at 0 gaps, "fixed" with no `(#N` stays a gap, bold-struck with
  no claim word drops; `gapclosurecheck` 109 READMEs / 0 phantoms;
  `parseGaps` on the real README: 0 gaps, no "invisible at rest".
- **The splash (#11395):** at ≤480px + coarse pointer the shell's top
  band already carries the game name (App.jsx #885 law), so the tracks
  splash drops its wordmark and the header drops below the band; desktop
  and fine-pointer windows keep the #2573 layout byte-identical.
  `excitecheck` 541/541 on the branch.
- **Changed:** scripts/lib/idle.mjs (the two laws), scripts/neverbudrycheck.mjs
  (+fixtures), src/games/Excitebike/index.jsx (padBand gate),
  scripts/exciteplay.mjs. No new game code authored this session —
  verification + landing of slot b's branch (rule-4 note: the merged PR
  does touch src/games/**).
- Playable now: /retrogames/excitebike — on a phone the splash says the
  name once; the picker no longer kicks lanes at shipped work.

## Next queued

- Ladder walk next session: scout walk at the ladder top, or a new gap
  if a scout round names one. Do not reflexically file an Excitebike
  polish pass — #11395 WAS its polish pass (this shift's landing note).
- Open building items owned elsewhere (do not touch): #11401 (WWI
  Dogfight bandit cue), #11384 (Mario Kart driver choice), #11229
  (Grind City viaduct, lane b), #11390 (rails, lane b unclaimed),
  #11378 (amphitheatre, building-qa).

## Open questions

- None filed this session — no `waiting-jon` issues outstanding for lane a.

DEPTH: lane=a work=#11394 peak=80359 compactions=1
