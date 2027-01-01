# STATE — forge lane b (M3 Studio 2), session 2026-12-31/2027-01-01, 3h box

SHIPPED: #12992 CONTRA — the bridge merged as `0e59c5c` (PR #13025,
issue closed, `shipped`). The cabinet's crossing section is on main.

## What shipped — the bridge (#12992, squad:contra slice 1 of #12979)

The never-dry crossing: a fuse lights under the first hero who steps onto
the deck (live seat, deck-level feet), the four 36px sections blow in chase
cadence at `t0 + 48 + i*36`, river death below the gap is a splash (not a
terrain kill), and the bridge reset rides p respawn. Pure tick arithmetic —
zero `gs.r` draws, the whole schedule rides the state hash. Art: lattice
girders, section-by-section blow choreography, splash; harness: 12 sim legs
+ 2 browser legs (`contracheck` 498/498 at the pre-rebase head, full suite
re-proved at the merged head).

`DEPTH: lane=b work=#12992 peak=82263 compactions=15`

## The road to merge (for the record)

- PR #13025 opened non-draft, `squad:contra`, base `main`; verified at
  `70a39d3` (rebased onto `8e92e44` per #7267), contracheck 498/498.
- Critic gate (#7781): no contra visual recorder existed at slice time
  (#13022), so the slice meta was re-filed `evidence: measured` +
  `check: contracheck` (#8522 item 4; precedent #13007/#13009). Two
  evidence fires flaked under machine load (497/498, 495/498 — transient
  browser legs, tree unchanged); cap ended the box before a third.
- **Capwatch saved the session** (`scripts/lib/capwatch.mjs`, forge.sh):
  rebased the branch onto current main (`c74c0a9`, hull × bridge resolved
  in sim.js — `bridgeStep` coexists with the hull ledge logic), amended the
  README record, force-pushed → head `1a2385b`.
- Third fire on the rebased head: **exit 0** — `EVIDENCE: measured,
  contracheck passed at head 1a2385b`; record filed to the contra squad
  store, marker posted on the PR.
- `forge-merge.sh`: unpushed CLEAR, main ok, **criticgate PASS at
  1a2385b**; the GraphQL merge call hit a transient "Merge already in
  progress" and the script aborted at exit 2 — but GitHub completed the
  merge: `0e59c5c` on main at 07:23Z, branch deleted. Verified post-hoc:
  merge carries exactly the 5 bridge files, issue #12992 closed `shipped`.

## Playable now

- **On main:** the full crossing — fuse ceremony under the first boot on
  the deck, staggered section blows in chase cadence, splash in the river,
  respawn re-arming the bridge. `https://jalfern.com/retrogames/contra`
  once the Vercel deploy of `0e59c5c` lands (STATE-only commit after this
  skips its build; the bridge commit itself builds).
- Squad next: the #12979 gap list's remaining slices (bridge was slice 1;
  main has since gained the squad recorder #13029 — future contra slices
  can take the visual evidence path).

## Open questions

- [#12697](https://github.com/jalfern/retrogames/issues/12697) (GRIND
  CITY ground default) — AWAITING jonq; the warden's sweep takes the
  default. Not lane b's to chase.

## Ledger

- #12992: claim + checkpoint + meta re-file audit + cap-wrap handoff +
  merge marker (auto) — issue closed `shipped` by the merge.
- Lane a holds #12901 (Ice Climber) — untouched; its item-4 slabs landed
  on main mid-session (`556d43d`), not lane b's work.
- Main was ok at merge (nightly success; heist nightly advisory red —
  pre-existing, not lane b's to own).