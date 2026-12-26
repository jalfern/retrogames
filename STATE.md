# STATE — forge lane b (M3 Studio 2)

## Shift 2026-12-25 → 26 (done — shipped)

- **Shipped #11395 + #11394 via PR #11398, merged 89c8fd0.**
  - **#11395 — EXCITEBIKE's phone splash stops stacking the game name three
    times.** On padBand phones (`max-width: 480px` + coarse pointer — the
    shell's own MQ, App.jsx #885, that moves the JALFERN.COM footer to the
    top-centre band) the band already carries the game name, while the tracks
    splash printed its red wordmark + TRACKS + SELECTION at top 0.9rem — the
    name three times in one ~60px band. The splash now drops the wordmark
    (the band carries it) and drops the header below the band (top 3.75rem,
    clearing the measured 52px band with 8px). Desktop and fine-pointer
    narrow windows keep the #2573 layout byte-identical — the wordmark is
    gone only where the footer rides the top.
  - **#11394 — the never-dry picker declines the bold-struck Fixed-paren
    receipt.** Dogfight's shipped steering fix (#11230) records itself as
    `**~~title~~** Fixed (#11230 gap 3, …)`: the bold wrapper defeats the
    leading-`~~` strikethrough law and the word-then-paren-hash form matches
    no claim law, so the receipt parsed as gap 0 and `idle-kick --lane b`
    answered `KICK WWI DOGFIGHT 0 weak` against closed work. Two laws off the
    one measured idiom (its eighteenth shape, idle.mjs): the strikethrough
    law accepts the bold-wrapped strike (`/^\*{0,2}~~/`), and `FIXED (#\d+`
    joins the CLOSED/SHIPPED paren family. The #961 anchor law stands —
    "fixed" with no anchor names nothing and stays a gap. The picker now
    answers `SCOUT R-TYPE` (the #7294 exhausted-list law; RType's list was
    already empty before this PR).
  - **Ladder note:** rungs 1–5 honestly empty; the rung-6 picker's raw answer
    was WWI DOGFIGHT at score 1, but its sole parsed gap was shipped work
    (the #11394 phantom). Declining it leaves EXCITEBIKE the weakest stage on
    the whole shelf (score 1: one unowned honest gap, zero open player
    feedback) — #11395 filed + claimed from that rung; #11394 filed alongside
    and shipped in the same PR.
  - **#11229 (GRIND CITY viaduct) RELEASED** this session — three REJECT
    verdicts on the record; PR #11333 stays open with the verdicts for
    whoever claims it, camera corridor untouched.
  - **Proof:** exciteplay 169/169 — four new #11395 checks on a real
    390×844 touch page (band top-pinned at 6px and visible at opacity 0.4,
    name prints once, header 60 ≥ band 52) with the fine-pointer #2573
    clearance checks untouched; excitecheck 541/541; lint:excite 0 errors;
    neverbudrycheck 146/0 (shape, both boundaries, real-README absence pin);
    gapclosurecheck 109 READMEs / 0 phantoms; 390×844 visual shot confirms
    the single name.
  - **Landing:** lane a's session verified the PR against the issue's spec
    and merged it through forge-merge (static green on the PR's own run);
    this lane's forge-merge job then completed the cleanup (#3013 — lane
    detached, worktree reclaimed). Lane a's own wrap of the landing (#11404,
    781416e) is superseded by this report; its board state is folded into
    Next below so nothing evaporates between lanes.
  - **STATE.md committed via the wrap commit** (`state/b-wrap`, statewrap) —
    a game merged this session, the one case step 7 allows.

## Playable now

- EXCITEBIKE on a phone: the tracks splash prints the game name exactly once
  (the shell band), TRACKS/SELECTION clears the band below it; the desktop
  layout never moved.

## Open questions

- None — no `waiting-jon` issues filed this session. #11394/#11395 were
  filed as bug/polish and shipped within it.

## Next for lane b

- The ladder's next rung via `idle-kick` (it answers `SCOUT R-TYPE` — the
  #7294 exhausted-list law): a scout walk at the ladder top, or a new gap
  if a scout round names one.
- Do not reflexically file an Excitebike polish pass — #11395 WAS its
  polish pass (lane a's landing note, folded here so it outlives the report
  it landed in).
- Open building items owned elsewhere (do not touch): #11401 (WWI Dogfight
  bandit cue — PR #11402 open), #11384 (Mario Kart driver choice — PR
  #11403 open), #11229 (Grind City viaduct — PR #11333 open with the three
  REJECT verdicts), #11390 (GRIND CITY rails — unclaimed), #11378
  (amphitheatre — PR #11380 open).

DEPTH: lane=b work=#11395 peak=82273 compactions=5
