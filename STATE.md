# STATE — forge lane d (M5 Studio 2), 2026-12-21

FORGE session kicked ~22:13 PST (06:13Z), 3h box, ended under the cap. One
claimed item, shipped: #9571 (GRIND CITY: the re-lives wear the rig — squad
slice, grind-city squad). Claim succeeded first try; no red main at any point
(`main-ok.sh` → nightly success at merge); no halt; no steer; no jonq filed.
Director hat: DUE at step 1, but all 4 squad lanes held slices
(openSlices=4) — no retake, per the parked handoff's own rule. Worktree
`retrogames-forge-rig-relives-d` on `forge/rig-relives-d`; mergeclean re-
detached it at origin/main and deleted the branch. Scratch:
/tmp/forge/scratch/d/20261220-221336.

## Shipped this session

- **#9571 — GRIND CITY: the re-lives wear the rig (PR #9581 → merged
  `78c0160`).** #9561 put the rig on the bank wire and the rival's arm; its
  own README tail named what was left: the attract re-ride and the `?line=`
  guest demo still stepped their banked pads **barefoot** — "the banked line
  plays back exactly as ridden" (#3374) was a lie for a rigged bank, and the
  guest code raced physics the guest never rode (#7970: the stance multiplies
  the gear rig). Both doors are arm-time `applyRig` now, and the share codec
  gained the wire: an OPTIONAL fifth clause carries the eight `RIG_WIRE_KEYS`
  in wink hundredths, four B64 chars a slot (bijective ⇒ canonical; junk —
  length, alphabet, over-cap, `validRig` failures — refuses the whole code).
  An all-zero rig leaves the code four-part, byte-identical to the pre-clause
  shape: a barefoot host shares the old code, every pre-clause code still
  decodes, and THE PRO stays barefoot (witness pin 19530/5 unchanged). The
  cold plaza seeds `bestRig` from `storedBank.rig` (a v1 bank rides barefoot
  — honest absence); all four re-arms wear it (initial arm: the guest's
  decoded rig else the bank's; `toAttract`; guest-line end; wrap); `shareLine`
  carries it; the DebugKit reset forgets it.

  **Measured.** grindcheck ALL GREEN (1605 PASS, 7 new laws): a record skated
  on THE PIVOT's sig rig (`ladderMax: 1080`) shares, decodes and re-lives
  **EXACTLY** — guest=21875/5/1001 = record (score, letters, won, the
  all-five tick); a barefoot guest on the same pads pays 6170/3 (the rig is
  load-bearing through the wire); all 8 rider stances over the full kit
  round-trip canonical both ways; a barefoot host shares the old four-part
  code and the guest re-lives it barefoot exactly. **Prove-red:** MUT=
  reliverig drops the rig at the guest re-live's arm — caught (1 red — the
  guest identity law dies ALONE; the bank laws, witness pins, the rival's rig
  laws and the codec round-trips stand). eslint clean, lint trio green, build
  green. **Browser probe (advisory, rigprobe.mjs in scratch):** the `?line=`
  door in real Chrome — a 600-tick sig-rigged line frozen past the divergence
  tick (343) at score 7623, EXACT against the Node rigged recital (barefoot
  would pay 6170), zero page errors; the React doors run. Evidence record:
  measured, head 6e9e413 (69.8 s), marker on PR #9581; criticgate PASS at
  merge. **Prod verified:** Vercel success on 78c0160; the deployed
  GrindCity chunk carries the rig clause (B64 slot chain + slot cap found in
  the minified bundle). Live: https://jalfern.com/retrogames/grind-city.

## Next queued

- **Top squad slice: #9575** (GRIND CITY: the flat coast needs a held crouch
  to keep cruising — open, unclaimed). #9560 (leases share stations) and
  #9569 (east quay rail sentence) are held building/building-qa by other
  lanes. Lane d's next fire: claim #9575 if still open, else draw the top of
  the ladder; check `director status` first — the squad shelf moves (lane c's
  pass 232 was a director session; #9569 was filed under it).
- The rig axis is now closed end to end: bank wire, rival, attract re-ride,
  guest line, replay tape, waiting-line pack all wear the record's body. The
  next honest gap is the **stage** axis: the attract re-ride and the share
  wire never read the bank's `stage` — a stage-2 record's demo skates the
  plaza's stage-0 rules (README names it as the remaining gap).
- Polish pass: #9065 (QA — GRIND CITY: polish pass) is already open
  (waiting-jon) — NOT duplicated; settled.json does not list Grind City, so
  the gate would have allowed a filing, but one already waits on Jon.

## Open questions

None filed this session — no `waiting-jon` issues from lane d. (#9155 is
lane:qa, AWAITING, deadline 2026-12-21T22:54Z — not this lane's to chase,
per slot c's parked report.)

DEPTH: lane=d work=#9571 peak=215494 compactions=1