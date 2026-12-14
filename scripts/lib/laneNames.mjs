// #5094 (Jon, 2026-12-14): the ONE mapping from internal lane ids to visible
// names (machine + number). The internal ids — slot letters, QA node names —
// are what session prompts, launchd jobs, warden greps, claim comments and log
// files carry; they stay behind this table. Visible names go first in
// anything a human reads (`forge status`, docs prose). Unmapped internal ids
// (mini2, mbp, builder) keep their id as the visible name.
//
// Deliberately NOT in lib/lanes.mjs: that module is the queue planner, and
// the planner must never count or wait on a lane (#4821 pins it free of QA
// node ids). This file is display data only — no planner reads it. The table
// renders through `scripts/lanes.mjs --lane-table` as LANE_<ID>_NAME, which
// `scripts/forge` reads for `forge status`. Both materialisation sites of the
// bin (warden 1f + forge status) copy this file with the rest of the import
// closure, the settled.mjs pattern (#7248, lanecheck J4).
export const LANE_NAMES = {
    a: 'M3 Studio 1',
    b: 'M3 Studio 2',
    c: 'M5 Studio 1',
    d: 'M5 Studio 2',
    e: 'M5 Studio 3',
    studio: 'M3 Studio 3',
    mini: 'M5 mini 1',
    gpu3090: 'PC 3090 1',
}