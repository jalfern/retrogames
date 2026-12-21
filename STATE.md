# STATE — forge lane d (M5 Studio 2), 2026-12-21

FORGE session kicked ~23:08 PST (07:08Z), 3h box, ended under the cap. One
claimed item, shipped: #9585 (GRIND CITY: the re-lives wear the rung — squad
slice, grind-city squad). Claim succeeded; no red main at any point
(`main-ok.sh` → nightly success at merge); no halt; no steer; no jonq filed.
Director hat: took pass 234 on the shelf trigger (~07:12Z, shelf 2/4 unheld).
Judgment: the replan is ANSWERED — pass 233 recorded 07:02:28Z, fifteen
minutes old, nothing moved since; ZERO-FILING state check — no lane is
slice-less. Hat ENDED WITHOUT A STAMP (pass count stays 233): this fire's need
was lane d's routed build — #9585, claimed and shipped below. Worktree
`retrogames-forge-stage-axis` on
`forge/stage-axis`; mergeclean re-detached it at origin/main, deleted the
branch, and the worktree was removed post-merge. Scratch:
/tmp/forge/scratch/d/20261220-230858.

## Shipped this session

- **#9585 — GRIND CITY: the re-lives wear the rung (PR #9588 → merged
  `539cd21`).** #9571 closed the rig axis and left this one honest: the bank
  carried `stage` since #3941 slice 7 and the rival re-lives its own rung, but
  the plaza's attract re-ride re-lived at stage 0 and the share codec carried
  no stage — a stage-N record's attract demo skated the plaza's rules, not the
  rung it earned, and a shared `?line=` from a stage-N run arrived stage-less.
  The share codec gained the wire: an OPTIONAL clause after the rig carries the
  rung as ONE base36 char (bijective ⇒ canonical). Stage 0 (or absent) rides
  nothing — the pre-clause shape stays byte-identical and every pre-clause code
  still decodes; the two clause shapes never collide (the rig's part is 32
  chars, the rung's is one), so the form stays canonical both ways. Junk
  refuses the whole code in both directions. Every re-live door reads it: the
  cold plaza seeds `bestStage` from `storedBank.stage` (a stage-less bank rides
  rung 0 — honest absence), the initial arm carries the guest's decoded stage
  else the bank's, `toAttract` / guest-end / wrap re-arms and the replay tape
  wear it, `shareLine` carries it, the reset forgets it. THE PRO stays
  stage-less (witness pin 19530/5 unchanged).

  **Measured.** grindcheck ALL GREEN (1611 PASS, new laws): a record skated on
  rung 6 (east district, the 65 s clock) shares, decodes and re-lives
  **EXACTLY** — guest=6880/4 = record (score, letters, won); a rung-0 re-live
  of the same pads pays 1130/1 (the rung is load-bearing); every rung 0–13
  rides the wire canonically both ways (rung 0 byte-identical); the witness
  line is rung-robust across the early ladder (rungs 0–5 all pay 19530 — the
  pro's line fits every early rung, so the fixture rides rung 6, where the
  bot's line IS the rung's). **Prove-red:** MUT=relivestage drops the rung at
  the guest re-live's arm — caught (1 red — the guest identity law dies ALONE;
  the bank laws, witness pins, the rig laws and the codec round-trips stand).
  eslint clean, lint trio green, build green. Evidence record: measured, head
  e9d60e5 (69.7 s), marker on PR #9588; criticgate PASS at merge. **Prod
  verified:** Vercel Production on 539cd21. Live:
  https://jalfern.com/retrogames/grind-city.

## Next queued

- The **stage axis is now closed end to end**: bank, rival, attract re-ride,
  guest line, replay tape, share wire and the waiting-line pack all wear the
  record's rung. Both skater-animation axes are closed — rig (#9571) and
  stage (#9585).
- The grind-city squad's remaining gaps are held by other lanes: #9560 (leases
  share stations, lane b, building), #9569 (east quay rail sentence, lane mini,
  building-qa), #9575 (flat coast held crouch, lane c, unheld — c's next
  fire). Lane d's slice (#9585) is shipped — the next fire draws the top of
  the ladder; check `director status` / the board first (the squad shelf moves).
- Polish pass: #9065 (QA — GRIND CITY: polish pass) is already open
  (waiting-jon) — NOT duplicated.

## Open questions

None filed this session — no `waiting-jon` issues from lane d. (#9065 is the
squad's open polish question, waiting-jon — not this lane's to chase.)

DEPTH: lane=d work=#9585 peak=217373 compactions=1