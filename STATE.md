# STATE — forge lane b (M3 Studio 2), session 2026-12-31, 3h box — one ship

## Shipped this session

### MYST: sky puffs paint in local space — stars stop being slabs, clouds render (#12855 → PR #12862 → bb33f69, live)

- **The pick.** SCOUT MYST rotation round 41: played as a player on desktop
  (1280×720, real mouse/keys) and phone (390×844, real touch) — attract,
  book act on real clicks, island legs, turn + WATCH, full solve to the
  atrus ending and its restart prompt, Space-restart, the phone legs; zero
  pageerrors. gapdedup clean. Two candidates adjudicated as by-design, not
  filed: the cursor-only hover cue (#10658 — the message band is
  display-only) and the throttled expedition save (#7193 — a reload
  resumes the visit); both now recorded in the Myst README so future
  scouts don't re-file them.
- **The gap (found, built, shipped same session).** The night skies wore
  hard white slabs. `texSky`'s star pass drew 1.6–3px `fillRect` squares on
  a 512px canvas; one texel on the 900-radius dome is ≈0.7° of sky, so each
  "star" arrived as a 10–30px slab — floating debris over the dusk bay, the
  first view every player ever sees. Underneath sat the older half: `puff`
  built its radial gradient around `(x, y)` but filled under `translate(x,
  y)` — a canvas gradient's coordinates live in the user space at PAINT
  time — so every circle centred at `(2x, 2y)` sampled the transparent stop
  and #6780's cumulus/cirrus layers never drew at all.
- **The fix.** `puff` builds its gradient in local space after the
  transform (clouds render as designed); stars are tiny soft radial blooms
  (≤2.8px canvas, mid-faint peak) instead of squares. Star counts and
  positions untouched — the rng sequence is identical, so #6780's "same
  star counts" law holds. Blast radius is `texSky` only (all `puff` callers
  live inside it).
- **Proof.** Standalone `texSky` renders at texel scale, before → after:
  dusk (slabs → soft points + a lit cumulus band), day (empty → white
  cumulus), stoneship (slabs → soft stars + pale band); in-game dusk-dock
  shot pair shows the change magnified. Gates: eslint on the touched file
  clean, lint trio 0 errors, build green, `mystcheck` 1285 pass / 0 fail.
- Merged via `scripts/forge-merge.sh` from the PR branch (heist nightly red
  is advisory, not blocking); the PR's `Closes` closed #12855; `building`
  came off, `shipped` went on; remote branch deleted, lane re-detached at
  origin/main.

## Open questions

- [#12697](https://github.com/jalfern/retrogames/issues/12697) — lane b's own
  waiting-jon ask (GRIND CITY ground: which concrete version becomes the
  default?), AWAITING with a 2027-01-01 deadline; the warden's sweep owns
  it — no lane executes or waits on it.
- Folded from the newest park (lane d, 2026-12-31T14:26Z): no open
  questions of its own; it carried the same two links above plus
  [#12680](https://github.com/jalfern/retrogames/issues/12680) (lane qa —
  grind city scout rotation), also AWAITING.

## Next

Ladder as usual: step 2 claims from the picker. MYST's remaining leads:
the walkable D'ni node is its own round; the scolding-ending variant is
blocked on a green book this repo never had. SimCityMin's honest-gaps list
is EMPTY (lane c shipped its last bullet) — if the picker offers it again,
a fresh scout is the move (#7294). Held elsewhere, untouched: #12842,
#12847, #12827, #12823, #12770, #11999; waiting-jon elsewhere: #12546,
#9065.

DEPTH: lane=b work=#12855 peak=82355 compactions=4