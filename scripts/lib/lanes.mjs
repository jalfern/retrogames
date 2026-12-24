// lanes.mjs — the Studio fleet planner (#1258). Pure core; the IO shell is
// scripts/lanes.mjs (issues JSON on stdin), the gates are scripts/lanecheck.mjs.
//
// Jon's brief: 2 builder slots + 1 QA slot on the Studio, every lane works the
// WHOLE queue, no lane idles while anything claimable waits, and never two
// lanes on one issue (#878). One place computes the claim order so the warden,
// the board and both playbooks read the same ladder:
//
//   Builder ladder — games first ("builders the reverse"):
//     corpses → jalfern `steer` → `next` → oldest `game-queue` → oldest
//     unclaimed player `feedback` bug → oldest unheld `bug` (#7131). The
//     feedback rung is the builder's OWN work, taken with the normal claim —
//     not a QA borrow (#6178, Jon 2026-12-10: player bug reports are game
//     code, and an idle builder must not fall through to unasked polish work
//     while they wait). The bottom `bug` rung (#7131, Jon 2026-12-13) is the
//     routable form of a lane-filed harness/forge note: every bug note a lane
//     files carries `bug` at filing time, and an idle slot takes the oldest
//     unheld one instead of idling into never-dry POLISH — polish becomes the
//     last resort, not the second-to-last. A `building` bug rides the corpse
//     tier; a `QA — …` title with `bug` stays QA's (#6178). Items a QA
//     lane holds (`building-qa`) never enter the ladder — nor the QA lane's
//     own feedback passes (title `QA — …`, the warden triage's discriminator;
//     polish and art & fidelity passes stay with QA) — nor hand-run lanes'
//     items (`lane:manual`, #3093 — the label is the hand lane's claim on the
//     work; see docs/MANUAL-LANE.md).
//   QA studio — feedback first (the shared LANES.md ladder is that order);
//     when NO free feedback item exists it may take the queue, but only
//     when queue items outnumber the free builder slots — a queued game goes to
//     a builder first, and the #878 flagship-gap fallback stays cheaper still
//     (the warden only asks it when neither kick happened).
//   QA mini (#1290) — the same whole-queue right, one step behind studio: mini
//     joins the queue only when items remain AFTER builders and studio each
//     take theirs (studioReserve = studio lane idle+up+queue-bound, passed in
//     as studioUp by the warden). If studio is down or busy, its share goes to
//     mini instead — no lane idles while a claimable game waits. Transient
//     over/under-reserve is harmless: claim time (#878) owns collision safety.
//   QA mini flagship (#1372) — the #878 flagship fallback reaches mini too:
//     when feedback AND queue leave mini nothing (everything was consumed by
//     builders or studio's reserve), the warden may send mini to an unowned
//     flagship gap instead of idling. The warden only kicks when studio did not
//     take the gap itself this tick (down/busy/queue-bound = the gap survives
//     studio's share), so mini stays the last lane, same reserve shape as #1290.
//   QA mini2 (#2280) — the mini runs a SECOND QA slot, the way the Studio runs
//     builder slots a and b (#1258). Same ladder shape one step further down:
//     mini2 joins the queue only when items remain after builders, studio and
//     mini have each reserved theirs (miniReserve = mini lane idle+up+queue-
//     bound, passed in as miniUp), and the flagship fallback reaches mini2
//     when feedback and queue leave it nothing. Inference on the mini is
//     shared between the two lanes — Jon accepted that. Claim-time collision
//     safety is unchanged: qa-claim.sh's unified namespace (#878) makes the
//     two mini lanes pick different items or yield.
//
// Targets are assigned to FREE slots in slot order (a, b, then the M5 Studio's
// c, d — #6156 — and e, the third M5 slot on trial (#7255)): a busy slot takes
// nothing, so the next free slot inherits its ladder position — every free
// builder aims at a different issue, and the QA lanes' queue shares count all
// five slots. Actual collision safety lives
// at claim time (scripts/forge-claim.sh + qa-claim.sh, cross-namespace); this
// plan only avoids the wasted race.

import { namesSettled } from './settled.mjs'
import { squadOfIssue, titleSquadSlug } from './squads.mjs'

export const OWNER = 'jalfern'

// #5094 step 2 (Jon 2026-12-13): the builder slots are LANES with
// capabilities, not four hand-written blocks. One table is the source of
// truth for the warden's idle detection, its unified kick path, `forge
// status` and the pulse — every consumer reads these same rows, and a new
// slot is a row, not a new case statement. Capabilities are data:
//   loaded  'always' — the job is the factory's own launchd entry (slot a);
//           'job'    — the lane only counts while its job is loaded.
//   model   where the session's inference lives ('local' = the Studio's
//           :8000, 'm5' = the M5 Ultra Studio over Tailscale). The warden
//           gates 'm5' lanes on the endpoint answering; 'local' lanes are
//           the launcher's (forge.sh) business.
//   witness when the liveness witnesses (pgrep, #2121 port, #3419 slot-live)
//           are consulted: 'idle' folds them into freeness (the M5 lanes'
//           m5_free shape), 'kick' consults them at kick time (kick_lane).
//   qaSpill slot a also hosts the QA spill session (#1258 era): a QA item
//           running there holds the slot, exactly like a live session does.
//   stream  the slot's TAP stream log (#7903): the KeepAlive tap mirrors
//           every model token the slot's provider serves, so tap growth
//           AFTER the launcher's `session exit=` line proves the lane's
//           work outlived its session. Names match the tap plists exactly
//           (lanecheck J9 pins the two together).
export const BUILDER_LANES = [
    { id: 'a', job: 'com.jalfern.forge', dev: 5173, log: 'last.log', stream: 'stream-builder.log', model: 'local', loaded: 'always', witness: 'kick', qaSpill: true },
    { id: 'b', job: 'com.jalfern.forge-b', dev: 5178, log: 'last-forge-b.log', stream: 'stream-builderb.log', model: 'local', loaded: 'job', witness: 'kick' },
    { id: 'c', job: 'com.jalfern.forge-c', dev: 5181, log: 'last-forge-c.log', stream: 'stream-builderc.log', model: 'm5', loaded: 'job', witness: 'idle' },
    { id: 'd', job: 'com.jalfern.forge-d', dev: 5182, log: 'last-forge-d.log', stream: 'stream-builderd.log', model: 'm5', loaded: 'job', witness: 'idle' },
    // #7255: lane e — the third M5 Studio builder, on trial until 2027-01-08.
    // Removable without leftovers: delete this row, the two plists, the
    // forge.sh tap branch and the warden literals, and the factory forgets it.
    { id: 'e', job: 'com.jalfern.forge-e', dev: 5183, log: 'last-forge-e.log', stream: 'stream-buildere.log', model: 'm5', loaded: 'job', witness: 'idle' },
]
// Session identity lives in the prompt (forge.sh's SLOT_PAT). Slot a's
// pattern also matches pre-#1258 prompts ("THE FORGE." with no slot word),
// so a session in flight across the deploy still owns its slot.
export const lanePattern = (id) => (id === 'a'
    ? 'opencode run.*THE FORGE( on slot a)?\\.'
    : `opencode run.*THE FORGE on slot ${id}\\.`)
// The model endpoints the warden probes (forge.sh holds the same literals;
// lanecheck pins the two together).
export const LOCAL_MODEL_URL = 'http://127.0.0.1:8000/v1'
export const M5_MODEL_URL = 'http://100.65.45.116:8000/v1'

export const has = (i, name) => (i.labels || []).some((l) => (typeof l === 'string' ? l : l.name) === name)
export const isOpenIssue = (i) => i.state === 'open' && !i.pull_request
// #6745: park evidence has two mechanical carriers the planner must honor —
// the `parked` label ("Jon: not now, not killed. No lane picks it up.", live
// on #549) and the `STALLED:` title prefix (the repo's documented breaker —
// dailylog.mjs reads the same prefix; live on #3941, which rode the corpse
// tier's `building` label into the warden's kicks). A park Jon records only
// in a comment (#1712) is invisible to this pure core — the warden's $ISSUES
// carries no comments — so the park must be applied as the `parked` label to
// be honored; the label is the sanctioned carrier for comment parks.
// squadgate.mjs SHARES this predicate for its squad-shelf count (#8257): a
// parked issue is Jon's ball or a declared breaker, never claimable shelf.
export const parked = (i) => has(i, 'needs-approval') || has(i, 'waiting-jon') || has(i, 'question') || has(i, 'stalled')
    || has(i, 'parked') || String(i.title || '').startsWith('STALLED:')
// #8295: the SHELF predicate — an issue a squad lane can actually CLAIM: not
// held (`building`/`building-qa`) and not parked. Callers feed it OPEN,
// non-PR issues (both readers query state=open and drop PRs — squadgate's TSV
// rows carry no state field). squadgate counts the squad's shelf with it
// (#8257 made the count shared with the planner); the director's replan-due
// rule counts it too (`passState` in lib/squadplan.mjs): one predicate, three
// readers — gate, ladder and director never disagree about what is claimable.
export const shelfOpen = (i) => !has(i, 'building') && !has(i, 'building-qa') && !parked(i)
// #10894: the occupancy half of workability. A wet slice fences a lane only
// while a squad lane can WORK it: an open `building`/`building-qa` issue on a
// squad game means a live lane holds that game's directory (LANES.md's
// parallel-lane law — no other lane may touch src/games/<game>/), so the
// squad's own slices are unworkable and must not fence the lane off the
// default queue forever (#10887: one wet-but-held slice stranded a squad lane
// behind a slice it could never claim). Carriers are the planner's — the
// `squad:` label first, the title second. All lanes share the jalfern account,
// so the holder is NOT excluded: any building issue counts, even one the
// claiming lane itself holds. A false DRY fails open (the gate falls through
// to the #8295 wait, never strands); the director's dryness predicate
// (passState) stays separate — the gate refuses only while actionable > 0, so
// the two can diverge without stranding anything.
export const gameHeldByBuilding = (rows, slug, squads) => rows.some((i) => {
    if (!has(i, 'building') && !has(i, 'building-qa')) return false
    const carrier = squadOfIssue(i, squads)
    return carrier ? carrier.game === slug : titleSquadSlug(i.title, squads) === slug
})
const qaHeld = (i) => has(i, 'building-qa')
// #6178: the QA lane files its own feedback items titled "QA — <GAME>: …"
// (the warden's triage uses the same QA* title discriminator). Those stay
// with the QA lanes; only player bug reports ride the builder feedback rung.
const qaPass = (i) => /^QA\b/i.test(String(i.title || '').trim())
// #7248: Jon's settled/paused list gates the ladder. Entries name games
// (scripts/settled.json); an issue NAMES a listed game when its title carries
// the entry's name on word boundaries (titles name their game — #2571; the
// boundary is what keeps "Ultima I" from holding "ULTIMA III" work). The hold:
//   - a jalfern `steer` on the issue overrides the list, for that one issue
//     (Jon's word on the issue beats his word on the game — the list is his
//     too, and steer is the sanctioned per-issue channel);
//   - paused: EVERYTHING is held — the issue is skipped where it sits, never
//     closed (unpausing brings it back as it was);
//   - settled: everything held EXCEPT a real player `feedback` bug (the
//     feedback label with a non-QA title — #6178's discriminator): player bug
//     reports on settled games are still fixed. QA-filed passes ("QA — …"),
//     `next`/`game-queue` items and `bug` notes for the game decline.
// Hold means "the ladder never returns it" — the issue stays open, labels and
// all; nothing is closed, edited or commented.
const settledHold = (i, settled, owner) => {
    const e = namesSettled(i.title, settled)
    if (!e) return false
    if (has(i, 'steer') && i.user && i.user.login === owner) return false
    if (e.state === 'paused') return true
    return !(has(i, 'feedback') && !qaPass(i))
}
// #3093: `lane:manual` marks work a hand-run lane owns or will own (docs/MANUAL-LANE.md).
// It never enters any automatic ladder — not the builder tiers (a manual claim carries
// `building` too, which would otherwise ride the corpse rung straight to a builder), and
// not the QA queue counts, so no lane is ever kicked onto it by the warden.
const manualHeld = (i) => has(i, 'lane:manual')
const byAge = (a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0)

// builderLadder — every claimable issue for a builder slot, best first.
// settled (#7248): parsed scripts/settled.json entries — issues naming a
// listed game are held (see settledHold): paused holds everything but a
// jalfern `steer`; settled holds everything but a real player `feedback` bug
// and a `steer`. Held issues stay open, skipped where they sit.
// squads + lane (#7557): the fence. A lane in a squad gets ONLY that squad's
// `squad:<game>` issues — the same tier order, the same hold rules, the squad
// filter applied first (a `squad:<game>` player `feedback` bug is squad work,
// item 2). A lane outside every squad never sees squad-labeled issues: the
// squad's game is the squad's to plan, scout and polish. lane omitted (or
// squads empty) = the unfenced whole-queue ladder, pre-#7557 exactly.
export function builderLadder(issues, { owner = OWNER, settled = [], squads = [], lane = null } = {}) {
    let pool = issues || []
    if (lane != null && squads.length) {
        const sq = squads.find((s) => s.lanes.includes(lane))
        // Two carriers (#7557 item 2): the `squad:<game>` label (warden
        // triage labels what it can at arrival) and the game the TITLE
        // names — an unlabeled player report titled "Grind City: flicker"
        // is squad work the moment the squad exists.
        const isSquadWork = (i, list) => squadOfIssue(i, list) != null || titleSquadSlug(i.title, list) != null
        pool = sq
            ? pool.filter((i) => isSquadWork(i, [sq]))
            : pool.filter((i) => !isSquadWork(i, squads))
    }
    // #8724 defect 2: holder_live — the warden's plan-time prefetch stamps
    // this on open building issues whose holder verdict is a live lane
    // (<90 min). A held issue is another lane's work in progress: it leaves
    // the ladder ENTIRELY — the ok filter, not just the corpse tier, because
    // a building+game-queue issue would otherwise leak into the queue tier
    // and be handed out. Absent field = today's behavior exactly (fail-open:
    // the kick-time target-held check remains the backstop).
    const ok = pool.filter((i) => isOpenIssue(i) && !parked(i) && !qaHeld(i) && !manualHeld(i) && !settledHold(i, settled, owner) && i.holder_live !== true)
    const isB = (i) => has(i, 'building')
    const steer = (i) => has(i, 'steer') && i.user && i.user.login === owner
    const tier = [...ok.filter(isB),
        ...ok.filter((i) => !isB(i) && steer(i)),
        ...ok.filter((i) => !isB(i) && !steer(i) && has(i, 'next')),
        ...ok.filter((i) => !isB(i) && !steer(i) && !has(i, 'next') && has(i, 'game-queue')).sort(byAge),
        ...ok.filter((i) => !isB(i) && !steer(i) && !has(i, 'next') && !has(i, 'game-queue') && has(i, 'feedback') && !qaPass(i)).sort(byAge),
        // #7131 bottom rung: the oldest open `bug` no upper tier routes — a
        // lane-filed harness/forge note is builder work from birth (`bug` is
        // its routing label; lanes label every bug note at filing time). Held
        // forms stay out: `building` rode the corpse tier above, the rest the
        // ok() filter (parked/waiting-jon/question/stalled/needs-approval/
        // building-qa/lane:manual); a `QA — …` title stays QA's (#6178), and
        // a bug that also carries an upper rung's label dedupes there.
        ...ok.filter((i) => !isB(i) && !steer(i) && !has(i, 'next') && !has(i, 'game-queue') && !has(i, 'feedback') && has(i, 'bug') && !qaPass(i)).sort(byAge)]
    const seen = new Set()
    return tier.filter((i) => (seen.has(i.number) ? false : (seen.add(i.number), true)))
}

// lanePlan — targets + kick flags for the two builder slots and the QA lanes'
// queue-fallthrough flags. freeA/freeB = that slot has no live session;
// bLoaded = the slot-b launchd job exists (the trial is retired, #5440);
// studioUp (#1290) = the studio QA lane is idle, its model answers and its job
// exists — i.e. it will consume one queue item this tick, so mini reserves it.
// miniUp (#2280) = the same fact for the mini lane, so mini2 reserves mini's share.
// freeC/freeD (#6156) = that M5 Studio slot can take a session now: job loaded,
// the M5 Studio's model answers, no live session. Default false: no M5, no change.
// settled (#7248): parsed scripts/settled.json entries — held issues (see
// settledHold) leave the ladder AND the QA lanes' feedback/queue counts, so no
// QA lane is kicked at a listed game's queue item; a `steer` still counts, and
// a settled game's player `feedback` bug still counts as free feedback (it is
// still fixed — #6178's builder feedback rung and QA's feedback-first both
// reach it).
// freeE (#7255) = the same fact for the third M5 slot, on trial.
// squads (#7557): parsed scripts/squads/*.json entries. A lane in a squad
// plans ONLY that squad's `squad:<game>` issues (player `feedback` bugs on
// the game included — item 2 routes them to the squad); a lane outside every
// squad never plans them. Squad issues leave the QA lanes' feedback/queue
// counts too, so no QA lane is kicked at a squad game. A squad lane whose
// squad shelf is empty falls back to the default queue until brief 4's
// director exists (#7557 item 6) — the fallback lanes come back as
// squadFallback for the warden's pulse to name. squads=[] = today's ladder
// exactly (the default forge is the default squad).
export function lanePlan({ issues = [], owner = OWNER, settled = [], squads = [], freeA = false, freeB = false, bLoaded = true, freeC = false, freeD = false, freeE = false, studioUp = true, miniUp = true } = {}) {
    const ladder = builderLadder(issues, { owner, settled, squads })
    // #7557: per-lane ladders. #878 (never two lanes on one issue) holds
    // across ladders: each free slot takes the first item of its OWN ladder
    // that no earlier slot has taken. With no squads every ladder equals
    // `ladder`, so this is the old shared-shift in a new shape.
    const ladderFor = (lane) => builderLadder(issues, { owner, settled, squads, lane })
    const targets = { a: null, b: null, c: null, d: null, e: null }
    const used = new Set()
    const squadFallback = []
    const take = (lane, free) => {
        if (!free) return
        const pick = ladderFor(lane).find((i) => !used.has(i.number))
        if (pick) { used.add(pick.number); targets[lane] = pick.number; return }
        // #7557 item 6: a squad lane with no squad issue waits for the director
        // (brief 4) — until then it falls back to the default queue, and the
        // pulse says so. A non-squad lane whose ladder is empty simply takes
        // nothing (the warden's never-dry covers it).
        const sq = squads.find((s) => s.lanes.includes(lane))
        if (sq) {
            const def = ladder.find((i) => !used.has(i.number))
            if (def) { used.add(def.number); targets[lane] = def.number; squadFallback.push(lane) }
        }
    }
    take('a', freeA)
    take('b', freeB && bLoaded)
    take('c', freeC)
    take('d', freeD)
    take('e', freeE)
    const kick = { a: targets.a != null, b: targets.b != null, c: targets.c != null, d: targets.d != null, e: targets.e != null }

    // Squad issues are invisible to the QA lanes' shares (#7557 item 2): a
    // squad game's feedback routes to the squad, so it must not kick a QA lane
    // — by label OR by the game the title names (same two carriers as the
    // builder fence above).
    const ok = issues.filter((i) => isOpenIssue(i) && !parked(i) && !manualHeld(i) && !settledHold(i, settled, owner)
        && squadOfIssue(i, squads) == null && titleSquadSlug(i.title, squads) == null)
    const feedbackFree = ok.filter((i) => has(i, 'feedback') && !qaHeld(i) && !has(i, 'building')).length
    const queueFree = ok.filter((i) => (has(i, 'game-queue') || has(i, 'next') || has(i, 'steer'))
        && !has(i, 'building') && !qaHeld(i)).length
    const freeSlots = (freeA ? 1 : 0) + (freeB && bLoaded ? 1 : 0) + (freeC ? 1 : 0) + (freeD ? 1 : 0) + (freeE ? 1 : 0)
    const qaStudioQueue = feedbackFree === 0 && queueFree > freeSlots
    // #1290: mini is the LAST lane — it takes the queue only when items remain
    // after builders and (if it can run) studio have each taken theirs.
    const studioReserve = studioUp && qaStudioQueue ? 1 : 0
    const qaMiniQueue = feedbackFree === 0 && queueFree > freeSlots + studioReserve
    // #2280: mini2 reserves mini's share too — one step further down the ladder.
    const miniReserve = miniUp && qaMiniQueue ? 1 : 0
    const qaMini2Queue = feedbackFree === 0 && queueFree > freeSlots + studioReserve + miniReserve
    // #1372: with nothing left for mini in feedback or the queue, mini idles —
    // and an unowned flagship gap outranks idling (#878). Mutually exclusive
    // with qaMiniQueue by construction: the queue wins per tick (e-prime), the
    // flagship stage is the tail. Whether the gap survives studio's SHARE is a
    // runtime fact (down/busy/queue-kicked), decided by the warden, not here.
    const qaMiniFlagship = feedbackFree === 0 && queueFree <= freeSlots + studioReserve
    // #2280: same tail rule for mini2 — nothing left after ALL four lanes'
    // shares, so the warden may send mini2 to an unowned flagship gap.
    const qaMini2Flagship = feedbackFree === 0 && queueFree <= freeSlots + studioReserve + miniReserve

    return {
        targets,
        kick,
        squadFallback,
        qaStudioQueue,
        qaMiniQueue,
        qaMiniFlagship,
        qaMini2Queue,
        qaMini2Flagship,
        counts: { ladder: ladder.length, feedbackFree, queueFree, freeSlots, studioReserve, miniReserve },
    }
}
