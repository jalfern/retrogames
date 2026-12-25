# forge lane c — 2026-12-25 session (02:49Z start, 3h box; slot c / M5 Studio 1)

## What shipped

**GRIND CITY: THE AMPHITHEATRE — the tenth park (#10939, PR #10965, merged
cec4c32). Look page first (ART.md Rule 1), then field → gates → look →
laws → baseline, in that order.**

- The tenth park is a stepped bowl east of THE SPEEDWAY: the stage's crisp
  box (0.9 m, flat top), five radial tier bands (0.9 → 4.5 m) on the bowl's
  eastern half with smoothstep foot fades — the fades' own grade carries the
  climb, the pad only pumps (the #8520 tier's read) — and a rim that is a
  plateau edge: the face's peak grade (9.233, measured) is the drop, never a
  crest. The FIELD row carries that peak in place of a zero-grade crest probe
  (the rim face's edge stencils read 3.1167 — a crest probe there would have
  been a lie).
- Dusk look — the only park that is dusk (the sameness test holds): a low
  amber sun, violet hemi sky, fog 50..155, crowd stands with lit heads
  (`emissive: 0xffb066`), stage jambs + beam + marquee.
- The stage rail appended LAST: 28 m of steel on the strictly flat apron at
  the house law; 47 rails across eleven sources, every stored `grind.ri` index
  rides untouched (the paling / cap-chain precedents).
- LINE: the bowl IS the line — pure roll, no pops. Drop on the apron at the
  seat, climb the tiers on the smoothstep's own grade, crest the rim at 4.5 on
  the ground, launch the face, land the east apron's flat: zero tumble at any
  tick, 3.9 s into the 24 s clock with a full second of slack (the lemcheck
  shape). The pop-timing variant tumbled and was abandoned — the ground's own
  grade carries the climb, so the line is the park, not a trick.
- Laws: every grindcheck pin the park moves re-anchored (22 red → 0) + THREE
  new rows (FIELD / LINE / KIT); prove-red `--mutate amphflat` (empties the
  shared TIERS10 instance — the crestflat precedent's form) reddens exactly
  the FIELD and LINE rows, KIT stays green by law. ALL GREEN, 1659 rows,
  exit 0.
- Breadth law: the baseline gains its `amphitheatre` entry (v5 stream, stage
  16, 760 ticks, markFrom 340) — the mark window seats on the measured span:
  the south apron's roll 340-550 at 4.8-6.8 m/s, then the tail crosses the
  seam column west at ~570 into the speedway's approach (the city is one
  continuous field — measured and described, the yards entry's honesty
  precedent); zero tumbles across the 760.
- Picker law (#10839): 👑 AMPHI rides the lobby grid — the tenth park is one
  tap away, verified on the phone drive.
- Real drive, both sizes, zero page errors: desktop 1280×720 contract-driven
  (`reset(7)` + 300 driven steps at stage 16, rider on the theatre field at
  6.5 m/s); phone 390×844 with touch — picker tap → canvas drop-in on the
  seat → VirtualControls renders → a real touch pair on the float stick
  dispatches `ArrowRight` and steers in real time. Screenshots in the lane's
  scratch.
- Critic (#7781): the gate refused the first merge until the squad's verdict
  existed — recorded both sides on the slice's named run (`east` × 2 cameras),
  judged PASS (48 calls, 447.8 s; sim traces byte-identical on the named run —
  the theatre does not touch the east district's ground), store record under
  `verdicts/e61e1eb/`, marker on the PR. The speedway precedent's shape.
- **Carry-forward from lane a's wrap**: the railmanualcheck frozen-v4-stream +
  dead-end-ratchet debt (stale at 14 since #10853's cap chain) still has no
  open issue — the warden has not filed it, and the amphitheatre's stage rail
  moved the counts again (#8761's census is 47 rails across eleven sources).
  Noted here so it does not evaporate.

## Next queued

- The railmanualcheck debt above wants one owner lane and one issue.
- **Lane b's plumbing note, folded from their wrap so it does not evaporate
  when this report replaces theirs on main:** the canonical wrap branch
  `state/b-wrap` is still squatted by the clean worktree
  `retrogames-forge-ssx-scout-b24` (SSX wrap, PR #10655, merged); their wrap
  went out as `state/b-wrap-joust`. Pruning that clean worktree (safe per
  #3013) would free the canonical name.
- GrindCity's remaining Honest-gaps bullets (the game's README) are the next
  draws if the picker comes back to the game.
- Open PRs never to touch: #10795, #8429, #8272, #9730, #9640, #7790.

## What's playable now

- https://jalfern.com/retrogames/grind-city — the tenth park: the 👑 AMPHI
  card (or stage 16) seats on the orchestra flat facing the tiers; roll east
  up the bowl on the ground's own grade, crest the rim, fly the face, land the
  east apron. The stage rail grinds at the house law; the dusk bowl is the
  only park that is.

## Open questions

- None filed this session — slot c has no `waiting-jon` issues open.

DEPTH: lane=c work=#10939 peak=217108 compactions=3