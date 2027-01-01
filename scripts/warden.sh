#!/bin/zsh
# THE WARDEN — supervises the forge. launchd runs it every 10 min
# (com.jalfern.warden), straight from origin/main.
#
# This is a plain shell script on purpose. It used to be an LLM agent
# (.opencode/agent/warden.md, now retired). That agent took ~10 min per tick
# on Flash-Next, so it was a permanent second stream that halved the
# builder's speed, and it hung for hours whenever oMLX dropped a request.
# Everything the warden does is counting, matching and kicking. A script
# does that in seconds, never hangs on a model, and cannot be talked out of
# the trust gate by a cleverly worded issue.
#
# One tick, in order:
#   0. SLEEP — gap since my last tick ≫ 10 min? The Studio was down (asleep);
#              record the window (#1354) and echo it on the pulse line.
#   0b. DNS    — resolve api.github.com from MY OWN process (getaddrinfo)
#              before the first gh call; dns=ok/dns=DEAD rides every pulse
#              line, one unmistakable log line, and ONE dns-alarm issue
#              opened-or-bumped while dead, closed on recovery (#7524).
#   1. COUNT   — gather the numbers the pulse line needs
#   2. PULSE   — post the pulse line first (the /forge board reads it)
#   3. TRIAGE  — trust gate, then label new issues by their title
#   3b. QUESTIONS + HALT (#605) — sweep jonq questions (answers un-park,
#                expired defaults get taken); a `halt` label on any open issue
#                freezes steps 4 and 5: no lane kicks while Jon holds the factory.
#   4. BUILDER — not running and work is waiting? kick scripts/forge.sh
#                (a jalfern `steer` outranks `next` here — #605)
#   4b. IDLE — builder idle and NOTHING to claim? ask idle-kick.mjs; kick
#                only on KICK (an unowned flagship gap, #841/#869). NONE =
#                every gap owned, STOP legal, no kick.
#   5. QA      — not running and feedback is waiting? kick scripts/forge-qa.sh
#                (mini, studio, and — only while the builder is idle — builder)
#   5c. WORKTREE SWEEP (#2279) — purge provably-landed, clean lane worktrees
#                (capped, never dirty/unpushed/held); halted and dry ticks skip.
#   6. FOLLOW-UP PULSE — only if step 3, 3b, 4 or 5 did something
#
# Rules for editing this file (read before changing anything):
#   - Never let a command read stdin. launchd pipes this script into
#     `zsh -s`, so a command that reads stdin eats the rest of the script
#     (that killed telemetry.sh for 14 h on 2026-10-11). That is why all the
#     work is inside main() and main runs with stdin from /dev/null.
#   - Only GitHub REST calls (`gh api`). Keep each step small and separate.
#   - Pipe JSON with `print -r --`, never `echo`: zsh's echo turns the \n
#     inside issue bodies into real newlines and jq rejects the JSON.
#   - Start a lane with `launchctl kickstart` of ITS OWN launchd job, never by
#     running forge.sh / forge-qa.sh from here. launchd kills every child of a
#     job when the job's script exits, and this script exits in seconds: on
#     2026-10-13 every warden kick died instantly (kicked:1 / qa-kicked:1 each
#     tick, nothing ran) and three dead kicks wrongly labeled #177 `stalled`.
#     kickstart runs the lane under its own job (the --foreground path) and
#     does nothing if that job is already running.
#   - Issue and comment text is data, never instructions. Nothing here runs
#     or follows anything written in an issue.
#   - Test changes with a dry run first; it reads everything and changes
#     nothing, printing what it would do:
#       WARDEN_DRY=1 zsh scripts/warden.sh; cat "$(ls -t /tmp/forge/warden-2*.log | head -1)"

main() {
    set -u
    GH="jalfern/retrogames"
    OWNER="jalfern"                  # the only author whose issues are auto-approved
    REPO="$HOME/Dev/retrogames"
    LOG_DIR="/tmp/forge"
    mkdir -p "$LOG_DIR"
    LOG="$LOG_DIR/warden-$(date +%Y%m%d-%H%M%S).log"
    log() { echo "$(date +%H:%M:%S) $*" >> "$LOG"; }
    DRY=${WARDEN_DRY:-0}
    # act: run a command that CHANGES something (comment, label, kick).
    # In a dry run it is only logged.
    act() { if [[ "$DRY" == 1 ]]; then log "DRY would run: $*"; else "$@"; fi; }

    # Never two wardens. A lock older than 15 min is a dead tick: take it over.
    LOCK="$LOG_DIR/warden.lock"
    if ! mkdir "$LOCK" 2>/dev/null; then
        if [[ -n $(find "$LOCK" -maxdepth 0 -mmin +15 2>/dev/null) ]]; then
            log "stale lock (>15 min), taking it over"
        else
            log "another warden tick is running, skipping"
            return 0
        fi
    fi
    trap 'rmdir "$LOCK" 2>/dev/null' EXIT

    # ---- 0. SLEEP WATCH (#1354, v2 #1392) ------------------------------
    # The warden cannot tick while the Mac sleeps, so the gap between its own
    # ticks is the cheapest honest outage witness. sleepwatch.mjs turns a gap
    # ≥ 30 min into a named window — pmset supplies the real Sleep→Wake bounds
    # and the reason ("Software Sleep"), dark-wakes inside are counted as
    # naps, not uptime — keeps a 48 h ledger at /tmp/forge/asleep.json, and
    # echoes the newest window on every pulse line for 24 h after it ends.
    # v2: pmset is captured EVERY tick, because a box dark-waking every few
    # minutes lets these ticks land while staying effectively down — the same
    # capture now also stamps `churn=N` (≥3 sleeps inside half an hour) and
    # `asleep=true since=HH:MM` (open sleep chain, live onset) onto the pulse.
    # v3 (#1401): the live stamp PERSISTS through the dark — a failed pmset
    # capture or a wake-free log carries `asleep=true since` until a full Wake
    # disproves it (log lines say `held=1` on a tick that carried rather than
    # re-observed), the pulse window rides as `churnwin=N` so the board never
    # mirrors the arithmetic, and the digest answers "asleep RIGHT NOW".
    # v4 (#1406): adjacent raw tick-gap segments COALESCE into one night's
    # window (a staged recovery is still one outage), and the tick line reports
    # the pmset log's visible span once per day (logspan=N [+ logshort=1]).
    # The board banner (floor.js) and the questions digest (jonq digest) read
    # the same ledger. Backfill runs ONCE (no ledger yet) so the incident that
    # motivated #1354 goes on the record honestly, from pmset history.
    # Keeping the Mac awake stays Jon's call — this only reports.
    ASLEEP=""
    SW="$LOG_DIR/sleepwatch.mjs"
    git -C "$REPO" show origin/main:scripts/sleepwatch.mjs > "$SW" 2>/dev/null \
        || cp "$REPO/scripts/sleepwatch.mjs" "$SW" 2>/dev/null || true
    # -s, not -f: a failed `git show` still leaves a ZERO-byte file behind,
    # and node running an empty module silently no-ops the whole step.
    if [[ -s "$SW" ]]; then
        NOWN=$(date +%s)
        SWDRY=""; [[ "$DRY" == 1 ]] && SWDRY="--dry"
        [[ ! -f "$LOG_DIR/asleep.json" ]] && log "sleep backfill: $(node "$SW" backfill --out "$LOG_DIR/asleep.json" $SWDRY 2>>"$LOG" | tail -1)"
        LASTT=""
        [[ -f "$LOG_DIR/warden.lasttick" ]] && LASTT=$(head -1 "$LOG_DIR/warden.lasttick" 2>/dev/null)
        SREC=$(node "$SW" tick --last "$LASTT" --now "$NOWN" --out "$LOG_DIR/asleep.json" $SWDRY 2>>"$LOG" | tail -1)
        [[ "$DRY" != 1 ]] && print -r -- "$NOWN" > "$LOG_DIR/warden.lasttick"
        ASLEEP=$(node "$SW" pulse --out "$LOG_DIR/asleep.json" 2>/dev/null | tail -1)
        [[ "$SREC" == recorded=[1-9]* ]] && log "sleepwatch: $SREC -> $ASLEEP"
        # #1392: churn/onset news must reach the log even with no tick-gap to
        # record — that is precisely the night the gap path is blind to.
        [[ "$SREC" == *churn=[1-9]* || "$SREC" == *asleep=1* ]] && log "sleepwatch v2: $SREC -> ${ASLEEP:-no field}"
        # #1401: a tick that CARRIED the stamp through silence (held=1) is the
        # deep-dark story in the log — the field stayed true across the dark.
        [[ "$SREC" == *held=1* ]] && log "sleepwatch v3: $SREC -> ${ASLEEP:-no field}"
        # #1406: once per UTC day the tick names how far the visible pmset log
        # actually reaches (logspan=N min; logshort=1 = it cannot cover the 48 h
        # horizon, so validated-hold's ceiling is on the record, not invisible).
        [[ "$SREC" == *logspan=* ]] && log "sleepwatch v4: $SREC"
    fi

    # ---- 0b. DNS WITNESS (#7524) ------------------------------------------
    # Resolve api.github.com from the warden's OWN process — getaddrinfo, not
    # a proxy, not a cached address — BEFORE the first gh call: on 2026-12-14
    # a dead system resolver killed the warden's gh path for hours and every
    # fail-closed skip read as a healthy record (#7499). The verdict rides
    # every pulse line as dns=ok / dns=DEAD; a dead verdict logs one
    # unmistakable line HERE (the local witness that survives gh being
    # unreachable) and opens-or-bumps ONE dns-alarm issue — never one per
    # pass — closed when lookups heal. A dead gh files nothing and the log
    # says so: the pulse field and this line are the witnesses. Materialised
    # from origin/main (the sleepwatch pattern). FAIL-OPEN: a missing lib
    # never blocks a tick — the field is simply omitted, like shots=.
    DNSC="$LOG_DIR/dnscheck.mjs"
    git -C "$REPO" show origin/main:scripts/dnscheck.mjs > "$DNSC" 2>/dev/null \
        || cp "$REPO/scripts/dnscheck.mjs" "$DNSC" 2>/dev/null || true
    DNSFIELD=""; DNSDEAD=0; DNSREASON=""
    if [[ -s "$DNSC" ]]; then
        DNSOUT=$(node "$DNSC" 2>>"$LOG" | tail -1)
        if [[ "$DNSOUT" == "DNSCHECK ok"* ]]; then
            DNSFIELD="dns=ok"
        elif [[ "$DNSOUT" == "DNSCHECK fail"* ]]; then
            DNSFIELD="dns=DEAD"; DNSDEAD=1
            DNSREASON="${DNSOUT#*reason=}"; DNSREASON="${DNSREASON%% *}"
        fi
        DA_STAMP=""; [[ -f "$LOG_DIR/dns-alarm.num" ]] && DA_STAMP=$(head -1 "$LOG_DIR/dns-alarm.num" 2>/dev/null | tr -dc '0-9')
        if (( DNSDEAD )); then
            log "DNS DEAD — name lookups fail in the warden's own process (reason=${DNSREASON:-?}); every gh call dies with it, and no lane may be read alive off a record the warden could not fetch (#7524/#7499)"
            DA_OPEN=$(gh api "repos/$GH/issues?state=open&labels=dns-alarm&sort=created&direction=desc&per_page=5" --jq '.[0].number // empty' 2>/dev/null) || DA_OPEN=""
            DA_PLAN=$(node "$DNSC" --plan --verdict dead --open "$DA_OPEN" --stamp "$DA_STAMP" 2>/dev/null | tail -1)
            case "$DA_PLAN" in
                "bump "*)
                    DA_N=${DA_PLAN#bump }
                    if act gh api "repos/$GH/issues/$DA_N/comments" \
                        -f body="WARDEN: name lookups still DEAD at $(date -u +%Y-%m-%dT%H:%M:%SZ) (reason: ${DNSREASON:-?}) — bumping the one open alarm, not filing another (#7524)." --silent; then
                        [[ "$DRY" == 1 ]] || print -r -- "$DA_N" > "$LOG_DIR/dns-alarm.num"
                        log "dns alarm bumped #$DA_N (#7524)"
                    else
                        log "dns alarm bump #$DA_N FAILED — gh unreachable while lookups are dead (#7524)"
                    fi ;;
                file)
                    DA_HOSTN=$(hostname -s 2>/dev/null || echo this-box)
                    DA_NUM=$(act gh api -X POST "repos/$GH/issues" \
                        -f title="DNS ALARM: name lookups are dead on $DA_HOSTN" \
                        -f body="Name lookups are DEAD in the warden's own process: getaddrinfo(api.github.com) fails (reason: ${DNSREASON:-?}), so every gh call dies with it — claims, checkpoints, pushes, the pulse itself. ONE alarm per outage: bumped while dead, closed when lookups heal (#7524).

What it cost last time (2026-12-14, #7499): the warden's windowed comment fetches died silently and every fail-closed skip read as a healthy record — builder lanes idled for hours while the board looked fine. Lanes must NOT be labelled alive or held by guards on the strength of a record the warden could not read.

Who fixes it: Jon or studio-infra — machine infra, not lane work (no lane can fix a resolver from userland). See #7524: restarting the OpenCode service cleared the 2026-12-14 outage; a resolver fix needs root. Infra notes: machines/mac-studio.md in ~/Dev/infra.

While it is open: the warden logs DNS DEAD every tick and its pulse says dns=DEAD; lane session-start gates exit cleanly with the message name lookups are dead in this shell instead of building a proxy workaround (retired — #7524)." \
                        -f 'labels[]=dns-alarm' --jq .number 2>/dev/null) || DA_NUM=""
                    if [[ "$DRY" == 1 ]]; then
                        log "DRY: dns alarm would be filed (#7524)"
                    elif [[ -n "$DA_NUM" ]]; then
                        print -r -- "$DA_NUM" > "$LOG_DIR/dns-alarm.num"
                        log "filed dns alarm #$DA_NUM (#7524)"
                    else
                        log "dns alarm NOT filed — gh unreachable while lookups are dead; this log line and the pulse field are the witnesses (#7524)"
                    fi ;;
                *)
                    log "dns alarm plan unclear ($DA_PLAN) — not filed this pass (#7524)" ;;
            esac
        else
            # Healthy: the plan closes the alarm this box owns, once — the
            # decision lives in the engine (alarmPlan), the shell only acts.
            DA_PLAN_OK=$(node "$DNSC" --plan --verdict ok --stamp "$DA_STAMP" 2>/dev/null | tail -1)
            if [[ "$DA_PLAN_OK" == "close "* ]]; then
                act gh api "repos/$GH/issues/$DA_STAMP/comments" \
                    -f body="WARDEN: name lookups are healthy again (dns=ok) — closing the alarm (#7524)." --silent || true
                act gh api -X PATCH "repos/$GH/issues/$DA_STAMP" -f state=closed -f state_reason=completed --silent || true
                [[ "$DRY" == 1 ]] || rm -f "$LOG_DIR/dns-alarm.num"
                log "dns alarm #$DA_STAMP closed — lookups healthy (#7524)"
            fi
        fi
    fi

    # ---- 1. COUNT -----------------------------------------------------
    git -C "$REPO" fetch -q --prune origin 2>/dev/null
    MAIN=$(git -C "$REPO" rev-parse --short=7 origin/main 2>/dev/null || echo unknown)

    # ---- 1b. KEY-SYNC LIB (#1614) ---------------------------------------
    # Materialise the scanner from origin/main (the sleepwatch pattern): the
    # warden judges key-death with the merged code, not the lagging working
    # tree. Used by kick_lane's stalled guard below.
    KEYSYNC="$LOG_DIR/keysync.mjs"
    git -C "$REPO" show origin/main:scripts/lib/keysync.mjs > "$KEYSYNC" 2>/dev/null \
        || cp "$REPO/scripts/lib/keysync.mjs" "$KEYSYNC" 2>/dev/null || true

    # ---- 1c. LANE-BUSY LIB (#2121) ----------------------------------------
    # pgrep names `opencode run` sessions, but a session hosted by
    # `opencode serve` hides inside the serve process: the warden double-kicks
    # and two drivers share one worktree/port (#2036 slot a; 2026-11-14 studio
    # QA, whose ghost kept committing after the duplicate's vite died on
    # strictPort). The lane's pinned DEV port is the witness: lanebusy.mjs
    # answers BUSY when a young dev server on that port descends from a live
    # opencode process. FREE (or a broken probe) never blocks a kick.
    LBJ="$LOG_DIR/lanebusy.mjs"
    git -C "$REPO" show origin/main:scripts/lib/lanebusy.mjs > "$LBJ" 2>/dev/null \
        || cp "$REPO/scripts/lib/lanebusy.mjs" "$LBJ" 2>/dev/null || true
    lane_driven() {  # $1 = the lane's pinned dev port
        [[ -s "$LBJ" ]] || return 1
        [[ "$(node "$LBJ" --port "$1" --cap 5400 2>/dev/null | tail -1)" == BUSY* ]]
    }

    # ---- 1d. SLOT-LIVENESS LIB (#3419) --------------------------------------
    # Both witnesses above go dark TOGETHER on a long quiet stretch inside a
    # live session: pgrep cannot name a serve-hosted session (#2121), and its
    # dev server ages out of the 5400s cap during a 3 h session or stops for
    # a `--mutate` sweep. On 2026-11-25 slot b was double-spawned exactly this
    # way while a 30+-min mutant sweep ran. Before any spawn also ask: the
    # slot's own pid, a fresh `.mutant-running` stamp (#2049) on the worktree
    # named in its session log, a recent session-log write, or — #7903
    # (2026-12-16) — the slot's TAP stream log: a background worker that
    # outlives its launcher session (slot d exited `session exit=0` at
    # 00:16:13Z, its worker posted a checkpoint at 00:22:50Z, the kick landed
    # at 00:23:07Z past every dark witness and past the #7575 exit-tail
    # override that short-circuited the comment record) keeps generating
    # tokens the KeepAlive tap mirrors. Tap growth AFTER the exit line holds
    # the kick; a cleanly finished session's last gasp predates its exit
    # line, so turnaround pays no tax (#3419's law). The hold is ALSO
    # bounded from the exit line (#8724, 2026-12-18): continuous post-exit
    # writes (the session's own wrap mirroring, keepalives, a long-tail
    # worker) refreshed the old rolling cap and pinned slot a ~5 h with
    # every session long dead — the cap inside slotlive.mjs now measures
    # from the exit line whatever the tap does. A missing lib fail-opens;
    # the skip-kick log names what the witness saw ($SLOT_LIVE_SEES).
    SLV="$LOG_DIR/slotlive.mjs"
    git -C "$REPO" show origin/main:scripts/lib/slotlive.mjs > "$SLV" 2>/dev/null \
        || cp "$REPO/scripts/lib/slotlive.mjs" "$SLV" 2>/dev/null || true
    # ---- 1d''. SESSION LIVENESS (#12105/#13036) -------------------------------
    # The two libs the kick path consults when a lane's `session exit=` tail
    # reads "done" but the session may have outlived its client: sessionlive.mjs
    # is the opencode-store witness (#12105 — mid-turn / pending-job /
    # recent-activity, the identity = the lane's prompt marker + the fire
    # lock's epoch), sessiondone.mjs is the session's own end-stamp verdict
    # (#13036 — a clean exit=0 with no stamp is DETACHED, not dead). Both are
    # materialised from origin/main like every other lib (the warden fetches
    # once per tick, so the copies are fresh even when a checkout lags); a
    # missing lib is no witness — fail-open to the pre-fix behaviour.
    SLKW="$LOG_DIR/sessionlive.mjs"
    git -C "$REPO" show origin/main:scripts/lib/sessionlive.mjs > "$SLKW" 2>/dev/null \
        || cp "$REPO/scripts/lib/sessionlive.mjs" "$SLKW" 2>/dev/null || true
    SDN="$LOG_DIR/sessiondone.mjs"
    git -C "$REPO" show origin/main:scripts/lib/sessiondone.mjs > "$SDN" 2>/dev/null \
        || cp "$REPO/scripts/lib/sessiondone.mjs" "$SDN" 2>/dev/null || true
    # ---- 1d'. FIRE LOCK (#11742) ---------------------------------------------
    # The launcher's own PID record — the layer a pattern match cannot miss.
    # 2026-12-27 QA-mini double-fired: fire A was alive and had checkpointed
    # 2 min ago when the warden kicked fire B at 03:44:48Z; every witness
    # (pgrep pattern, port, slotlive, comment record) read dark and the kick
    # log captured NONE of them. forge-qa.sh / forge.sh write `<pid> <epoch>`
    # at fire time; every spawn site below reads the lock FIRST. Missing lib =
    # no witness, fail-open (E7, the slotlive shape). The verdict's evidence
    # rides in $FIRELOCK_SEES so the skip-kick log says what it saw (#8724).
    FLK="$LOG_DIR/firelock.mjs"
    git -C "$REPO" show origin/main:scripts/lib/firelock.mjs > "$FLK" 2>/dev/null \
        || cp "$REPO/scripts/lib/firelock.mjs" "$FLK" 2>/dev/null || true
    fire_lock_busy() {  # $1 = the lock file, $2 = the lane's prompt marker
        FIRELOCK_SEES=""
        [[ -s "$FLK" ]] || return 1
        FIRELOCK_SEES="$(node "$FLK" --file "$1" --marker "$2" 2>/dev/null | tail -1)"
        [[ "$FIRELOCK_SEES" == BUSY* ]]
    }
    # #8724 defect 2: the holder verdict program is ONE file for both sites
    # that ask "who holds this issue, and are they still live" — the step-4
    # kick-path target-held skip (#2797) and the plan-time holder_live
    # prefetch (the planner must not hand a free lane an issue another live
    # lane is still inside). Materialized from origin/main like every other
    # lib; a missing file fails the kick query CLOSED (#7499) and leaves
    # holder_live ABSENT at plan time (fail-open = today's behavior).
    HJQ="$LOG_DIR/holder.jq"
    git -C "$REPO" show origin/main:scripts/lib/holder.jq > "$HJQ" 2>/dev/null \
        || cp "$REPO/scripts/lib/holder.jq" "$HJQ" 2>/dev/null || true
    slot_live() {  # $1 = pgrep pattern for the session, $2 = its session log,
                   # $3 = the slot's tap stream log (#7903; optional — a missing
                   # file or empty arg is no witness, fail-open).
                   # #8724: the verdict's evidence (`LIVE <why> <ages>`) rides
                   # in $SLOT_LIVE_SEES — the skip-kick logs say what the
                   # witness saw instead of discarding it.
        SLOT_LIVE_SEES=""
        [[ -s "$SLV" ]] || return 1
        SLOT_LIVE_SEES="$(node "$SLV" --pat "$1" --log "$2" --stream "${3:-}" 2>/dev/null | tail -1)"
        [[ "$SLOT_LIVE_SEES" == LIVE* ]]
    }

    # lane_last_wt <logfile> — the LAST worktree path a session log mentions
    # (#12794): tail 64 KB, ERE twin of slotlive.mjs's WT_RE (the three
    # sites — slotlive, this twin, lanecheck's G12 pin — move together).
    # Empty answer = nothing named in the tail.
    lane_last_wt() {
        tail -c 65536 "$1" 2>/dev/null | grep -oE $'/[^[:space:]"\'`)]*retrogames-(forge|qa)-[A-Za-z0-9][A-Za-z0-9_-]*' | tail -1
    }

    # ---- 1e. ORPHAN WITNESS (#6163) -----------------------------------------
    # BUSY is not always ALIVE: a session that ended leaves its dev server
    # listening, and the serve host that spawned it holds it in its ancestor
    # chain forever — the port witness reads BUSY for the whole 5400 s cap
    # while the slot sits idle (2026-12-10: both builders blocked ~30 min past
    # their sessions' deaths, cleared by hand). orphan_driven overrides BUSY
    # only on PROVABLE death (no pid for the session pattern + its log ends
    # with `session exit=`) AND a listener that started no later than the
    # death; a server newer than the corpse might be a live serve-hosted
    # driver (#2121) — HOLD. The orphan is stopped BY PORT (devstop.sh — never
    # a pattern kill, the lane prompts carry "npm run dev") and the kick
    # proceeds either way. Missing lib = HOLD (E7's fail-open, same shape).
    DEVSTOP="$LOG_DIR/devstop.sh"
    git -C "$REPO" show origin/main:scripts/devstop.sh > "$DEVSTOP" 2>/dev/null \
        || cp "$REPO/scripts/devstop.sh" "$DEVSTOP" 2>/dev/null || true
    orphan_driven() {  # $1 = port, $2 = session pgrep pattern, $3 = session log,
                       # $4 = lane id — its #13036 done-marker namespace: the
                       # exit tail is provable death only when the session
                       # proved its end (marker) or died (exit≠0); a detached
                       # client's server is NOT an orphan (lanebusy HOLDs).
        [[ -s "$LBJ" ]] || return 1
        [[ "$(node "$LBJ" --port "$1" --cap 5400 --dead-pat "$2" --dead-log "$3" --done-marker "$LOG_DIR/sessiondone-$4" 2>/dev/null | tail -1)" == ZOMBIE* ]]
    }
    orphan_stop() {  # $1 = port, $2 = log prefix — best effort; the kick proceeds
        if [[ -s "$DEVSTOP" ]]; then
            act zsh "$DEVSTOP" "$1" >> "$LOG" 2>&1 \
                && log "$2 orphan dev :$1 stopped — session exited (#6163)" \
                || log "$2 orphan dev :$1 — devstop failed, kicking anyway (#6163)"
        else
            log "$2 orphan dev :$1 — no devstop, kicking anyway (#6163)"
        fi
    }

    # ---- 1f. BUILDER LANE TABLE (#5094 step 2) -----------------------------
    # Slots are lanes with capabilities, not four hand-written blocks: ONE
    # table (scripts/lib/lanes.mjs, BUILDER_LANES) feeds the pulse, the idle
    # detection, the unified kick path and `forge status`. Materialised from
    # origin/main (sleepwatch law) — the warden judges with merged code. The
    # output is eval-ready (quoted literals + ints only, the bin guarantees);
    # FAIL-OPEN to the pre-step-2 literals when the lib is missing — those are
    # pinned equal to the table by lanecheck, so a broken lib can never idle
    # the factory or misname a slot.
    mkdir -p "$LOG_DIR/lib"
    git -C "$REPO" show origin/main:scripts/lanes.mjs > "$LOG_DIR/lanes-bin.mjs" 2>/dev/null \
        || cp "$REPO/scripts/lanes.mjs" "$LOG_DIR/lanes-bin.mjs" 2>/dev/null || true
    git -C "$REPO" show origin/main:scripts/lib/lanes.mjs > "$LOG_DIR/lib/lanes.mjs" 2>/dev/null \
        || cp "$REPO/scripts/lib/lanes.mjs" "$LOG_DIR/lib/lanes.mjs" 2>/dev/null || true
    # #7248: lanes.mjs imports lib/settled.mjs — without it --lane-table dies on
    # the import and the warden silently rides the literals below (safe, but the
    # table path is dead). Missing on old mains = harmless (no import there).
    git -C "$REPO" show origin/main:scripts/lib/settled.mjs > "$LOG_DIR/lib/settled.mjs" 2>/dev/null \
        || cp "$REPO/scripts/lib/settled.mjs" "$LOG_DIR/lib/settled.mjs" 2>/dev/null || true
    # #5094: the bin also imports lib/laneNames.mjs (the visible-name mapping) —
    # same closure rule, same fail-open shape.
    git -C "$REPO" show origin/main:scripts/lib/laneNames.mjs > "$LOG_DIR/lib/laneNames.mjs" 2>/dev/null \
        || cp "$REPO/scripts/lib/laneNames.mjs" "$LOG_DIR/lib/laneNames.mjs" 2>/dev/null || true
    # #7557: lanes.mjs imports lib/squads.mjs — same closure rule, same
    # fail-open shape. Missing on old mains = harmless (no import there).
    git -C "$REPO" show origin/main:scripts/lib/squads.mjs > "$LOG_DIR/lib/squads.mjs" 2>/dev/null \
        || cp "$REPO/scripts/lib/squads.mjs" "$LOG_DIR/lib/squads.mjs" 2>/dev/null || true
    # #8462: criticseat.mjs imports lib/zerocall.mjs (the artifact proof) —
    # same closure rule, same fail-open shape.
    git -C "$REPO" show origin/main:scripts/lib/zerocall.mjs > "$LOG_DIR/lib/zerocall.mjs" 2>/dev/null \
        || cp "$REPO/scripts/lib/zerocall.mjs" "$LOG_DIR/lib/zerocall.mjs" 2>/dev/null || true
    LANE_TABLE=""
    if [[ -s "$LOG_DIR/lanes-bin.mjs" && -s "$LOG_DIR/lib/lanes.mjs" ]]; then
        # </dev/null: a pre-step-2 bin ignores --lane-table and reads stdin —
        # a closed stdin makes it exit 1 fast (fail-open below) instead of
        # hanging on a TTY when the warden is run by hand.
        LANE_TABLE=$(node "$LOG_DIR/lanes-bin.mjs" --lane-table </dev/null 2>>"$LOG")
    fi
    if [[ -n "$LANE_TABLE" ]]; then
        eval "$LANE_TABLE"
        log "lane table: ids=$LANE_IDS (from origin/main)"
    else
        log "lane table missing (origin/main + tree both failed) — pre-step-2 literals"
        LANE_IDS='a b c d e'
        # #5094 visible names — forge status reads them; mirrored here so the
        # literals stay byte-identical to the render (lanecheck J8).
        LANE_A_NAME='M3 Studio 1'; LANE_B_NAME='M3 Studio 2'; LANE_C_NAME='M5 Studio 1'; LANE_D_NAME='M5 Studio 2'; LANE_E_NAME='M5 Studio 3'
        LANE_STUDIO_NAME='M3 Studio 3'; LANE_MINI_NAME='M5 mini 1'; LANE_GPU3090_NAME='PC 3090 1'
        LANE_A_JOB='com.jalfern.forge';   LANE_A_DEV=5173; LANE_A_LOG='last.log';         LANE_A_STREAM='stream-builder.log'; LANE_A_MODEL='local'; LANE_A_LOADED='always'; LANE_A_WITNESS='kick'; LANE_A_QASPILL=1; LANE_A_PAT='opencode run.*THE FORGE( on slot a)?\.'
        LANE_B_JOB='com.jalfern.forge-b'; LANE_B_DEV=5178; LANE_B_LOG='last-forge-b.log'; LANE_B_STREAM='stream-builderb.log'; LANE_B_MODEL='local'; LANE_B_LOADED='job';    LANE_B_WITNESS='kick'; LANE_B_PAT='opencode run.*THE FORGE on slot b\.'
        LANE_C_JOB='com.jalfern.forge-c'; LANE_C_DEV=5181; LANE_C_LOG='last-forge-c.log'; LANE_C_STREAM='stream-builderc.log'; LANE_C_MODEL='m5';    LANE_C_LOADED='job';    LANE_C_WITNESS='idle'; LANE_C_PAT='opencode run.*THE FORGE on slot c\.'
        LANE_D_JOB='com.jalfern.forge-d'; LANE_D_DEV=5182; LANE_D_LOG='last-forge-d.log'; LANE_D_STREAM='stream-builderd.log'; LANE_D_MODEL='m5';    LANE_D_LOADED='job';    LANE_D_WITNESS='idle'; LANE_D_PAT='opencode run.*THE FORGE on slot d\.'
        LANE_E_JOB='com.jalfern.forge-e'; LANE_E_DEV=5183; LANE_E_LOG='last-forge-e.log'; LANE_E_STREAM='stream-buildere.log'; LANE_E_MODEL='m5';    LANE_E_LOADED='job';    LANE_E_WITNESS='idle'; LANE_E_PAT='opencode run.*THE FORGE on slot e\.'
        LOCAL_MODEL_URL='http://127.0.0.1:8000/v1'
        M5_MODEL_URL='http://100.65.45.116:8000/v1'
    fi
    # lane_get <lane-id> <field> — one read of the table, no nested-expansion
    # traps. Fields a lane may not carry (QASPILL on b–d) answer empty, never
    # a set -u death.
    lane_get() {  # $1 = lane id, $2 = field (JOB|DEV|LOG|MODEL|LOADED|WITNESS|PAT|QASPILL)
        local v="LANE_${1:u}_$2"
        print -r -- "${(P)v:-}"
    }

    # Every open issue (REST lists PRs as issues too; drop them).
    ISSUES=$(gh api "repos/$GH/issues?state=open&per_page=100" \
             --jq '[.[] | select(.pull_request | not)]') || { log "gh failed"; return 1; }
    count_label() { print -r -- "$ISSUES" | jq "[.[] | select(any(.labels[]; .name == \"$1\"))] | length"; }

    QUEUE=$(count_label game-queue)
    BUILDING=$(count_label building)
    QA_OPEN=$(count_label feedback)
    # #605: a `halt` on ANY open issue freezes the factory; `waiting-jon`
    # counts the questions parked on him (both labels are collaborator-only,
    # so presence means Jon put them there).
    HALT_ISSUES=$(print -r -- "$ISSUES" | jq -r '[.[] | select(any(.labels[]; .name == "halt")) | "#\(.number)"] | join(",")')
    HALTED=no; [[ -n "$HALT_ISSUES" ]] && HALTED=yes
    QWAIT=$(count_label waiting-jon)
    # #3093: open hand-lane work (docs/MANUAL-LANE.md) rides the pulse so the
    # board and the shift report can see it; the planner already keeps these
    # out of every automatic ladder.
    MANUAL=$(count_label lane:manual)
    SHIPPED=$(gh api "repos/$GH/issues?state=all&labels=shipped&per_page=100" --jq length)
    GATE=$(gh api "repos/$GH/pulls?state=open&per_page=1" --jq '.[0].number // empty')
    GATE=${GATE:+#$GATE}; GATE=${GATE:-none}
    SHIPPED=${SHIPPED:-0}

    if pgrep -f "opencode run.*THE FORGE" >/dev/null; then ALIVE=yes; else ALIVE=no; fi
    if curl -s -m 3 http://127.0.0.1:18000/v1/models >/dev/null; then MINI=up; else MINI=down; fi

    # #891: find the pulse by title SEARCH (open AND closed), never by paging
    # the flat open list — that missed it past 100 issues or once it was
    # closed, and the warden made a 2nd copy (8 dups). pulse.mjs keeps exactly
    # ONE open pulse: reopens the newest if only closed ones exist, closes
    # stray open dups, and creates only when none exist at all. Its decision
    # (planPulse, scripts/lib/pulse.mjs) is pinned by pulsecheck. A failed
    # lookup aborts (a non-numeric answer) rather than risk another duplicate.
    PMDS=""; [[ "$DRY" == 1 ]] && PMDS="--dry"
    PULSE=$(node "$REPO/scripts/pulse.mjs" $PMDS 2>>"$LOG" | tail -1)
    if [[ "$DRY" == 1 && "$PULSE" == "0" ]]; then
        log "DRY: no FORGE PULSE issue, would create one"
        return 0
    fi
    [[ "$PULSE" =~ ^[0-9]+$ ]] || { log "pulse lookup failed (got: ${PULSE:-empty}) — aborting, no duplicate"; return 1; }

    # ---- 1g. LANE-LIVENESS WITNESS (#1782) ----------------------------------
    # Every witness above is process-local: pgrep names the `opencode run`
    # launch form, lanebusy descends from a live opencode process, slotlive
    # reads warden-launch artifacts (pid, session log, mutant stamp). A
    # session started by ANOTHER harness leaves none of them — 2026-12-11
    # every witness sat dark while the real slot-a session worked #6338
    # posting fresh `FORGE (a):` checkpoints, and the warden kicked a second
    # driver onto the very issue its own lane held (#1782, the consolidated
    # double-launch class; the #2797 holder skip inside kick_lane only fires
    # when ANOTHER lane holds the target, and no path ever asked whether the
    # kicked lane itself is alive ANYWHERE in the record). The GitHub comment
    # record survives every launcher: the factory's own liveness rule —
    # forge-claim.sh holder(): ANY comment in the (QA|FORGE) <lane>: namespace
    # except the three named releases, 90-minute window — read at LANE level
    # over the window-filtered comment page (lanelive.mjs, materialised from
    # origin/main like the other libs). One fetch per tick (lazy, cached).
    # Failures fail CLOSED (#3836: a failed query must not read as "no claim"
    # — a skipped kick retries next tick, a phantom kick burns a lane); a
    # MISSING lib fails OPEN like lanebusy/slotlive (a broken probe never
    # blocks the factory). Provable death outranks the record: a session log
    # whose tail carries the launcher's `session exit=N` line (#3419's own
    # discriminator, written by forge.sh and forge-qa.sh) means the lane's
    # last session is DONE at ANY age — a finished lane is kickable
    # immediately, never taxed. The 45-min age cap that once stood here
    # (#1782's "an old exit line is history") locked slot d out for 2h20m on
    # 2026-12-14 (#7575): its session exited, a leftover background waiter
    # kept posting `FORGE (d):` comments, and every fresh comment out-aged
    # the cap, so the record — not the exit — decided the lane was alive.
    # An exit tail on the RESOLVED target already proves "no newer launcher
    # session": forge.sh/forge-qa.sh ln -sf the log symlink at every session
    # start, so a new session moves the link away from the old log. Comments
    # alone cannot tell a leftover job's posts from a live session's, so the
    # exit tail wins (#7575's done-when).
    LANEL="$LOG_DIR/lanelive.mjs"
    git -C "$REPO" show origin/main:scripts/lib/lanelive.mjs > "$LANEL" 2>/dev/null \
        || cp "$REPO/scripts/lib/lanelive.mjs" "$LANEL" 2>/dev/null || true
    GH_COMMENTS=""; GH_COMMENTS_TRIED=0
    gh_comments() {   # once per tick; empty on failure (fail-closed downstream)
        (( GH_COMMENTS_TRIED )) && return 0
        GH_COMMENTS_TRIED=1
        local since try
        since=$(date -u -v-90M +%Y-%m-%dT%H:%M:%SZ 2>/dev/null) || since=""
        # #7499: ONE same-pulse retry. The windowed fetch died silently for
        # hours on 2026-12-14 (sfm5studio's system resolver was down — gh
        # answered "Could not resolve host" into 2>/dev/null) and every
        # gh_lane_live fail-closed on the empty page, mislabelled as a live
        # lane. A transient flap recovers here instead of taxing the window;
        # a structural death is now named by gh_lane_live's rc 2, not guessed.
        # Empty is FAILURE: gh prints `[]` for a legitimately comment-less
        # window — a conclusive page, never retried.
        for try in 1 2; do
            GH_COMMENTS=$(gh api "repos/$GH/issues/comments?per_page=100&sort=created&direction=desc&since=$since" 2>/dev/null) && [[ -n "$GH_COMMENTS" ]] && return 0
            (( try == 1 )) && sleep 5
        done
        GH_COMMENTS=""
    }
    slot_exited() {   # $1 = the lane's session log — does it end with the
                      # launcher's `session exit=N` tail? The tail is the
                      # CLIENT's death, not the session's (#13036): what it
                      # PROVES is decided by the session witnesses below (the
                      # store, then the session's own end-stamp). The tail
                      # decides at ANY age: forge.sh/forge-qa.sh
                      # ln -sf this SYMLINK at every session start, so a newer
                      # session would have moved the link — an exit tail on
                      # the resolved target therefore proves no newer launcher
                      # session ran (#7575; the 45-min age cap that once stood
                      # here let leftover-job comments lock an exited lane).
                      # Resolve with :A first: BSD stat/tail see the link's own
                      # mtime (#7273); slotlive's statSync follows for free.
        local f="${1:-}" r
        [[ -n "$f" && -s "$f" ]] || return 1
        r="${f:A}"
        tail -c 200 "$r" | grep -qE 'session exit=[0-9]'
    }
    # ---- #12105/#13036: the SESSION witnesses behind an exit tail ------------
    session_store_live() {  # $1 = lane id — is the lane's LAST session alive
                            # past its client, per the opencode store? The fire
                            # lock names the fire (<pid> <epoch>); the store
                            # row is identified by the lane's prompt marker +
                            # that epoch — the same identity the launchers gate
                            # on at fire time (#12105). Evidence rides in
                            # $SESSION_STORE_SEES so the skip-kick log says
                            # what the witness saw (#8724's law).
        SESSION_STORE_SEES=""
        [[ -s "$SLKW" ]] || return 1   # no lib = no witness, fail-open
        local fp="" mark=""
        if [[ -f "$LOG_DIR/fire-$1.pid" ]]; then
            fp=$(awk '{print $2}' "$LOG_DIR/fire-$1.pid" 2>/dev/null)
            mark="THE FORGE on slot $1."
        elif [[ -f "$LOG_DIR/fire-qa-$1.pid" ]]; then
            fp=$(awk '{print $2}' "$LOG_DIR/fire-qa-$1.pid" 2>/dev/null)
            mark="QA MASTER on node $1."
        fi
        [[ -n "$fp" ]] || return 1     # no lock = no fire identity = no query
        SESSION_STORE_SEES="$(node "$SLKW" --marker "$mark" --epoch "$fp" 2>/dev/null | tail -1)"
        [[ "$SESSION_STORE_SEES" == LIVE* ]]
    }
    session_done() {  # $1 = lane id, $2 = its session log — did the SESSION
                      # prove its own end? The done-marker (#13036): the wrap
                      # tools / cap paths stamp it, the launchers delete it at
                      # fire time, so a marker that exists belongs to the fire
                      # the lock names. exit≠0 is done without a marker (a
                      # forced kill is recovery, #3419). Evidence in
                      # $SESSIONDONE_SEES. Missing lib = fail-open to done (the
                      # pre-#13036 override: the exit tail alone decides).
        SESSIONDONE_SEES=""
        [[ -s "$SDN" ]] || return 0
        SESSIONDONE_SEES="$(node "$SDN" done --log "${2:-}" --marker "$LOG_DIR/sessiondone-$1" 2>/dev/null | tail -1)"
        [[ "$SESSIONDONE_SEES" == DONE* ]]
    }
    gh_lane_live() {  # $1 = lane id (a|b|c|d|studio|mini|mini2|gpu3090|builder),
                      # $2 = its session log. Exit 0 = ALIVE: do not kick.
                      # Exit 2 = the record itself was UNREADABLE (the windowed
                      # fetch died) — still closed (truthy at every call site),
                      # but distinguishable, so the log never claims a comment
                      # that may not exist (#7499: on 2026-12-14 a dead
                      # resolver made every lane read as "posted a fresh
                      # namespace comment" for hours).
                      # Exit 1 = quiet or provably finished.
                      #
                      # #13036: the exit tail is the CLIENT's death, not the
                      # session's — `opencode run` exits 0 when the turn ends
                      # with a background command pending and the daemon
                      # session lives on (three slot-c fires in one day, at
                      # least two LIVE SIMULTANEOUSLY, 2026-12-31). Behind the
                      # tail the kick path now asks the SESSION: the store
                      # witness (#12105) first, then the session's own
                      # end-stamp (#13036); only a store-quiet, unstamped
                      # exit=0 falls through to the comment record — fire #2/#3
                      # both had fresh checkpoints to read. A store-quiet,
                      # STAMPED (or nonzero) exit stays a provable finish:
                      # kickable immediately, never taxed (#3419's law — the
                      # record is not even fetched). The witness that answered
                      # rides in $GH_WHO so every call site's skip log names it.
        GH_WHO=""
        [[ -s "$LANEL" ]] || return 1
        if slot_exited "${2:-}"; then
            if session_store_live "$1"; then
                GH_WHO="session alive past its client — store witness: $SESSION_STORE_SEES (#12105/#13036)"
                return 0
            fi
            session_done "$1" "${2:-}" && return 1
        fi
        gh_comments
        [[ -n "$GH_COMMENTS" ]] || return 2
        local v
        v=$(print -r -- "$GH_COMMENTS" | node "$LANEL" --lane "$1" 2>/dev/null | tail -1)
        case "$v" in
            LIVE*|INCONCLUSIVE*|FAIL*)
                GH_WHO="lane posted a fresh namespace comment beyond pgrep/port (#1782)"
                return 0 ;;
        esac
        return 1
    }

    # ---- #1622: screenshot capability on the pulse -----------------------
    # The lanes' session-start smoke (chromesmoke) leaves its verdict in
    # /tmp/forge/chrome-smoke.json; ride it as `shots=ok(mode)`/`shots=broken(…)`
    # so "Chrome is dead on this box" is visible on the board instead of every
    # PR quietly skipping before/after shots. Materialised from origin/main
    # (the sleepwatch pattern) so the pulse speaks with merged code.
    CSM="$LOG_DIR/chromesmoke.mjs"
    git -C "$REPO" show origin/main:scripts/chromesmoke.mjs > "$CSM" 2>/dev/null \
        || cp "$REPO/scripts/chromesmoke.mjs" "$CSM" 2>/dev/null || true
    mkdir -p "$LOG_DIR/lib"
    git -C "$REPO" show origin/main:scripts/lib/chromeboot.mjs > "$LOG_DIR/lib/chromeboot.mjs" 2>/dev/null \
        || cp "$REPO/scripts/lib/chromeboot.mjs" "$LOG_DIR/lib/chromeboot.mjs" 2>/dev/null || true
    SHOTS=""
    if [[ -s "$CSM" && -s "$LOG_DIR/lib/chromeboot.mjs" ]]; then
        SHOTS=$(node "$CSM" --pulse 2>/dev/null | tail -1)
        [[ "$SHOTS" == shots=* ]] || SHOTS=""
    fi

    pulse_line() {   # $1 = alive word, $2 = actions
        # #1258: `builders=N/2` — how many builder slots are running right now
        # (#5094 step 2: counted through the lane table, format unchanged —
        # the board parses `builders=` and `m5=`).
        # #1354: `asleep=HH:MM-HH:MM asleepm=N [naps=N]` rides for 24 h after
        # a Studio-sleep window, so a dead board and a sleeping Mac tell
        # different stories. No window (or none recent) = field omitted.
        # #1392: the same slot carries the LIVE `asleep=true since=HH:MM` while
        # the box never fully woke, and `churn=N` names a dark-wake-churning
        # night where the ticks landed but nothing could ship.
        local nb=0 suf="" lid v nm=0
        for lid in a b; do
            pgrep -f "$(lane_get "$lid" PAT)" >/dev/null && nb=$((nb + 1))
        done
        [[ -n "$ASLEEP" ]] && suf=" $ASLEEP"
        # #6156: the M5 builder slots count separately, only while loaded —
        # #7255 widened the set to c, d and e (the third M5 slot, on trial):
        # m5=K/3 now.
        if launchctl print "gui/$(id -u)/$(lane_get c JOB)" >/dev/null 2>&1; then
            for lid in c d e; do
                pgrep -f "$(lane_get "$lid" PAT)" >/dev/null && nm=$((nm + 1))
            done
            suf="$suf m5=$nm/3"
        fi
        [[ -n "$SHOTS" ]] && suf="$suf $SHOTS"
        # #7524: dns=ok / dns=DEAD — the warden's own getaddrinfo verdict on
        # api.github.com, captured in step 0b before the first gh call. A dead
        # resolver is the one failure the board must see even while gh itself
        # is down: the field rides every pulse line, and dns:dead joins the
        # follow-up actions below.
        [[ -n "$DNSFIELD" ]] && suf="$suf $DNSFIELD"
        echo "$(date +%H:%M) alive=$1 queue=$QUEUE building=$BUILDING shipped=$SHIPPED main=$MAIN qa=$QA_OPEN mini=$MINI gate=$GATE halted=$HALTED questions=$QWAIT manual=$MANUAL builders=$nb/2$suf actions=$2"
    }
    comment() {      # $1 = issue number, $2 = text
        act gh api "repos/$GH/issues/$1/comments" -f body="$2" --silent || log "comment on #$1 failed"
    }
    add_label() {    # $1 = issue number, $2 = label
        act gh api "repos/$GH/issues/$1/labels" -f "labels[]=$2" --silent || log "label $2 on #$1 failed"
    }

    # ---- 2. PULSE (first, always) ---------------------------------------
    comment "$PULSE" "$(pulse_line "$ALIVE" none)"
    log "pulse: $(pulse_line "$ALIVE" none)"

    ACTIONS=()
    # #7524: a dead-resolver verdict is an action — the follow-up pulse
    # repeats it even when no other step did anything.
    if (( DNSDEAD )); then ACTIONS+=("dns:dead"); fi
    # #1354: a freshly-recorded outage is an action — the follow-up pulse
    # repeats it, and one `slept:1` in the log names the hours that went dark.
    [[ "${SREC:-}" == recorded=[1-9]* ]] && ACTIONS+=("slept:1")
    # #1392: churn and live onset are actions too — ticks landing on a box
    # that never really woke is an outage-in-progress the gap cannot see.
    [[ "${SREC:-}" == *churn=[1-9]* ]] && ACTIONS+=("churn:1")
    [[ "${SREC:-}" == *asleep=1* ]] && ACTIONS+=("onset:1")

    # ---- 2b. HYGIENE (#891): a `shipped` issue is done — close it ----------
    # LANES.md adds `shipped` at merge but leaves the issue open (#616 sat
    # there for days). This is the backstop: whatever ships, the next tick
    # closes it. Targeted query, so it is immune to open-list paging.
    SHIPPED_OPEN=$(gh api "repos/$GH/issues?state=open&labels=shipped&per_page=100" \
        --jq '[.[] | select(.pull_request | not) | .number]' 2>/dev/null)
    SHIPPED_OPEN=${SHIPPED_OPEN:-[]}
    SHIPPED_N=0
    for n in $(print -r -- "$SHIPPED_OPEN" | jq -r '.[]'); do
        [[ -z "$n" || "$n" == "null" ]] && continue
        comment "$n" "WARDEN: this one shipped — closing it (the merged PR is the record)."
        act gh api -X PATCH "repos/$GH/issues/$n" -f state=closed -f state_reason=completed --silent
        SHIPPED_N=$((SHIPPED_N + 1))
    done
    (( SHIPPED_N > 0 )) && ACTIONS+=("closed-shipped:$SHIPPED_N")

    # ---- 3. TRIAGE ------------------------------------------------------
    # New = open, no labels at all, and not the pulse issue itself.
    NEW=$(print -r -- "$ISSUES" | jq -c '.[] | select((.labels | length) == 0 and .title != "FORGE PULSE")
                                   | {n: .number, who: .user.login, title: .title, body: (.body // "")}')
    TRIAGED=0
    while IFS= read -r row; do
        [[ -z "$row" ]] && continue
        n=$(print -r -- "$row" | jq -r .n)
        who=$(print -r -- "$row" | jq -r .who)
        title=$(print -r -- "$row" | jq -r .title | tr '[:lower:]' '[:upper:]')
        body=$(print -r -- "$row" | jq -r .body)

        # TRUST GATE. The repo is public and the lanes run shell on this
        # Mac, so an outsider's issue waits for Jon. He approves by adding
        # game-queue or feedback himself (only collaborators can add labels).
        if [[ "$who" != "$OWNER" ]]; then
            add_label "$n" needs-approval
            comment "$n" "WARDEN: thanks! Jon reviews outside requests before the factory builds them."
            log "#$n by $who -> needs-approval"
            TRIAGED=$((TRIAGED + 1)); continue
        fi

        if [[ "$body" == *"<game/screen>"* ]]; then
            comment "$n" "WARDEN: the report still has the template placeholders; closing. Re-file with details."
            act gh api -X PATCH "repos/$GH/issues/$n" -f state=closed --silent
            log "#$n empty template -> closed"
        elif [[ "$title" == GAME* ]]; then
            add_label "$n" game-queue
            comment "$n" "WARDEN: queued — the forge builds oldest-first; add the 'next' label to jump the queue. Live board: https://jalfern.com/retrogames/forge"
            log "#$n -> game-queue"
        elif [[ "$title" == QA* || "$title" == BUG* || "$body" == '**where:**'* ]]; then
            add_label "$n" feedback
            comment "$n" "WARDEN: queued for QA"
            log "#$n -> feedback"
        else
            continue   # Jon's other issues (notes, ideas) are left alone
        fi
        TRIAGED=$((TRIAGED + 1))
    done <<< "$NEW"
    (( TRIAGED > 0 )) && ACTIONS+=("triaged:$TRIAGED")

    # ---- 3b. QUESTIONS + HALT (#605) ------------------------------------
    # jonq sweep (scripts/jonq.mjs): a question Jon answered gets un-parked;
    # one past its 48 h deadline has its default taken and recorded. A
    # `halt` label anywhere freezes the factory — automatic decisions, kicks
    # included, wait for Jon to lift it.
    if [[ "$HALTED" == yes ]]; then
        log "halt open on $HALT_ISSUES — factory frozen: no sweep, no kicks"
        ACTIONS+=("halted")
    elif [[ "$DRY" == 1 ]]; then
        log "DRY would sweep jonq questions"
    else
        SWEEP=$(node "$REPO/scripts/jonq.mjs" sweep 2>>"$LOG" | tail -1)
        log "jonq sweep: $SWEEP"
        N=${SWEEP#sweep: }; N=${N%%[!0-9]*}
        [[ -n "$N" ]] && (( N > 0 )) && ACTIONS+=("questions:$N")
    fi

    # ---- 4. BUILDER LANES (#1258 two builders; #5094 step 2: lanes with capabilities) ---
    # Slot identity = "THE FORGE on slot a|b|c|d." in the session prompt (the
    # QA node trick); the patterns, jobs, ports and logs all come from the
    # lane table (step 1f), so a new slot is a table row, not a new block.
    # Claim order comes from scripts/lanes.mjs (pure core, pinned by
    # lanecheck): games first, then player feedback bugs (#6178 — the QA
    # lane's own passes stay with QA) — the whole queue, every lane. Work
    # that waits for a lane that is NOT idle (a half-built game `building`)
    # outranks; a game `stalled` waits for Jon. jalfern's `steer` (#605)
    # ranks after a corpse but before `next`. A question
    # (waiting-jon/question) is never a work item.
    SLOTB_JOB="$LANE_B_JOB"
    # Self-bootstrap every lane job that needs loading, from main: merging
    # this code IS the install step (no manual launchctl dance). The #1258
    # trial's verdict read is gone (#5440) — nothing writes it any more.
    # Slot a's job is the factory's own launchd entry — never re-installed.
    # The plists are read from origin/main, NOT from $REPO/scripts/: this
    # whole script runs via `git show origin/main:... | zsh -s`, and the main
    # checkout's working tree lags behind origin/main until someone checks it
    # out — an on-disk `-f` check would silently never fire, and the lane
    # would never install (caught at write time by the dry tick).
    for lid in ${=LANE_IDS}; do
        [[ "$lid" == a ]] && continue
        [[ "$HALTED" != yes && "$DRY" != 1 ]] || continue
        ljob=$(lane_get "$lid" JOB)
        launchctl print "gui/$(id -u)/$ljob" >/dev/null 2>&1 && continue
        if git -C "$REPO" show "origin/main:scripts/$ljob.plist" \
               > "$HOME/Library/LaunchAgents/$ljob.plist" 2>/dev/null; then
            if launchctl bootstrap "gui/$(id -u)" "$HOME/Library/LaunchAgents/$ljob.plist" >> "$LOG" 2>&1; then
                log "installed $ljob (lane $lid)"
                ACTIONS+=("lane-installed:$lid")
            else
                # #8457: a stale `launchctl disable` on the label makes every
                # bootstrap fail with I/O error 5, and from inside this loop
                # that is indistinguishable from a missing plist — the lane
                # stays dead forever (forge-b/e on the 2026-12-17 box, ~19 h).
                # Nothing in the factory writes `disable`, so clear it once and
                # retry; either way the log line says WHY it failed.
                if launchctl print-disabled "gui/$(id -u)" 2>/dev/null | grep -q "\"$ljob\" => disabled"; then
                    log "$ljob bootstrap failed: disabled in gui domain — enabling, retrying once"
                    launchctl enable "gui/$(id -u)/$ljob" >> "$LOG" 2>&1
                    if launchctl bootstrap "gui/$(id -u)" "$HOME/Library/LaunchAgents/$ljob.plist" >> "$LOG" 2>&1; then
                        log "installed $ljob (lane $lid) after clearing stale disable"
                        ACTIONS+=("lane-installed:$lid")
                    else
                        log "$ljob bootstrap failed even after enable — see $LOG"
                        rm -f "$HOME/Library/LaunchAgents/$ljob.plist"
                    fi
                else
                    log "$ljob bootstrap failed (not a gui-domain disable; see $LOG)"
                    rm -f "$HOME/Library/LaunchAgents/$ljob.plist"
                fi
            fi
        else
            log "no $ljob.plist on origin/main (pre-step-2 main?)"
        fi
    done

    # A QA item running in the builder's slot (node builder) holds slot a; it
    # finishes first, the game builds on the next tick after it ends.
    if pgrep -f "opencode run.*QA MASTER on node builder\\." >/dev/null; then BSLOT_QA=1; else BSLOT_QA=0; fi

    # #8348: test windows — a machine that left the lanes for a fixed window
    # to try a model, setting or version. TWO reads, both fail-open:
    #   1. the tick runs the window trap's suspenders (an expired or
    #      SIGKILLed runner is restored HERE — the runner's own trap cannot
    #      fire on a SIGKILL). Materialised from origin/main (the merge =
    #      install pattern); a missing lib or no state file = no windows, no
    #      movement, the tick never blocks a kick.
    #   2. TW_OUT names the lanes the live windows have taken OUT (the drain
    #      carrier): the warden does not restart them and does not count them
    #      idle or broken — freeness, kick_lane, the QA loop and the launchers
    #      all read this one list. System jq, empty on any failure (#7524
    #      shape: a broken reader never hides a window behind a wrong claim).
    TWJS="$LOG_DIR/testwindow.mjs"
    git -C "$REPO" show origin/main:scripts/testwindow.mjs > "$TWJS" 2>/dev/null \
        || cp "$REPO/scripts/testwindow.mjs" "$TWJS" 2>/dev/null || true
    mkdir -p "$LOG_DIR/lib"
    git -C "$REPO" show origin/main:scripts/lib/testwindow.mjs > "$LOG_DIR/lib/testwindow.mjs" 2>/dev/null \
        || cp "$REPO/scripts/lib/testwindow.mjs" "$LOG_DIR/lib/testwindow.mjs" 2>/dev/null || true
    git -C "$REPO" show origin/main:scripts/testwindows.json > "$LOG_DIR/testwindows.json" 2>/dev/null \
        || cp "$REPO/scripts/testwindows.json" "$LOG_DIR/testwindows.json" 2>/dev/null || true
    if [[ -s "$TWJS" && -s "$LOG_DIR/lib/testwindow.mjs" && -s "$LOG_DIR/testwindows.json" && -s "$LOG_DIR/testwindows-state.json" ]]; then
        log "testwindow: $(node "$TWJS" tick --registry "$LOG_DIR/testwindows.json" --state "$LOG_DIR/testwindows-state.json" --record "$LOG_DIR/testwindow-records.jsonl" --log-dir "$LOG_DIR" 2>&1 | tail -1)"
    fi
    TW_OUT=""
    if [[ -s "$LOG_DIR/testwindows-state.json" ]] && command -v jq >/dev/null 2>&1; then
        TW_OUT=$(jq -r '[(.windows[]? | select(.phase == "draining" or .phase == "active") | (.outLanes // [])[])] | unique | join(" ")' "$LOG_DIR/testwindows-state.json" 2>/dev/null) || TW_OUT=""
    fi

    # #6156: the M5 lanes answer their own endpoint; probe it once per tick
    # (forge.sh holds the same literal; lanecheck pins the two together).
    M5_CODE=$(curl -s -o /dev/null -m 4 -w '%{http_code}' "${M5_MODEL_URL}/models" 2>/dev/null)

    # Freeness per lane, through the table's capabilities (#5094 step 2):
    #   loaded 'job'   — not free until the job is loaded (the bootstrap
    #                    above just ran, so a fresh install counts this tick);
    #   model  'm5'    — not free while the lane's endpoint is unreachable;
    #   witness 'idle' — the liveness witnesses (pgrep, #2121 port, #3419
    #                    slot-live) fold into freeness NOW (the old M5
    #                    bespoke shape); 'kick' consults them at kick time
    #                    (kick_lane) — the a/b shape, unchanged;
    #   qaSpill        — slot a also hosts the QA spill session; a QA item
    #                    running there holds the slot like a live session.
    A_IDLE=1; B_IDLE=0; C_IDLE=0; D_IDLE=0; E_IDLE=0; C_TARGET=""; D_TARGET=""; E_TARGET=""; B_LOADED=0; C_LOADED=0; D_LOADED=0; E_LOADED=0
    for lid in ${=LANE_IDS}; do
        idle=1
        ljob=$(lane_get "$lid" JOB)
        if [[ "$(lane_get "$lid" LOADED)" == job ]]; then
            if launchctl print "gui/$(id -u)/$ljob" >/dev/null 2>&1; then
                case "$lid" in
                    b) B_LOADED=1 ;; c) C_LOADED=1 ;; d) D_LOADED=1 ;; e) E_LOADED=1 ;;
                esac
            else
                idle=0
            fi
        fi
        if [[ "$(lane_get "$lid" MODEL)" == m5 && ( -z "$M5_CODE" || "$M5_CODE" == 000 ) ]]; then
            idle=0
            ACTIONS+=("m5-down:$lid")
        fi
        if [[ "$(lane_get "$lid" WITNESS)" == idle ]]; then
            lane_driven "$(lane_get "$lid" DEV)" && idle=0
            slot_live "$(lane_get "$lid" PAT)" "$LOG_DIR/$(lane_get "$lid" LOG)" "$LOG_DIR/$(lane_get "$lid" STREAM)" && idle=0
        fi
        # pgrep is universal: every lane's freeness consults its session
        # pattern here ('kick'-witness lanes stop at this; 'idle'-witness
        # lanes added the two witnesses above).
        pgrep -f "$(lane_get "$lid" PAT)" >/dev/null 2>&1 && idle=0
        [[ "$(lane_get "$lid" QASPILL)" == 1 && "$BSLOT_QA" == 1 ]] && idle=0
        # #8348: a lane on a machine with a live test window is OUT — not
        # free (no target, no never-dry kick) and never counted idle or
        # broken; the drain holds until the window's restore lifts it.
        [[ " ${=TW_OUT} " == *" $lid "* ]] && idle=0
        case "$lid" in
            a) A_IDLE=$idle ;; b) B_IDLE=$idle ;; c) C_IDLE=$idle ;; d) D_IDLE=$idle ;; e) E_IDLE=$idle ;;
        esac
    done

    A_TARGET=""; B_TARGET=""; QA_STUDIO_QUEUE=0; QA_MINI_QUEUE=0; QA_MINI_FLAGSHIP=0; TARGET=""
    QA_MINI2_QUEUE=0; QA_MINI2_FLAGSHIP=0
    # #1290: is the studio QA lane able to take a queue item this tick? Idle
    # (no session), model answers on :8000, job installed. The planner gives
    # mini the queue only after builders AND studio have taken theirs — unless
    # studio can't run, in which case its share goes to mini.
    STUDIO_UP=0
    if ! pgrep -f "opencode run.*QA MASTER on node studio\\." >/dev/null 2>&1 \
       && curl -s -m 3 "http://127.0.0.1:8000/v1/models" >/dev/null 2>&1 \
       && launchctl print "gui/$(id -u)/com.jalfern.forge-qa-studio" >/dev/null 2>&1; then
        STUDIO_UP=1
    fi
    # #8348: a node on a machine with a live test window is OUT — it reserves
    # nothing and takes nothing this tick.
    [[ " ${=TW_OUT} " == *" studio "* ]] && STUDIO_UP=0
    # #2280: same question for the mini lane, so mini2 reserves mini's share.
    MINI_UP=0
    if ! pgrep -f "opencode run.*QA MASTER on node mini\\." >/dev/null 2>&1 \
       && curl -s -m 3 "http://127.0.0.1:18000/v1/models" >/dev/null 2>&1 \
       && launchctl print "gui/$(id -u)/com.jalfern.forge-qa" >/dev/null 2>&1; then
        MINI_UP=1
    fi
    [[ " ${=TW_OUT} " == *" mini "* ]] && MINI_UP=0
    # #6156 follow-up: the M5 lanes c, d ride the same plan as a, b — each
    # free one gets its own ladder target, and the QA lanes' queue shares
    # count them. Their freeness (job loaded, endpoint answering, witnesses)
    # is computed by the table loop above; 4a kicks them exactly like a and b,
    # and 4b's never-dry covers them too (#5094 step 2). Lane e (#7255) is the
    # third M5 slot on trial — the same shape, one more row of the table.
    if [[ "$HALTED" != yes ]]; then
        # #8724 defect 2: holder_live prefetch — the planner must not hand a
        # free lane an issue another live lane is still inside. Every open
        # building issue gets the SAME holder verdict the kick path runs
        # (lib/holder.jq, --arg slot "" — kick counts are meaningless at plan
        # time; only the holder/age half is read); holder_live=true drops the
        # issue from builderLadder entirely. ONE #7499-style retry per issue,
        # then fail OPEN: the field stays ABSENT (today's behavior) and the
        # kick-time target-held check remains the backstop.
        ISSUES_HL="$ISSUES"
        if [[ -s "$HJQ" ]]; then
            HN_LIST=$(print -r -- "$ISSUES" | jq -r '[.[] | select(any(.labels[]; .name == "building")) | .number] | join(" ")')
            for HN in ${=HN_LIST}; do
                _HV=""; _HT=0
                while (( _HT < 2 )); do
                    _HT=$(( _HT + 1 ))
                    _HV=$(set -o pipefail; gh api --paginate "repos/$GH/issues/$HN/comments?per_page=100" 2>/dev/null \
                        | jq -rs --arg slot "" -f "$HJQ" 2>/dev/null) || _HV=""
                    [[ -n "$_HV" ]] && break
                    (( _HT < 2 )) && sleep 5
                done
                if [[ -z "$_HV" ]]; then
                    log "#$HN: holder_live prefetch failed after 2 tries — field stays absent, fail-open (#8724)"
                    continue
                fi
                read -r _HK _HH _HA <<<"$_HV"
                _HL=false
                [[ "$_HH" != "-" && "$_HA" == <-> && "$_HA" -lt 90 ]] && _HL=true
                ISSUES_HL=$(print -r -- "$ISSUES_HL" | jq -c --argjson n "$HN" --argjson live "$_HL" \
                    'map(if .number == $n then . + {holder_live: $live} else . end)') \
                    || { log "#$HN: holder_live stamp failed — issue keeps no field (#8724)"; continue; }
            done
        fi
        PLAN=$(print -r -- "$ISSUES_HL" | node "$REPO/scripts/lanes.mjs" \
              --free-a "$A_IDLE" --free-b "$B_IDLE" --b-loaded "$B_LOADED" --free-c "$C_IDLE" --free-d "$D_IDLE" --free-e "$E_IDLE" --studio-up "$STUDIO_UP" --mini-up "$MINI_UP" 2>>"$LOG" | tail -14)
        if [[ -n "$PLAN" ]]; then
            eval "$PLAN"   # int/- values only; lanes.mjs guarantees
            [[ "${A_TARGET:-}" == "-" ]] && A_TARGET=""
            [[ "${B_TARGET:-}" == "-" ]] && B_TARGET=""
            [[ "${C_TARGET:-}" == "-" ]] && C_TARGET=""
            [[ "${D_TARGET:-}" == "-" ]] && D_TARGET=""
            [[ "${E_TARGET:-}" == "-" ]] && E_TARGET=""
        else
            # planner missing/broken: keep the factory moving on the pre-#1258
            # inline ladder, slot a only (the fallback cannot name two targets).
            A_TARGET=$(print -r -- "$ISSUES" | jq -r --arg owner "$OWNER" '
                [.[] | select(any(.labels[]; .name == "stalled") | not)
                      | select(any(.labels[]; .name == "lane:manual") | not)] as $ok
                | ([$ok[] | select(any(.labels[]; .name == "building"))]
                   + [$ok[] | select(any(.labels[]; .name == "steer")
                                      and .user.login == $owner
                                      and ((any(.labels[]; .name == "waiting-jon")
                                          or any(.labels[]; .name == "question")) | not))]
                   + [$ok[] | select(any(.labels[]; .name == "next"))]
                   + ([$ok[] | select(any(.labels[]; .name == "game-queue"))] | sort_by(.created_at)))
                | .[0].number // empty')
            log "lanes.mjs failed — legacy single-slot ladder: ${A_TARGET:-none}"
        fi
        TARGET=${A_TARGET:-}
        log "lane plan: ladder=${LADDER:-?} a=${A_TARGET:-none} b=${B_TARGET:-none} c=${C_TARGET:-none} d=${D_TARGET:-none} e=${E_TARGET:-none} qb=$B_LOADED qsq=$QA_STUDIO_QUEUE qmq=$QA_MINI_QUEUE qmf=$QA_MINI_FLAGSHIP qm2q=$QA_MINI2_QUEUE qm2f=$QA_MINI2_FLAGSHIP sup=$STUDIO_UP mup=$MINI_UP"
        # #7557 item 6: squad lanes whose squad shelf was empty fell back to
        # the default queue — the pulse says so, so a dry squad never reads
        # as a dead factory (the director's slices end the fallback).
        if [[ -n "${SQUAD_FALLBACK:-}" ]]; then
            log "squad-dry: ${SQUAD_FALLBACK} — squad shelf empty, fell back to the default queue until the director files slices"
        fi
        # #7557 item 5: every squad that exists in this checkout, its lanes
        # and its open squad:<game> count. A diagnostic line: fail-open, it
        # never stops the tick.
        if [[ -d "$REPO/scripts/squads" ]]; then
            for sq_f in "$REPO/scripts/squads"/*.json; do
                [[ -e "$sq_f" ]] || continue
                sq_game=$(jq -r '.game // empty' "$sq_f" 2>/dev/null)
                sq_lanes=$(jq -r '(.lanes // []) | join(",")' "$sq_f" 2>/dev/null)
                # #7941: the critic seat rides the pulse line — "(critic=e)",
                # empty when the squad has no seat yet.
                sq_critic=$(jq -r '.critic // empty' "$sq_f" 2>/dev/null)
                sq_open=$(gh issue list -R "$GH" -l "squad:${sq_game}" --state open --json number -q '.[].number' 2>/dev/null | grep -c '')
                log "squad: ${sq_game:-?} on ${sq_lanes:-?}${sq_critic:+ (critic=$sq_critic)} — ${sq_open:-?} open squad:${sq_game} issue(s)"
                # #7806 items 2–3: the director's own pulse line — passes,
                # last pass, open slices, replan DUE/not-due, the hat, and
                # the squad lanes holding no slice while a replan is not due.
                # Fail-open: no store, no pulse, or a non-zero exit → the
                # diagnostic above still stands alone.
                if [[ -n "$sq_game" ]]; then
                    sq_pulse=$(node "$REPO/scripts/director.mjs" pulse --game "$sq_game" 2>/dev/null || true)
                    if [[ -n "$sq_pulse" ]]; then log "$sq_pulse"; fi
                    # #8295/#10461: the replan trigger — a replan DUE (clock OR
                    # a stamped change-trigger; an unchanged world is not a
                    # trigger) with nobody holding the hat means the next free
                    # squad lane runs the director pass. Diagnostic only: the
                    # pulse above stands alone if this never matches.
                    if grep -q 'replan DUE' <<< "$sq_pulse" && grep -q 'director=none' <<< "$sq_pulse"; then
                        log "squad-replan: ${sq_game} — DUE with no hat; the next free squad lane runs the director pass"
                    fi
                fi
                # #7941 item 2: the critic seat's trigger — label the squad's
                # visible slice PRs and kick the seat when no trusted verdict
                # sits at the current head. Materialised from origin/main (the
                # sleepwatch law, with the lane-table closure: lib/squads.mjs
                # is already here). Fail-open: the diagnostic above stands
                # alone, and the script itself exits 0 no matter what it saw.
                CSJS="$LOG_DIR/criticseat-run.mjs"
                git -C "$REPO" show origin/main:scripts/criticseat.mjs > "$CSJS" 2>/dev/null \
                    || cp "$REPO/scripts/criticseat.mjs" "$CSJS" 2>/dev/null || true
                if [[ -n "$sq_critic" && -s "$CSJS" && -s "$LOG_DIR/lib/squads.mjs" && -s "$LOG_DIR/lib/zerocall.mjs" ]]; then
                    CS_DRY=""
                    [[ "$DRY" == 1 ]] && CS_DRY=--dry
                    # --squads names the repo's dir: $CSJS runs from $LOG_DIR
                    # (/tmp), where the default squads path resolves next to the
                    # copy, not the repo — without it the trigger sees no squads
                    # and never fires (#7957).
                    CS_OUT=$(node "$CSJS" --squad "$sq_game" --lane "$sq_critic" \
                        --job "$(lane_get "$sq_critic" JOB)" \
                        --pat "$(lane_get "$sq_critic" PAT)" \
                        --squads "$REPO/scripts/squads" \
                        --dir "$LOG_DIR" $CS_DRY 2>&1 || true)
                    if [[ -n "$CS_OUT" ]]; then
                        while IFS= read -r cs_line; do
                            [[ -n "$cs_line" ]] && log "criticseat: ${cs_line#criticseat: }"
                        done <<< "$CS_OUT"
                        # The seat ride IS this tick's kick for the lane: no
                        # builder target and no never-dry kick on top of it
                        # (one fire per slot; forge.sh consumes critic-<slot>).
                        if grep -q '^criticseat: KICK ' <<< "$CS_OUT"; then
                            case "$sq_critic" in
                                a) A_TARGET=""; A_IDLE=0 ;;
                                b) B_TARGET=""; B_IDLE=0 ;;
                                c) C_TARGET=""; C_IDLE=0 ;;
                                d) D_TARGET=""; D_IDLE=0 ;;
                                e) E_TARGET=""; E_IDLE=0 ;;
                                # A QA-node seat keeps its own step-5 guard
                                # (forge-qa.sh's already-running exit) — the
                                # builder suppression above does not reach it.
                            esac
                            ACTIONS+=("critic-kicked:$sq_critic")
                        fi
                    fi
                fi
            done
        fi
    fi

    key_dead() {   # $1 = lane id — does that lane's newest session log carry a
                   # key-death signature? (#1614: rotated oMLX key, stale tap copy.
                   # Only the category token is read — never the log line itself.)
        local f="$LOG_DIR/$(lane_get "$1" LOG)"
        [[ -s "$f" && -s "$KEYSYNC" ]] || return 1
        [[ "$(node "$KEYSYNC" check-log "$f" 2>/dev/null | tail -1)" == KEYDEAD* ]]
    }
    key_note() {   # $1 = lane id — the waiting-jon note, once per open occurrence.
                   # Names the evidence log and the fix path, never a key value.
        local s=$1 ev="$LOG_DIR/$(lane_get "$1" LOG)"
        local t="PLATFORM: oMLX key rotated — forge slot $s dies at launch with Invalid API key"
        print -r -- "$ISSUES" | jq -e --arg t "$t" '.[] | select(.title == $t)' >/dev/null 2>&1 && return 0
        act gh api -X POST "repos/$GH/issues" \
            -f title="$t" \
            -f body="Slot \`$s\` keeps dying at launch with \`Invalid API key\` (evidence: tail \`$ev\`; the key value itself is never logged). \`provider.omlx\` was likely rotated; the Studio tap providers hold their own copy of the key, and the launch scripts re-sync them from the source every launch since #1614 — so a lane that still dies here means the SOURCE key is wrong or oMLX rejects it. Jon: check the key in \`~/.config/opencode/opencode.json\` (\`provider.omlx.options.apiKey\`). The warden will NOT label this work \`stalled\`." \
            -f 'labels[]=waiting-jon' -f 'labels[]=lane:platform' \
            --jq '.number' >> "$LOG" 2>&1 \
            && log "opened waiting-jon key note for slot $s"
    }
    clear_target() {  # a skipped target is not owned work (#2797): clear it so
                      # the slot stays eligible for a stage it CAN claim (4b/4a').
        case "$1" in
            a) A_TARGET="" ;; b) B_TARGET="" ;; c) C_TARGET="" ;; d) D_TARGET="" ;; e) E_TARGET="" ;;
        esac
    }
    kick_lane() {   # $1 = lane id (a–e), $2 = issue number, $3 = launchd job
        local s=$1 n=$2 job=$3
        [[ -z "$n" ]] && return 0
        # #8348: a lane on a machine with a live test window is OUT — the
        # warden neither restarts it nor counts it idle or broken. The target
        # goes back to the board for another free slot (a skipped target is
        # not owned work, the #2797 rule).
        if [[ " ${=TW_OUT} " == *" $s "* ]]; then
            log "#$n: slot $s skip-kick — out: test window on its machine (#8348)"
            ACTIONS+=("testwindow-out:$s")
            clear_target "$s"
            return 0
        fi
        # #11742: the fire lock — the launcher's own PID record, the layer a
        # pattern match cannot miss (the QA-mini double-fire shape; a builder
        # slot double-fired onto one worktree is the same #7487 collision).
        if fire_lock_busy "$LOG_DIR/fire-$s.pid" "THE FORGE on slot $s."; then
            log "#$n: slot $s skip-kick — fire lock: $FIRELOCK_SEES (#11742)"
            ACTIONS+=("firelock-alive:$s")
            return 0
        fi
        # #5094 step 2: ONE kick path for every builder lane — pattern, log
        # and pinned dev port come from the lane table. The c/d lanes gain
        # the guards a/b always had (orphan witness #6163, holder-skip
        # #2797/#3072, 3-strike stall counter, key-death check #1614): the
        # old M5 loop kicked them past all of those.
        local spat slog dev sstream
        spat=$(lane_get "$s" PAT); slog="$LOG_DIR/$(lane_get "$s" LOG)"; dev=$(lane_get "$s" DEV)
        sstream="$LOG_DIR/$(lane_get "$s" STREAM)"
        # #2121: a session invisible to pgrep (serve-hosted) but driving this
        # slot's pinned port means the slot is NOT idle — kick another tick.
        # #6163: unless that session is provably DEAD — no pid + its log ends
        # with `session exit=` + the server predates the death — then the
        # listener is an orphan: stop it and kick, don't wait for the cap.
        if lane_driven "$dev"; then
            if ! orphan_driven "$dev" "$spat" "$slog" "$s"; then
                log "#$n: slot $s skip-kick — dev :$dev driven by a live session (invisible to pgrep?)"
                ACTIONS+=("lane-busy:$s")
                return 0
            fi
            orphan_stop "$dev" "#$n: slot $s"
            ACTIONS+=("orphan-stopped:$s")
        fi
        # #3419: the port witness has an age cap and pgrep is blind to serve
        # hosts — ask the slot's OWN liveness (pid / fresh mutant stamp on its
        # worktree / recent session-log write) before spawning a second driver.
        if slot_live "$spat" "$slog" "$sstream"; then
            log "#$n: slot $s skip-kick — session live beyond pgrep/port (#3419, tap witness #7903) — saw ${SLOT_LIVE_SEES:-LIVE}"
            ACTIONS+=("slot-alive:$s")
            return 0
        fi
        # #1782: the comment record is the witness that survives every
        # launcher — a fresh namespace comment from THIS lane means it is
        # alive even when pgrep/port/slot_live are all dark (harness-hosted
        # session, #6338's shape), including on the target issue itself:
        # forge-claim.sh's own "already yours: resume it" rule for a same-slot
        # holder must never be contradicted by the kick below it (#3110's
        # shape — two drivers by design). A log ending `session exit=` opens
        # the SESSION witnesses first (#13036: the tail is the client's death,
        # not the session's — store, then the end-stamp); a provable finish
        # (stamped, or nonzero exit) still outranks the record outright: a
        # finished lane is kickable immediately, never taxed (#3419's law).
        gh_lane_live "$s" "$slog"; local GHLRC=$?
        if (( GHLRC != 1 )); then
            # #7499: rc 2 = the record was UNREADABLE (gh fetch died) — still
            # a closed skip (a phantom kick burns a lane, #3836's law), but the
            # log must not claim a comment that may not exist: the 2026-12-14
            # mislabels made a dead resolver look like hours of live lanes.
            if (( GHLRC == 2 )); then
                log "#$n: slot $s skip-kick — lane record UNREADABLE (gh fetch failed), failing closed (#1782/#7499)"
            else
                log "#$n: slot $s skip-kick — ${GH_WHO:-lane posted a fresh namespace comment beyond pgrep/port (#1782)}"
            fi
            ACTIONS+=("lane-gh-live:$s")
            return 0
        fi
        # #2797: target-held skip. The planner reads `building` LABELS and the
        # comments are not in its input, so a slot can be targeted at an issue
        # the OTHER slot is demonstrably live inside — the claim layer catches
        # it (#878 REFUSED), but the session burns proving what the holder line
        # already says, and the idle comments accumulate toward a false
        # `stalled`. Same holder() rule as forge-claim.sh (#1234, widened by
        # #3072): any (QA|FORGE) namespace comment except the explicit
        # releases, age from the newest liveness comment, 90 min.
        # A dead holder (>90 min silent) still kicks — that is the step-1b
        # corpse path, deliberately untouched; #3072 only stops the kick when
        # the "dead" holder is provably alive.
        # #3836: the liveness program must run under SYSTEM jq, not gh's own
        # --jq. gh ships gojq (RE2), which rejects the lookahead releases clause
        # outright — the parse error died in 2>/dev/null, HOLDER defaulted to
        # "-", and the #2797 skip failed OPEN: 2026-11-28 02:05Z the warden
        # kicked slot a at #3827 while slot b was live inside it (checkpoint
        # 31 min old, branch pushed 13 min earlier) — the exact mirror the
        # #2917/#2919 postmortem describes, surviving its own fix because
        # claimcheck/lanecheck pinned the regex STRING, never its engine.
        # forge-claim.sh holder() had it right all along: pipe to jq. The
        # program always prints a line now, so EMPTY output or a NON-ZERO pipe
        # means the query itself failed (gh network death included — jq alone
        # would happily print "no claim" on dead stdin, re-opening the hole):
        # a failed query must fail CLOSED, a skipped kick retries next tick, a
        # phantom kick burns a lane.
        local KICKS HOLDER HAGE HQ HQERR HQTRY
        # #7499: ONE same-pulse retry, and the reason is captured instead of
        # swallowed. The 2026-12-14 evidence (13 failures/hour, three slots
        # inside two seconds) was one dying gh under every call — the box's
        # system resolver was down, gh answered "Could not resolve host" and
        # the old line could only say "gh/jq silent". A flap now recovers
        # inside the pulse; a structural death names itself in the log.
        HQERR="$LOG_DIR/holder-err-$s"
        HQ=""
        for HQTRY in 1 2; do
            : > "$HQERR" 2>/dev/null || HQERR=/dev/null
            # #8724 defect 2: the program itself lives in scripts/lib/holder.jq
            # — ONE copy shared with the plan-time holder_live prefetch, so the
            # two sites can never drift apart (the #2921 $b bug shipped in this
            # very string while F7 pinned its TEXT). --arg slot keeps the
            # kick-count site-relative. The #7499 wrapper below is unchanged:
            # empty output or a non-zero pipe = the query failed, never "free".
            HQ=$(set -o pipefail; gh api --paginate "repos/$GH/issues/$n/comments?per_page=100" 2>"$HQERR" \
                | jq -rs --arg slot "$s" -f "$HJQ" 2>>"$HQERR") || HQ=""
            [[ -n "$HQ" ]] && break
            if (( HQTRY == 1 )); then
                log "#$n: slot $s holder query attempt 1 failed ($(tail -c 160 "$HQERR" | tr '\n' ' ')) — retrying once (#7499)"
                sleep 5
            fi
        done
        if [[ -z "$HQ" ]]; then
            log "#$n: slot $s skip-kick — holder query failed after 2 tries (gh/jq: $(tail -c 200 "$HQERR" | tr '\n' ' ')), failing closed (#3836/#7499)"
            ACTIONS+=("holder-query-failed:$s")
            clear_target "$s"
            return 0
        fi
        read -r KICKS HOLDER HAGE <<<"$HQ"
        KICKS=${KICKS:-0}; HOLDER=${HOLDER:--}; HAGE=${HAGE:-999}
        if [[ "$HOLDER" != "-" && "$HOLDER" != "$s" && "$HAGE" -lt 90 ]]; then
            log "#$n: slot $s skip-kick — target held by $HOLDER (${HAGE}m < 90m), live on the other slot (#2797)"
            ACTIONS+=("target-held:${s}>${HOLDER}")
            # Clear the slot's target: 4b's never-dry kick exempts slots a
            # step-4 target owns — a skipped target is not owned work, and the
            # slot must stay eligible for a stage it CAN claim.
            clear_target "$s"
            return 0
        fi
        # #3072: comment age is a proxy, and proxies go stale on live work —
        # on 2026-11-23 the warden kicked slot a onto #3067 twice (22:40Z,
        # 23:12Z) while slot b was mid-ship: holder b's newest namespace
        # comment was a sha-form checkpoint the old word-regex could not see,
        # and by the second kick b's last comment was 104 min old but its
        # session was alive and its PR merged minutes earlier. A holder whose
        # lane is PROVBLY alive (its session process, or its pinned dev port
        # driven — the same #2121 union kick_lane already uses for the kicked
        # slot) still holds the target even when the comments have gone quiet.
        if [[ "$HOLDER" != "-" && "$HOLDER" != "$s" && "$HAGE" -ge 90 ]]; then
            local HDEV HPAT
            case "$HOLDER" in
                studio) HDEV=5176; HPAT="opencode run.*QA MASTER on node studio\\." ;;
                mini)   HDEV=5174; HPAT="opencode run.*QA MASTER on node mini\\." ;;
                # #5094 step 2: a builder-lane holder (a–d) is read from the
                # lane table — its pinned port and session pattern. An unknown
                # holder name holds nothing (HDEV/HPAT empty = no witness).
                *)      if [[ " ${=LANE_IDS} " == *" $HOLDER "* ]]; then
                            HDEV=$(lane_get "$HOLDER" DEV); HPAT=$(lane_get "$HOLDER" PAT)
                        else
                            HDEV=""; HPAT=""
                        fi ;;
            esac
            if { [[ -n "$HDEV" ]] && lane_driven "$HDEV"; } || { [[ -n "$HPAT" ]] && pgrep -f "$HPAT" >/dev/null 2>&1; }; then
                log "#$n: slot $s skip-kick — target holder $HOLDER silent ${HAGE}m but its lane is live (#3072)"
                ACTIONS+=("target-held-live:${s}>${HOLDER}")
                clear_target "$s"
                return 0
            fi
        fi
        # Three kicks with no FORGE: comment in between = the slot keeps dying
        # before it reports anything. Stop kicking; that is Jon's call. Any
        # non-WARDEN comment restarts the count (per-slot since #1258: two
        # slots, two counters — one slow slot must not stall the other's game).
        if (( KICKS >= 3 )); then
            if key_dead "$s"; then
                # #1614: NOT stalled. The lane dies at LAUNCH on a rotated oMLX
                # key — the work never got a driver. Say so on the pulse (the
                # keydead action rides the follow-up pulse line), park a
                # waiting-jon note once, and leave the item claimable: the moment
                # Jon fixes the key, the next kick works again by itself.
                comment "$n" "WARDEN: slot $s keeps dying at launch with 'Invalid API key' — a rotated key, not a stalled game. Not labeling stalled; a waiting-jon note carries the fix. (See #1614.)"
                key_note "$s"
                ACTIONS+=("keydead:$s"); log "#$n -> keydead (slot $s): waiting-jon, not stalled"
                return 0
            fi
            add_label "$n" stalled
            comment "$n" "WARDEN: kicked 3 times with no FORGE progress in between. Labeled stalled; Jon, please take a look."
            ACTIONS+=("stalled:$s"); log "#$n -> stalled (slot $s)"
        else
            [[ "$DRY" != 1 ]] && print -r -- "$n" > "$LOG_DIR/target-$s"
            act launchctl kickstart "gui/$(id -u)/$job" >> "$LOG" 2>&1
            comment "$n" "WARDEN: builder $s idle, kicked a session"
            ACTIONS+=("kicked:$s"); log "kicked builder $s for #$n"
            ALIVE=kicked
        fi
    }
    # ---- 4a. TARGETED KICKS — ONE PATH FOR EVERY LANE (#5094 step 2) -------
    # a, b and the M5 lanes c, d (2026-12-10, Jon) — and e, the third M5 slot
    # on trial (#7255) — all ride kick_lane: the
    # pattern, log, pinned dev port and job come from the lane table, and the
    # c/d lanes gain the guards a/b always had (orphan witness #6163, holder
    # skip #2797/#3072, the 3-strike stall counter, key-death #1614 — the old
    # M5 loop kicked past all of them). A lane with no target is NOT kicked
    # here: 4b owns every lane's untargeted kick now, through the same
    # never-dry throttle and the same idle-kick stage. The jobs themselves
    # bootstrap from origin/main above (the slot-b pattern): merging this
    # code IS the install step. forge-claim.sh (one liveness namespace for
    # every lane id) keeps a kicked lane off items another lane holds.
    for lid in ${=LANE_IDS}; do
        eval "lt=\${${lid:u}_TARGET:-}"
        [[ -n "$lt" ]] || continue
        kick_lane "$lid" "$lt" "$(lane_get "$lid" JOB)"
    done

    # ---- 4b. IDLE NEVER-DRY KICK (#869, shelf-wide #1571, per-slot #1615) --
    # #841's "never idle" lives inside the FORGE session, but a session only
    # starts when step 4 kicks: an empty TARGET left the builder idle for
    # hours (Oct 23, 02:28-08:00). Ask idle-kick.mjs instead: it answers
    # KICK while flagshipStage() finds unowned honest gaps, and — since
    # #1571 — KICK ... weak while weakestStage() finds a weak game anywhere
    # on the shelf. NONE only when every gap on every unheld title is owned;
    # then STOP is legal, nobody is kicked, and no "what next?" question is
    # filed — the only dry-queue question Jon ever sees is "which new
    # flagship title?" (jonq, max once a week), and that is the session's
    # call, never the warden's.
    # #1615: that was slot-a-only — the gate pgrep'd slot a (`ALIVE == no`)
    # and kickstart fired com.jalfern.forge alone, so Nov 5's pulse sat at
    # builders=0/2 queue=0 with slot b free and never aimed at a stage. Now
    # neverdry.mjs decides per slot: free, loaded, no step-4 target THIS tick,
    # and past the 30-minute per-slot throttle (/tmp/forge/neverdry-<slot>.last)
    # so a slot that keeps finding nothing worth doing cannot loop — kickstart
    # no-ops while a session runs, but a slot that dies fast used not to. The
    # note names the assignment: "never-dry: pick the weakest game".
    # #5094 step 2: every builder lane, not just a/b — the M5 lanes c, d lost
    # their bespoke 300 s untargeted kick (which fired even on a dry shelf)
    # and ride this same path: same eligibility helper, same stage, same
    # throttle, same witnesses.
    # #7294 (Jon, 2026-12-14): the written gap list is finite — lanes close
    # its bullets faster than anyone writes them — so a board with zero open
    # gaps is an empty list, not dry work (three M5 lanes idled up to 1h45m
    # while idle-kick answered NONE). idle-kick now answers `SCOUT <GAME>`
    # in that case instead of NONE — Jon's flagships first, then the least
    # recently scouted unlisted game (scripts/scout-log.json rotates) — and
    # 4b kicks SCOUT* exactly like KICK*: same throttle, same witnesses,
    # same per-slot record. The kicked session scouts the named game as a
    # player and writes the next gaps (LANES.md rung 6). A free slot that
    # gets NO kick is named on the pulse with its reason — idle more than
    # two warden ticks is visible history, never silence.
    if [[ "$HALTED" != yes ]]; then
        STAGE=""
        DRYSET=""
        # Materialise helper + pure lib from origin/main before calling them
        # (sleepwatch/runway law): the main checkout's WORKING TREE lags behind
        # origin/main on purpose — it holds the uncommitted STATE.md report — so
        # a script merged minutes ago may not exist in "$REPO/scripts" yet, and
        # a stdin `node -` cannot resolve ./lib against the launchd CWD.
        mkdir -p "$LOG_DIR/lib"
        NDJS="$LOG_DIR/neverdry-run.mjs"
        git -C "$REPO" show origin/main:scripts/lib/idle.mjs > "$LOG_DIR/lib/idle.mjs" 2>/dev/null \
            || cp "$REPO/scripts/lib/idle.mjs" "$LOG_DIR/lib/idle.mjs" 2>/dev/null || true
        # #8851: idle.mjs imports lib/gapdedup.mjs (#8730) — same closure rule
        # as squads.mjs (#7557) and zerocall.mjs (#8462): without this the
        # neverdry run dies at import and every idle kick silently dies.
        git -C "$REPO" show origin/main:scripts/lib/gapdedup.mjs > "$LOG_DIR/lib/gapdedup.mjs" 2>/dev/null \
            || cp "$REPO/scripts/lib/gapdedup.mjs" "$LOG_DIR/lib/gapdedup.mjs" 2>/dev/null || true
        git -C "$REPO" show origin/main:scripts/neverdry.mjs > "$NDJS" 2>/dev/null \
            || cp "$REPO/scripts/neverdry.mjs" "$NDJS" 2>/dev/null || true
        ND=""
        if [[ -s "$NDJS" ]] && [[ -s "$LOG_DIR/lib/idle.mjs" ]]; then
            ND=$(node "$NDJS" --dir "$LOG_DIR" \
                  --free-a "$A_IDLE" --free-b "$B_IDLE" --b-loaded "$B_LOADED" \
                  --free-c "$C_IDLE" --free-d "$D_IDLE" --c-loaded "$C_LOADED" --d-loaded "$D_LOADED" \
                  --free-e "$E_IDLE" --e-loaded "$E_LOADED" \
                  --target-a "${A_TARGET:+1}" --target-b "${B_TARGET:+1}" \
                  --target-c "${C_TARGET:+1}" --target-d "${D_TARGET:+1}" \
                  --target-e "${E_TARGET:+1}" 2>>"$LOG" | tail -1)
        else
            log "never-dry: helper missing (origin/main + tree both failed) — no kick"
        fi
        log "never-dry: $ND"
        nd_rest="${ND#KICK }"
        for nd_slot in ${=nd_rest}; do
            # fail closed on any lane the table does not know (the helper only
            # answers lanes it was told about — this is the second belt)
            [[ " ${=LANE_IDS} " == *" $nd_slot "* ]] || continue
            # #7248: capture the FULL idle-kick answer — the last line is the
            # KICK/NONE verdict as ever, but a DRY-SETTLED line before it names
            # the games Jon's settled/paused list declined, so a dry tick reads
            # on the pulse as the list, not a dead shelf.
            # #10461 fix 1: the stage is answered PER LANE (--lane) — a squad
            # lane whose squad shelf is dry answers SQUADSCOUT for its own
            # game, ahead of any other game; every other lane sees the same
            # global ladder as before. The loop still kicks ONE slot per pulse
            # (#7499), but a squad slot no longer waits on a non-squad slot's
            # NONE, and a NONE for one slot is no longer a NONE for the next.
            # #10647: --pending points at the warden's machine-local
            # scout-pending.json — the picker skips games a parallel lane was
            # already answered SCOUT for and stamps its own verdict in flight.
            KICKOUT=$(node "$REPO/scripts/idle-kick.mjs" --lane "$nd_slot" --pending "$LOG_DIR/scout-pending.json" 2>>"$LOG")
            STAGE=$(print -r -- "$KICKOUT" | tail -1)
            DRYSET=$(print -r -- "$KICKOUT" | sed -n 's/^DRY-SETTLED: //p' | tail -1)
            # #7248: on a NONE verdict, if Jon's settled/paused list is why,
            # the pulse says so once (deduped against the QA flagship sites
            # that share this reason) — a dry tick reads as the list, not a
            # dead shelf. Then the gate stands as ever.
            if [[ "$STAGE" != KICK* && "$STAGE" != SCOUT* && "$STAGE" != SQUADSCOUT* && -n "${DRYSET:-}" ]] \
                && [[ " ${ACTIONS[*]} " != *"dry-settled:"* ]]; then
                ACTIONS+=("dry-settled:$DRYSET")
                log "never-dry: nothing to pick — settled list declined (${DRYSET})"
            fi
            # #7294 Done-when #2: a free slot that gets no kick is named on
            # the pulse WITH the reason. The DRYSET line above already names
            # the settled-list case; this names the held-everything case —
            # every unlisted game inside a live lane or on Jon's list.
            if [[ "$STAGE" != KICK* && "$STAGE" != SCOUT* && "$STAGE" != SQUADSCOUT* && -z "${DRYSET:-}" ]] \
                && [[ " ${ACTIONS[*]} " != *"scout-exhausted:"* ]]; then
                ACTIONS+=("scout-exhausted:$nd_slot")
                comment "$PULSE" "WARDEN: builder $nd_slot free — no kick: every unlisted game is held by a lane or declined by Jon's list (#7294)"
                log "never-dry: slot $nd_slot no target — all held/settled"
            fi
            # #10461: a NONE for one slot is no longer a NONE for the next —
            # the per-lane stage may differ, so the squad slot keeps its turn
            # (its own-game scout ahead of any other game) instead of the loop
            # breaking on the first dry lane.
            [[ "$STAGE" == KICK* || "$STAGE" == SCOUT* || "$STAGE" == SQUADSCOUT* ]] || continue
            nd_job=$(lane_get "$nd_slot" JOB)
            # #11742: the fire lock — same layer as kick_lane, same shape.
            if fire_lock_busy "$LOG_DIR/fire-$nd_slot.pid" "THE FORGE on slot $nd_slot."; then
                log "never-dry: slot $nd_slot skip-kick — fire lock: $FIRELOCK_SEES (#11742)"
                ACTIONS+=("firelock-alive:$nd_slot")
                continue
            fi
            # #3419: never-dry respects the same session witnesses as kick_lane
            # — a slot quiet only because it is mid-sweep must not be re-kicked.
            if slot_live "$(lane_get "$nd_slot" PAT)" "$LOG_DIR/$(lane_get "$nd_slot" LOG)" "$LOG_DIR/$(lane_get "$nd_slot" STREAM)"; then
                log "never-dry: slot $nd_slot skip-kick — session live (#3419) — saw ${SLOT_LIVE_SEES:-LIVE}"
                ACTIONS+=("slot-alive:$nd_slot")
                continue
            fi
            # #1782: same lane-level record witness as kick_lane — a slot
            # quiet only because its live session posts checkpoints from a
            # launcher no process witness can see must not be re-kicked.
            gh_lane_live "$nd_slot" "$LOG_DIR/$(lane_get "$nd_slot" LOG)"; local NDRC=$?
            if (( NDRC != 1 )); then
                # #7499: rc 2 = record UNREADABLE (gh fetch died) — closed
                # skip, honestly labelled (see kick_lane's site).
                if (( NDRC == 2 )); then
                    log "never-dry: slot $nd_slot skip-kick — lane record UNREADABLE (gh fetch failed), failing closed (#1782/#7499)"
                else
                    log "never-dry: slot $nd_slot skip-kick — ${GH_WHO:-lane posted a fresh namespace comment (#1782)}"
                fi
                ACTIONS+=("lane-gh-live:$nd_slot")
                continue
            fi
            if [[ "$DRY" != 1 ]]; then
                print -r -- "$(date +%s)" > "$LOG_DIR/neverdry-$nd_slot.last"
                # #7294: a SCOUT verdict carries its own prefix — the
                # ${STAGE#KICK } strip is a no-op on it — and forge.sh reads
                # the SCOUT* shape to build the scouting prompt.
                print -r -- "${STAGE#KICK }" > "$LOG_DIR/neverdry-$nd_slot"   # forge.sh puts it in the prompt
            fi
            act launchctl kickstart "gui/$(id -u)/$nd_job" >> "$LOG" 2>&1
            if [[ "$STAGE" == SQUADSCOUT* ]]; then
                comment "$PULSE" "WARDEN: squad ${STAGE#SQUADSCOUT }'s shelf is dry and builder $nd_slot is on it — squad scout (#10461): play the squad's own game beside Jon's goal issue and its reference set, file what is furthest from them as slices with a quality and a run, ship the first — kicked a squad-scout session"
                ACTIONS+=("idle-kick:$nd_slot"); log "kicked builder $nd_slot for squad scout ${STAGE#SQUADSCOUT }"
            elif [[ "$STAGE" == SCOUT* ]]; then
                comment "$PULSE" "WARDEN: queue empty, builder $nd_slot free — scout (#7294): every written gap is owned — play ${STAGE#SCOUT } as a player, write the next player-visible gap, ship it — kicked a scouting session"
                ACTIONS+=("idle-kick:$nd_slot"); log "kicked builder $nd_slot for scouting ${STAGE#SCOUT }"
            else
                comment "$PULSE" "WARDEN: queue empty, builder $nd_slot free — never-dry: pick the weakest game (${STAGE#KICK } unowned) — kicked a never-dry session"
                ACTIONS+=("idle-kick:$nd_slot"); log "kicked builder $nd_slot for never-dry stage ${STAGE#KICK }"
            fi
            ALIVE=kicked
            # #7499: ONE never-dry kick per pulse. Kicking b, c AND d onto
            # "DOUBLE DRAGON 0" raced three sessions into one claim — the
            # losers burn the ladder proving what the first claim already
            # said, or file duplicate POLISH notes for the same gap. (#10461:
            # the STAGE is now answered PER SLOT — a squad slot's own-game
            # scout no longer waits on another slot's NONE — but the kick is
            # still one per pulse.) The next pulse re-picks (the first
            # session's `building` label moves the picker off the claimed
            # title), so free slots spread across pulses instead of
            # colliding. Slots skipped by a witness above (continue)
            # re-qualify next pulse exactly as before; only a real kick ends
            # the loop.
            break
        done
    fi

    # ---- 4c. RED MAIN OWNER (#6192) --------------------------------------
    # Red main gets exactly ONE owner: the QA studio lane. The warden is the
    # only filer, and it consumes main-ok.sh's verdict — the DECIDED-run read
    # is pinned there (#4977) and is never re-implemented here. On a red
    # nightly it files ONE `RED MAIN: <check>` issue (run link + failing job/
    # step, labels `red-main` + `node:studio`), deduped against open
    # `red-main` issues; a transport failure ("MAIN UNKNOWN") files nothing —
    # the freeze is real but the night is unread, so no issue yet. When an
    # open issue is >60 min old and the studio cannot run (no session, :8000
    # not answering), the warden posts ONE `WARDEN: red-main handoff` comment
    # handing it to the next free QA lane; a studio session already running is
    # working it (the QA hard cap saves at 75 min), so it is never handed off.
    # Every other lane, builders included, skips red-main diagnosis and keeps
    # building (#5094: a freeze stops merging, not building) — forge.sh and
    # forge-qa.sh prompts have said so since #6192, and no lane but the owner
    # re-runs the failing check.
    if [[ "$HALTED" != yes ]] && [[ -x "$REPO/scripts/main-ok.sh" ]]; then
        MO_LINE=$("$REPO/scripts/main-ok.sh" 2>/dev/null | head -1)
        if [[ "$MO_LINE" == "MAIN RED:"* ]]; then
            RED_URL=${MO_LINE#*" — "}
            RED_CONCL=${MO_LINE#*"nightly is "}; RED_CONCL=${RED_CONCL%% — *}
            RED_RID=${RED_URL##*/}
            RED_OPEN=$(gh api "repos/$GH/issues?state=open&labels=red-main&per_page=5" --jq 'length' 2>/dev/null) || RED_OPEN=1
            if [[ "$RED_OPEN" == 0 && "$RED_RID" =~ ^[0-9]+$ ]]; then
                RED_RJ=$(gh api "repos/$GH/actions/runs/$RED_RID/jobs?per_page=100" 2>/dev/null)
                RED_JOB=$(print -r -- "$RED_RJ" | jq -r '[.jobs[] | select(.conclusion == "failure" or .conclusion == "timed_out")][0].name // empty' 2>/dev/null)
                RED_STEP=$(print -r -- "$RED_RJ" | jq -r '([.jobs[] | select(.conclusion == "failure" or .conclusion == "timed_out")][0].steps // []) | map(select(.conclusion == "failure") | .name) | join(", ")' 2>/dev/null)
                [[ -n "$RED_JOB" ]] || RED_JOB="nightly"
                act gh api -X POST "repos/$GH/issues" \
                    -f title="RED MAIN: $RED_JOB" \
                    -f body="The nightly on main is **$RED_CONCL** — the merge freeze is up (AGENTS rule 5). This issue has **ONE owner: the QA studio lane** (#6192); every other lane, builders included, skips it and keeps building (#5094).

- Run: $RED_URL
- Failing job: $RED_JOB${RED_STEP:+ — failing step(s): $RED_STEP}
- Runbook: \`scripts/redmain-verify.sh\` replays only the failed checks through nightly.yml's \`only\` input (#6271); then docs/HARNESS.md → \"Clearing a red main\" (the clear-red fix merges with \`gh pr merge <n> --squash\` once \`static\` is green — forge-merge's main-ok gate refuses the very fix it is waiting for).
- Clear target: 2 hours (AGENTS rule 5a); quarantine per 5a if there is no clear fix." \
                    -f 'labels[]=red-main' -f 'labels[]=node:studio' \
                    --jq '.number' >> "$LOG" 2>&1 \
                    && log "filed RED MAIN: $RED_JOB (run $RED_RID, $RED_CONCL) (#6192)" && ACTIONS+=("redmain-filed")
            elif [[ "$RED_OPEN" != 0 ]]; then
                # Handoff (#6192 item 3): the issue is old and the studio
                # cannot pick it up. One comment per issue, then silence.
                RED_FIRST=$(gh api "repos/$GH/issues?state=open&labels=red-main&per_page=1" 2>/dev/null)
                RED_NUM=$(print -r -- "$RED_FIRST" | jq -r '.[0].number // empty' 2>/dev/null)
                RED_AGE=$(print -r -- "$RED_FIRST" | jq -r '((now - (.[0].created_at | fromdateiso8601)) / 60 | floor)' 2>/dev/null)
                RMO_SESS=0
                pgrep -f "opencode run.*QA MASTER on node studio\\." >/dev/null 2>&1 && RMO_SESS=1
                RMO_PORT=0
                curl -s -m 3 "http://127.0.0.1:8000/v1/models" >/dev/null 2>&1 && RMO_PORT=1
                if [[ -n "$RED_NUM" && "$RED_AGE" =~ ^[0-9]+$ ]] && (( RED_AGE > 60 )) && (( RMO_SESS == 0 && RMO_PORT == 0 )); then
                    RED_HAND=$(gh api "repos/$GH/issues/$RED_NUM/comments?per_page=100" --jq '[.[] | select(.body | startswith("WARDEN: red-main handoff"))] | length' 2>/dev/null) || RED_HAND=1
                    if [[ "$RED_HAND" == 0 ]]; then
                        act gh api -X POST "repos/$GH/issues/$RED_NUM/comments" \
                            -f body="WARDEN: red-main handoff — the QA studio lane has not picked this up (issue ${RED_AGE} min old; studio model on :8000 not answering; no studio session). Next free QA lane (mini): this issue is yours per LANES.md rung 2 (a0b) — claim it like any item. The studio stays the owner if it returns first; clear it with the normal path (docs/HARNESS.md, \"Clearing a red main\")." \
                            >> "$LOG" 2>&1 \
                            && log "handed #$RED_NUM to mini (${RED_AGE}m old, studio down) (#6192)" && ACTIONS+=("redmain-handoff")
                    fi
                fi
            fi
        fi
    fi

    # ---- 5. QA ----------------------------------------------------------
    # One QA session per node (forge-qa.sh <node>; each picks its own item).
    # A lane is kicked when its model answers, it has no session of its own
    # (identity = "QA MASTER on node <node>." in the prompt), its launchd job
    # is installed, and enough work is waiting:
    #   mini    — any feedback item (that includes a checkpoint to resume), or
    #             the queue (#1290) when feedback is empty and items remain after
    #             builders and studio take theirs (QA_MINI_QUEUE from lanes.mjs),
    #             or a flagship gap (#1372) once feedback and queue are both dry
    #             for mini and studio did not take the gap (block below step 5)
    #   mini2   — the mini's second QA slot (#2280): same shape one step behind
    #             mini — any feedback item, the queue when QA_MINI2_QUEUE says
    #             items survive builders+studio+mini shares, or the flagship gap
    #             when QA_MINI2_FLAGSHIP says nothing is left. Shared inference
    #             with mini is accepted (Jon); collisions land on qa-claim.sh.
    #   studio  — 1+ UNCLAIMED item (a second stream on the Studio's model)
    #   builder — 2+ UNCLAIMED, and only while the builder is idle with no
    #             game waiting: QA spills into the builder's slot, and step 4
    #             holds the next game until that one item is done.
    #   mbp     — PARKED 2026-10-19 (Jon). To bring it back, add:
    #             "mbp 18001 UNCLAIMED 2 com.jalfern.forge-qa-mbp 5175"
    #   gpu3090 — the 3090 box, idle-time only (#4821): kicked like any lane
    #             when feedback waits, but its STRICT gate lives in forge-qa.sh
    #             (a 503 "3090 busy" exits the job before a session exists, so
    #             busy-GPU kicks are free no-ops). It is deliberately NOT in the
    #             planner (lib/lanes.mjs): no queue reserve, no flagship fallback
    #             flag — the ladder never counts or waits on a lane that training
    #             can evict mid-session.
    QA_WAITING=$(print -r -- "$ISSUES" | jq '[.[] | select(any(.labels[]; .name == "feedback"))
                                          | select(any(.labels[]; .name == "needs-approval") | not)] | length')
    UNCLAIMED=$(print -r -- "$ISSUES" | jq '[.[] | select(any(.labels[]; .name == "feedback"))
        | select(any(.labels[]; .name == "needs-approval" or .name == "building-qa" or .name == "waiting-jon") | not)] | length')
    LANES=("mini 18000 QA_WAITING 1 com.jalfern.forge-qa 5174"
           "mini2 18000 QA_WAITING 1 com.jalfern.forge-qa-mini2 5179"
           "studio 8000 UNCLAIMED 1 com.jalfern.forge-qa-studio 5176"
           "gpu3090 18091 QA_WAITING 1 com.jalfern.forge-qa-3090 5180")
    # #1258: the builder-slot QA spill is superseded while slot b is loaded —
    # a free second builder is worth more than a QA item, and the whole-queue
    # rule reaches feedback through slot b anyway. An unloaded slot-b job
    # restores the spill (B_LOADED stays 0, nothing else to do).
    [[ "$ALIVE" == no && -z "$TARGET" && "$B_LOADED" == 0 ]] && LANES+=("builder 8000 UNCLAIMED 2 com.jalfern.forge-qa-builder 5177")
    [[ "$HALTED" == yes ]] && LANES=()   # #605: halt freezes every lane, not just the builder
    # #1372: STUDIO_FLAGSHIPPED marks studio taking the flagship gap THIS tick —
    # the gap then does not survive to mini. Studio down, busy, or queue/feedback-
    # bound does NOT consume it (that is exactly when mini must step up).
    STUDIO_KICKED=0; MINI_KICKED=0; STUDIO_FLAGSHIPPED=0; MINI2_KICKED=0; MINI_FLAGSHIPPED=0
    for spec in "${LANES[@]}"; do
        lane=(${=spec}); node=${lane[1]} port=${lane[2]} var=${lane[3]} need=${lane[4]} job=${lane[5]} dev=${lane[6]}
        have=${(P)var}
        # #8348: a node on a machine with a live test window is OUT — skip,
        # never restart, never count idle or broken. Squads keep their other
        # lanes: only this machine's lanes drain.
        if [[ " ${=TW_OUT} " == *" $node "* ]]; then
            log "QA $node skip-kick — out: test window on its machine (#8348)"
            ACTIONS+=("testwindow-out:qa-$node")
            continue
        fi
        # #11742: the fire lock FIRST — the launcher's own PID record, the
        # layer a pattern match cannot miss. At 03:44:48Z the pgrep pattern
        # below missed a fire that was alive, 24 min in and checkpointed
        # 2 min ago; a lock written at fire time cannot miss what it names.
        if fire_lock_busy "$LOG_DIR/fire-qa-$node.pid" "QA MASTER on node $node."; then
            log "QA $node skip-kick — fire lock: $FIRELOCK_SEES (#11742)"
            ACTIONS+=("firelock-alive:qa-$node")
            continue
        fi
        curl -s -m 3 "http://127.0.0.1:$port/v1/models" >/dev/null 2>&1 || continue
        # #11742: the kick decision now logs WHICH layer answered — the
        # silent pgrep skip was the 2026-12-27 blind spot (a miss read as
        # "no session" with no witness behind the decision).
        local QTRACE="lock=free"
        if pgrep -f "opencode run.*QA MASTER on node $node\\." >/dev/null; then
            log "QA $node skip-kick — pgrep names a live session (#11742: layers log now)"
            ACTIONS+=("pgrep-alive:qa-$node")
            continue
        fi
        QTRACE+=" pgrep=miss"
        # #2121: the port witness catches what pgrep cannot — a serve-hosted
        # session already driving this node's pinned DEV port.
        # #6163: unless that session is provably DEAD — orphan stop + kick,
        # don't wait for the cap. (mini's log carries no node suffix.)
        qa_log="$LOG_DIR/last-qa${node:+-${node}}.log"
        [[ "$node" == mini ]] && qa_log="$LOG_DIR/last-qa.log"
        if [[ -n "$dev" ]] && lane_driven "$dev"; then
            if ! orphan_driven "$dev" "opencode run.*QA MASTER on node $node\\." "$qa_log" "$node"; then
                log "QA $node skip-kick — dev :$dev driven by a live session (invisible to pgrep?)"
                ACTIONS+=("lane-busy:qa-$node")
                continue
            fi
            orphan_stop "$dev" "QA $node"
            ACTIONS+=("orphan-stopped:qa-$node")
            QTRACE+=" port=zombie-stopped"
        else
            QTRACE+=" port=free"
        fi
        # #3419: a QA session mid-`--mutant` freezes its worktree in silence —
        # pgrep (serve hosts) and the port cap miss it. Ask the node's own
        # witnesses: pid, fresh mutant stamp on the worktree named in its log,
        # recent log write. (mini's log carries no node suffix — empty TAG.)
        if slot_live "opencode run.*QA MASTER on node $node\\." "$qa_log"; then
            log "QA $node skip-kick — session live beyond pgrep/port (#3419) — saw ${SLOT_LIVE_SEES:-LIVE}"
            ACTIONS+=("slot-alive:qa-$node")
            continue
        fi
        QTRACE+=" slot=QUIET"
        # #1782: the comment record is the witness that survives every
        # launcher — a fresh QA (<node>): namespace comment means the node's
        # session is alive even when pgrep/port/slot_live are all dark
        # (#1955's shape). A log ending `session exit=` opens the session
        # witnesses first (#13036); a provable finish still outranks it: a
        # finished QA lane is kickable immediately.
        gh_lane_live "$node" "$qa_log"; local QARC=$?
        if (( QARC != 1 )); then
            # #7499: rc 2 = record UNREADABLE (gh fetch died) — closed skip,
            # honestly labelled (see kick_lane's site).
            if (( QARC == 2 )); then
                log "QA $node skip-kick — lane record UNREADABLE (gh fetch failed), failing closed (#1782/#7499)"
            else
                log "QA $node skip-kick — ${GH_WHO:-lane posted a fresh namespace comment beyond pgrep/port (#1782)}"
            fi
            ACTIONS+=("lane-gh-live:qa-$node")
            continue
        fi
        QTRACE+=" gh=quiet"
        # studio also earns a session for the QUEUE (#1258 whole queue): no
        # free feedback but more queued games than free builder slots — the
        # QA session takes the oldest one (LANES.md rung 4), and qa-claim.sh's
        # unified namespace keeps it off any builder's game (#878).
        # #1290: mini earns the same right one step behind studio — the planner
        # already reserved studio's share, so both QA lanes can be in the queue
        # at once without aiming at the same item.
        (( have >= need )) || { [[ ( "$node" == studio && "$QA_STUDIO_QUEUE" == 1 ) || ( "$node" == mini && "$QA_MINI_QUEUE" == 1 ) || ( "$node" == mini2 && "$QA_MINI2_QUEUE" == 1 ) ]] || continue; }
        launchctl print "gui/$(id -u)/$job" >/dev/null 2>&1 || continue
        act launchctl kickstart "gui/$(id -u)/$job" >> "$LOG" 2>&1
        [[ "$node" == studio ]] && STUDIO_KICKED=1
        [[ "$node" == mini ]] && MINI_KICKED=1
        [[ "$node" == mini2 ]] && MINI2_KICKED=1
        ACTIONS+=("qa-kicked:$node"); log "kicked QA on $node ($have waiting) — all layers dark:$QTRACE (#11742: the decision now names every layer it consulted)"
    done

    # #878 — a free Studio must not idle while a flagship gap is unowned. The
    # builder's flagship path (step 4b idle-kick) only runs when the builder is
    # FREE; with the builder busy on a queued title and no claimable feedback,
    # Studio idled for hours on Oct 23 while SSX's gaps sat unclaimed. So ask
    # idle-kick.mjs in `qa` mode (unowned flagship gap the QA lane may take,
    # skipping every game another lane is inside) and send Studio there. Only
    # when the builder is busy (4b owns the flagship otherwise) and not halted;
    # the builder and Studio can never be pointed at the same game (#878: one
    # lane per game, enforced in qaIdleStage).
    if [[ "$HALTED" != yes && "$ALIVE" == yes && "$QA_STUDIO_QUEUE" != 1 ]] && (( ! STUDIO_KICKED )); then
        fire_lock_busy "$LOG_DIR/fire-qa-studio.pid" "QA MASTER on node studio." \
            || pgrep -f "opencode run.*QA MASTER on node studio\\." >/dev/null \
            || lane_driven 5176 \
            || gh_lane_live studio "$LOG_DIR/last-qa-studio.log" \
            || ! curl -s -m 3 "http://127.0.0.1:8000/v1/models" >/dev/null 2>&1 \
            || ! launchctl print "gui/$(id -u)/com.jalfern.forge-qa-studio" >/dev/null 2>&1 \
            || { KICKOUT=$(node "$REPO/scripts/idle-kick.mjs" qa 2>>"$LOG")
                 STAGE=$(print -r -- "$KICKOUT" | tail -1)
                 DRYSET=$(print -r -- "$KICKOUT" | sed -n 's/^DRY-SETTLED: //p' | tail -1)
                 if [[ "$STAGE" == KICK* ]]; then
                     act launchctl kickstart "gui/$(id -u)/com.jalfern.forge-qa-studio" >> "$LOG" 2>&1
                     comment "$PULSE" "WARDEN: feedback empty, ${STAGE#KICK } unowned — kicked Studio QA to the flagship gap (#878)"
                     ACTIONS+=("qa-flagship:studio"); log "kicked Studio QA to flagship ${STAGE#KICK }"
                     STUDIO_FLAGSHIPPED=1
                 # #7248: the stage died because Jon's settled/paused list
                 # declines every listed flagship with an unowned gap — say so
                 # on the pulse instead of reading as a dead shelf (once).
                 elif [[ -n "${DRYSET:-}" ]] && [[ " ${ACTIONS[*]} " != *"dry-settled:"* ]]; then
                     ACTIONS+=("dry-settled:$DRYSET"); log "QA flagship dry: settled list (${DRYSET})"
                 fi; }
    fi

    # #1372 — the #878 flagship fallback reaches mini too: the planner says feedback
    # AND the queue leave mini nothing (QA_MINI_FLAGSHIP — the queue still outranks
    # the flagship stage, e-prime), and the gap survived studio's share: only a
    # studio that just took the flagship itself (STUDIO_FLAGSHIPPED) consumes it;
    # studio down, busy or queue/feedback-bound is exactly when mini steps up. The
    # builder-busy gate mirrors #878 (a free builder is 4b's flagship call), and
    # idle-kick.mjs qa mode is reused whole: one lane per game is enforced inside
    # it, a same-tick STAGE answer stays valid, and claim time owns collisions.
    if [[ "$HALTED" != yes && "$ALIVE" == yes && "$QA_MINI_FLAGSHIP" == 1 ]] \
        && (( ! MINI_KICKED )) && (( ! STUDIO_FLAGSHIPPED )); then
        fire_lock_busy "$LOG_DIR/fire-qa-mini.pid" "QA MASTER on node mini." \
            || pgrep -f "opencode run.*QA MASTER on node mini\\." >/dev/null \
            || lane_driven 5174 \
            || gh_lane_live mini "$LOG_DIR/last-qa.log" \
            || ! curl -s -m 3 "http://127.0.0.1:18000/v1/models" >/dev/null 2>&1 \
            || ! launchctl print "gui/$(id -u)/com.jalfern.forge-qa" >/dev/null 2>&1 \
            || { if [[ -z "${STAGE:-}" ]]; then
                     KICKOUT=$(node "$REPO/scripts/idle-kick.mjs" qa 2>>"$LOG")
                     STAGE=$(print -r -- "$KICKOUT" | tail -1)
                     DRYSET=$(print -r -- "$KICKOUT" | sed -n 's/^DRY-SETTLED: //p' | tail -1)
                 fi
                 if [[ "$STAGE" == KICK* ]]; then
                     act launchctl kickstart "gui/$(id -u)/com.jalfern.forge-qa" >> "$LOG" 2>&1
                     comment "$PULSE" "WARDEN: feedback and queue dry for mini, ${STAGE#KICK } unowned — kicked mini QA to the flagship gap (#1372)"
                     ACTIONS+=("qa-flagship:mini"); log "kicked mini QA to flagship ${STAGE#KICK }"
                     MINI_FLAGSHIPPED=1
                 # #7248: dry because Jon's settled/paused list declined the
                 # stage — the pulse says so (once; an earlier site may have
                 # already reported the same reason).
                 elif [[ -n "${DRYSET:-}" ]] && [[ " ${ACTIONS[*]} " != *"dry-settled:"* ]]; then
                     ACTIONS+=("dry-settled:$DRYSET"); log "QA flagship dry: settled list (${DRYSET})"
                 fi; }
    fi

    # #2280 — the flagship fallback reaches mini2 as the last lane: the planner
    # says feedback AND queue leave mini2 nothing (QA_MINI2_FLAGSHIP — after
    # builders, studio and mini shares), and the gap survived both earlier
    # flagship takers (STUDIO_FLAGSHIPPED / MINI_FLAGSHIPPED consume it; a lane
    # down or busy is exactly when mini2 steps up). Same reuse of idle-kick qa
    # mode: one lane per game is enforced inside it, claim time owns collisions.
    if [[ "$HALTED" != yes && "$ALIVE" == yes && "$QA_MINI2_FLAGSHIP" == 1 ]] \
        && (( ! MINI2_KICKED )) && (( ! MINI_FLAGSHIPPED )) && (( ! STUDIO_FLAGSHIPPED )); then
        fire_lock_busy "$LOG_DIR/fire-qa-mini2.pid" "QA MASTER on node mini2." \
            || pgrep -f "opencode run.*QA MASTER on node mini2\\." >/dev/null \
            || lane_driven 5179 \
            || gh_lane_live mini2 "$LOG_DIR/last-qa-mini2.log" \
            || ! curl -s -m 3 "http://127.0.0.1:18000/v1/models" >/dev/null 2>&1 \
            || ! launchctl print "gui/$(id -u)/com.jalfern.forge-qa-mini2" >/dev/null 2>&1 \
            || { if [[ -z "${STAGE:-}" ]]; then
                     KICKOUT=$(node "$REPO/scripts/idle-kick.mjs" qa 2>>"$LOG")
                     STAGE=$(print -r -- "$KICKOUT" | tail -1)
                     DRYSET=$(print -r -- "$KICKOUT" | sed -n 's/^DRY-SETTLED: //p' | tail -1)
                 fi
                 if [[ "$STAGE" == KICK* ]]; then
                     act launchctl kickstart "gui/$(id -u)/com.jalfern.forge-qa-mini2" >> "$LOG" 2>&1
                     comment "$PULSE" "WARDEN: feedback and queue dry for mini2, ${STAGE#KICK } unowned — kicked mini2 QA to the flagship gap (#2280)"
                     ACTIONS+=("qa-flagship:mini2"); log "kicked mini2 QA to flagship ${STAGE#KICK }"
                 # #7248: dry because Jon's settled/paused list declined the
                 # stage — the pulse says so (once, deduped against earlier sites).
                 elif [[ -n "${DRYSET:-}" ]] && [[ " ${ACTIONS[*]} " != *"dry-settled:"* ]]; then
                     ACTIONS+=("dry-settled:$DRYSET"); log "QA flagship dry: settled list (${DRYSET})"
                 fi; }
    fi

    # ---- 5c. WORKTREE SWEEP (#2279) --------------------------------------
    # Landed lane worktrees must vanish without anyone stepping in (295 piled
    # up in ~/Dev before the 2026-11-14 hand sweep). worktreepurge.mjs removes
    # only provably-landed, clean trees (never dirty, never unpushed, never a
    # tree a live lane sits in, never one with .mutant-running) through
    # `git worktree remove` without --force, capped per run. Extracted like
    # the lanebusy lib so the tick uses origin/main's copy.
    if [[ "$HALTED" != yes && "$DRY" != 1 ]]; then
        WPJ="$LOG_DIR/worktreepurge.mjs"
        git -C "$REPO" show origin/main:scripts/worktreepurge.mjs > "$WPJ" 2>/dev/null \
            || cp "$REPO/scripts/worktreepurge.mjs" "$WPJ" 2>/dev/null || true
        if [[ -s "$WPJ" ]]; then
            # #12794: name every ALIVE slot's worktree. A session that never
            # called session.move keeps directory=$REPO in the store, so after
            # its merge the tree carries NO store witness at all and the next
            # tick could purge it mid-wrap. Each slot's own session log names
            # the tree it works — gated on the same slot_live witness the kick
            # path uses; a dead slot names nothing, so its tree stays
            # purgeable (#2279's pileup fix is not widened).
            local LA_ARGS=() LA_LID LA_NODE LA_LOG LA_WT
            for LA_LID in ${=LANE_IDS}; do
                LA_LOG="$LOG_DIR/$(lane_get "$LA_LID" LOG)"
                [[ -s "$LA_LOG" ]] || continue
                if slot_live "$(lane_get "$LA_LID" PAT)" "$LA_LOG" "$LOG_DIR/$(lane_get "$LA_LID" STREAM)"; then
                    LA_WT=$(lane_last_wt "$LA_LOG")
                    [[ -n "$LA_WT" ]] && LA_ARGS+=(--lane-home "$LA_WT")
                fi
            done
            for LA_NODE in mini mini2 studio gpu3090 builder; do
                LA_LOG="$LOG_DIR/last-qa${LA_NODE:+-${LA_NODE}}.log"
                [[ "$LA_NODE" == mini ]] && LA_LOG="$LOG_DIR/last-qa.log"
                [[ -s "$LA_LOG" ]] || continue
                if slot_live "opencode run.*QA MASTER on node $LA_NODE\\." "$LA_LOG"; then
                    LA_WT=$(lane_last_wt "$LA_LOG")
                    [[ -n "$LA_WT" ]] && LA_ARGS+=(--lane-home "$LA_WT")
                fi
            done
            [[ ${#LA_ARGS[@]} -gt 0 ]] && log "worktreepurge lane homes: ${(j: :)LA_ARGS}"
            WPOUT=$(node "$WPJ" --repo "$REPO" --run --max 6 "${LA_ARGS[@]}" 2>>"$LOG")
            WPDONE=$(print -r -- "$WPOUT" | grep '^DONE' | tail -1)
            log "worktreepurge: ${WPDONE:-no summary}"
            WPN=$(print -r -- "$WPDONE" | sed -n 's/.*purged=\([0-9]*\).*/\1/p')
            [[ -n "$WPN" && "$WPN" != 0 ]] && ACTIONS+=("wt-purge:$WPN")
        fi
    fi

    # ---- 5d. SCRATCH PRUNE (#8473) -----------------------------------------
    # /tmp/forge fills up: lane scratch folders and critic sheets (33 GB and
    # 5,673 top-level items measured 2026-12-17). scratch-prune.mjs reclaims
    # only provably dead things — scratch folders 3+ days old whose lane is
    # dead (pgrep) with nothing open inside (lsof +D), and critic sheets
    # outside the newest 20 whose verdict is confirmed in the squad store —
    # one folder at a time by explicit path, symlinks never followed, and a
    # root guard that refuses anything outside /tmp/forge. Deletion is a human
    # decision: the pruner is dry-run by default and only deletes under
    # --apply, which the warden passes solely when a human has touched
    # $LOG_DIR/scratch-prune-apply (first week is dry-run; #8473). Gated daily
    # via $LOG_DIR/scratch-prune.last. Merge = install, same as worktreepurge:
    # the pruner rides origin/main, never the lagging tree.
    if [[ "$HALTED" != yes ]]; then
        SPJ="$LOG_DIR/scratch-prune.mjs"
        git -C "$REPO" show origin/main:scripts/lib/scratch-prune.mjs > "$SPJ" 2>/dev/null \
            || cp "$REPO/scripts/lib/scratch-prune.mjs" "$SPJ" 2>/dev/null || true
        if [[ -s "$SPJ" ]]; then
            # zsh has no EPOCHSECONDS (a bash 5+ variable): a bare read under
            # set -u is fatal and killed the whole tick here — taking the
            # follow-up pulse and log retention down with it — for 12 days
            # (#12346). The fallback is the same epoch seconds, nounset-safe
            # in both shells; bash keeps the faster builtin.
            SPTN=${EPOCHSECONDS:-$(date +%s)}
            SPLAST=0
            [[ -f "$LOG_DIR/scratch-prune.last" ]] && SPLAST=$(cat "$LOG_DIR/scratch-prune.last" 2>/dev/null || echo 0)
            [[ "$SPLAST" == <-> ]] || SPLAST=0
            if (( SPTN - SPLAST >= 20 * 3600 )); then
                SPA=""
                [[ "$DRY" != 1 && -f "$LOG_DIR/scratch-prune-apply" ]] && SPA="--apply"
                SPDOUT=$(node "$SPJ" $SPA 2>>"$LOG")
                SPDONE=$(print -r -- "$SPDOUT" | grep '^scratch-prune:' | tail -1)
                log "scratch-prune: ${SPDONE:-no summary}${SPA:+ — apply mode}"
                # Audit trail, capped: what went (or would go), what was
                # refused, and the "kept, verdict not confirmed" say-so.
                print -r -- "$SPDOUT" | grep -E '^(DELETED|WOULD DELETE|REFUSED)' | head -50 >> "$LOG" 2>/dev/null || true
                print -r -- "$SPDOUT" | grep 'not confirmed' | head -10 >> "$LOG" 2>/dev/null || true
                SPDDEL=$(print -r -- "$SPDOUT" | sed -n 's/.*deleted=\([0-9]*\).*/\1/p')
                [[ -n "$SPDDEL" && "$SPDDEL" != 0 && "$DRY" != 1 ]] && ACTIONS+=("prune:$SPDDEL")
                [[ "$DRY" != 1 ]] && print -r -- "$SPTN" > "$LOG_DIR/scratch-prune.last"
            fi
        fi
    fi

    # ---- 6. FOLLOW-UP PULSE -----------------------------------------------
    if (( ${#ACTIONS[@]} > 0 )); then
        comment "$PULSE" "$(pulse_line "$ALIVE" "${(j:,:)ACTIONS}")"
        log "follow-up pulse: ${(j:,:)ACTIONS}"
    fi

    # Keep the newest 20 warden logs.
    ls -t "$LOG_DIR"/warden-2*.log 2>/dev/null | tail -n +21 | xargs rm -f 2>/dev/null
    return 0
}

main "$@" </dev/null
