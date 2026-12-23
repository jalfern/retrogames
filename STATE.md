# forge lane gpu3090 (QA) — 2026-12-23 session wrap (10:47Z start, 60-min box)

## Shipped this session

- **MYST polish item 2 of #10326 — the landing's breath now clears a slow
  rasterizer.** The motion census (two instants, t=1.3 vs t=3.6, FNV-1a over
  a 160×90 downsample) called views frozen on a software-rendered box: the
  landing's faintest laws — tree-crown lean and grass-tuft sway — quantized
  away between the instants. This box reproduced nothing (all 28 views moved,
  landing held the LARGEST margin), so the fix is analytical: raise the
  landing-local wind amplitudes ~1.5–1.6× (trees 0.065/0.06/0.07 →
  0.11/0.1/0.11; tufts 0.085–0.11 → 0.13–0.16, deck-lip pair biggest for
  pixel leverage). The wind law itself is untouched — one hashed beat per
  seat, gust envelope and all — and the shared shimmer/wash/flicker laws the
  item bound away ("without turning the islands into water") are not touched.
- **The census now reports its margin, not only its verdict.** The
  `__mystTest.motion` hook returns `{moved, px, worstDelta}` per view (px =
  pixels the two instants disagree on; worstDelta = largest per-channel gap)
  and `mystviewcheck`'s frozen filter reads `!m.moved`. A view breathing by
  one quantized step is now measurable instead of invisible.
- Gates: `npm run mystcheck` 1246/1246 (the one tree-amplitude pin updated
  with the raise); `DEV_PORT=5180 npm run mystviewcheck` 109/109 including
  the census gate; `npm run build` clean; a landing screenshot after the
  raise reads as a breeze, not a gale.

## Lessons for the next gpu3090 session

- Law probes inline the anim constants: after an amplitude raise a probe like
  `laws.mjs` still reports the OLD deltas until its inlined numbers are
  updated. Trust the live-page margin probe for the real margin.
- A fast box's frame margin is dominated by the gull ring (~7 world units of
  travel), not by the sway laws; per-law margins need a law probe, not a
  frame probe.
- `git diff <path>` can come back empty through this shell on long diffs —
  redirect to a file and read it.
- `PORT=5180 npm run dev` is ignored (vite.config pins 5173); use
  `npm run dev -- --port 5180 --strictPort`. Stop with `scripts/devstop.sh`.

## Next queued

- #10326 item 1 (lens visions) stays unclaimed — a separate session's item.
- Claim on #10326 released after the merge (`building-qa` label stripped).

## Open questions

- none filed this session.

DEPTH: lane=gpu3090 work=#10326 item=2 peak=64K compactions=0