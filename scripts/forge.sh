#!/bin/zsh
# The FORGE driver — one session = one game. Invoked by launchd
# (com.jalfern.forge / com.jalfern.forge-b / -c / -d / -e) or by hand:
#   scripts/forge.sh [a|b|c|d|e] [--foreground]
# Logs land in /tmp/forge/<timestamp>.log (slot a, newest symlinked at
# last.log) and /tmp/forge/forge-b<timestamp>.log (slot b, newest at
# last-forge-b.log).
#
# #1258 — the Studio runs TWO builder slots on its model. A slot's identity
# lives in its prompt ("THE FORGE on slot a|b."), the same trick QA nodes use:
# locks, watch panes and `forge status` pgrep that, so slots never block each
# other. Slot a's lock also matches pre-#1258 prompts ("THE FORGE.") so a
# session in flight across the deploy still owns its slot.
#
# M5 slots (2026-12-10, Jon): slots c and d are two more builders whose MODEL
# runs on the M5 Ultra Studio (sfm5studio, oMLX over Tailscale). Like the mini
# lanes, the session itself (opencode, dev server, Chrome) runs here on the
# Studio; only inference is remote. They log to /tmp/forge/forge-<slot><stamp>.log
# (newest at last-forge-<slot>.log), use dev ports 5181/5182, and reach the
# model through provider `omlxm5` in ~/.config/opencode/opencode.json, which
# holds the M5's own oMLX key (the omlxmini pattern; never read or logged here).
# Slot e (#7255, trial until 2027-01-08) is the third M5 builder: same shape,
# dev port 5183, tap :8018 (provider `omlxtape`, cloned from `omlxm5` at
# launch like c/d's), and removable without leftovers — the lane table row,
# the two plists and the branches below are the whole trail.

set -u
SLOT=a
FG=0
for a in "$@"; do
    case "$a" in
        --foreground) FG=1 ;;
        a|b) SLOT=$a ;;
        c|d|e) SLOT=$a ;;   # M5 slots
    esac
done

REPO="$HOME/Dev/retrogames"
# The M5 Ultra Studio's oMLX: Tailscale address, so it survives the move to
# the garage (its LAN address will change).
M5_URL="http://100.65.45.116:8000/v1"
M5_PROV=omlxm5
LOG_DIR="/tmp/forge"
mkdir -p "$LOG_DIR"
STAMP=$(date +%Y%m%d-%H%M%S)
if [[ "$SLOT" == a ]]; then
    LOG="$LOG_DIR/$STAMP.log"
    LAST_LINK="$LOG_DIR/last.log"
    SLOT_PAT="THE FORGE( on slot a)?\\."
elif [[ "$SLOT" == c || "$SLOT" == d || "$SLOT" == e ]]; then
    LOG="$LOG_DIR/forge-$SLOT$STAMP.log"
    LAST_LINK="$LOG_DIR/last-forge-$SLOT.log"
    SLOT_PAT="THE FORGE on slot $SLOT\\."
    # M5 slots: no M5 model, no session (any HTTP answer counts, 401 included).
    if [[ "$(curl -s -o /dev/null -m 4 -w '%{http_code}' "$M5_URL/models" 2>/dev/null)" == 000 ]]; then
        echo "$(date): M5 model unreachable at $M5_URL, slot $SLOT skipping" >> "$LOG"
        exit 0
    fi
else
    LOG="$LOG_DIR/forge-b$STAMP.log"
    LAST_LINK="$LOG_DIR/last-forge-b.log"
    SLOT_PAT="THE FORGE on slot b\\."
    # slot b shares the model server with slot a; no model, no session.
    if ! curl -s -m 3 "http://127.0.0.1:8000/v1/models" >/dev/null 2>&1; then
        echo "$(date): studio model unreachable on :8000, slot b skipping" >> "$LOG"
        exit 0
    fi
fi

# one session per slot (the other slot may run beside it — #1258)
if pgrep -f "opencode run.*$SLOT_PAT" >/dev/null; then
    echo "$(date): a slot-$SLOT forge session is already running, skipping" >> "$LOG"
    exit 0
fi

# #11742: the fire lock — the launcher's own PID record, the layer a pattern
# match cannot miss (the QA-mini double-fire shape; forge-qa.sh carries the
# same gate). Written at fire time (`<pid> <epoch>`), self-validating at
# every read: pid alive + its command line still carries this slot's marker +
# age within the cap. Merge = install, fail-open: no lib = no gate.
FLK="$LOG_DIR/firelock.mjs"
git -C "$REPO" show origin/main:scripts/lib/firelock.mjs > "$FLK" 2>/dev/null \
    || cp "$REPO/scripts/lib/firelock.mjs" "$FLK" 2>/dev/null || true
if [[ -s "$FLK" ]] && [[ "$(node "$FLK" --file "$LOG_DIR/fire-$SLOT.pid" --marker "THE FORGE on slot $SLOT." 2>/dev/null | tail -1)" == BUSY* ]]; then
    echo "$(date): fire lock — a slot-$SLOT forge session is alive (pid record), skipping (#11742)" >> "$LOG"
    exit 0
fi

# #12105: the SESSION witness — a dead CLI pid does not mean a dead session.
# The lock above tracks the pid; the #12105 shape (slot e, 2026-12-27) is a
# client that exits STATUS=0 while its server-side session still works — a
# pending background shell, a resumed turn — and every pid-shaped witness went
# dark with it, so the never-dry kick re-fired onto a live session. The
# opencode store (~/.local/share/opencode/opencode.db) is the source of truth:
# this lock's fire is identified by the lane marker + the lock's epoch, and
# the fire is skipped while that session is alive (dormant-resumable inside
# the cap is NOT dead). Merge = install, fail-open: no lib / no store / no
# match = no gate, exactly the pre-#12105 behavior.
SLK="$LOG_DIR/sessionlive.mjs"
git -C "$REPO" show origin/main:scripts/lib/sessionlive.mjs > "$SLK" 2>/dev/null \
    || cp "$REPO/scripts/lib/sessionlive.mjs" "$SLK" 2>/dev/null || true
if [[ -s "$SLK" && -f "$LOG_DIR/fire-$SLOT.pid" ]]; then
    FPOCH=$(awk '{print $2}' "$LOG_DIR/fire-$SLOT.pid" 2>/dev/null)
    if [[ -n "$FPOCH" && "$(node "$SLK" --marker "THE FORGE on slot $SLOT." --epoch "$FPOCH" 2>/dev/null)" == LIVE* ]]; then
        echo "$(date): session lock — a slot-$SLOT forge session is alive past its client (store witness), skipping (#12105)" >> "$LOG"
        exit 0
    fi
fi

# QA spilled into the builder's slot (forge-qa.sh builder): let that one item
# finish; the warden starts this build on its next tick after it ends.
if [[ "$SLOT" == a || "$SLOT" == b ]] && pgrep -f "opencode run.*QA MASTER on node builder\\." >/dev/null; then
    echo "$(date): the builder slot is finishing a QA item; the warden builds after it" >> "$LOG"
    exit 0
fi

# #8473: scratch discipline — this session's scratch lives ONLY under
# $LOG_DIR/scratch/<slot>/<stamp>/, and FORGE_SCRATCH names it for the session
# and any tool it runs. Created after every skip gate above, so a skipped fire
# leaves no folder behind. The warden prunes old folders daily
# (scripts/lib/scratch-prune.mjs); scripts/scratchprunecheck.mjs proves it.
SCRATCH="$LOG_DIR/scratch/$SLOT/$STAMP"
mkdir -p "$SCRATCH"
export FORGE_SCRATCH="$SCRATCH"

cd "$REPO" || exit 1

# #907 backstop: a killed session can orphan headless Chrome under launchd.
# #1266: lane-scoped. Each slot's profiles live under /tmp/forge/p<port>/ (the
# checks namespace by DEV_PORT), so restarting one slot no longer kills the
# other slot's LIVE browsers. Never matches a normal Chrome.
case "$SLOT" in a) DEV=5173 ;; b) DEV=5178 ;; c) DEV=5181 ;; d) DEV=5182 ;; e) DEV=5183 ;; esac
pkill -u "$(id -u)" -f "user-data-dir=/tmp/forge/p$DEV/" 2>/dev/null || true
# Legacy unsuffixed dirs predate #1266's namespacing; a session still running
# old code may own one, so sweep those only when slot a starts with every
# builder slot idle (an orphan then waits for this restart; honest small gap).
if [[ "$SLOT" == a ]] && ! pgrep -f "opencode run.*THE FORGE" >/dev/null; then
    pkill -u "$(id -u)" -f "user-data-dir=/tmp/forge/[^/]*-profile" 2>/dev/null || true
fi

# #7930: a session that died can orphan its vite on the slot's OWN named port
# — the warden's port witness reads a reparented listener (no opencode in its
# chain) FREE and kicks, but nothing reaps it, and this session's
# --strictPort bind dies (9 h on slot d's 5182: two sessions fell back to
# 5184). Reap at launch — after the "session already running" guard above,
# so this slot's own live session can never be reaped — a PPID-1,
# opencode-free, >2 h node listener on OUR port is provably dead. Kill by
# port (portreap -> devstop — never a pattern kill). Merge = install: the
# reaper and its devstop ride origin/main, not the lagging tree; fail-open
# (a missing or HOLDing reaper never blocks a launch — the #7524 shape).
REAPER="$LOG_DIR/portreap.sh"
git -C "$REPO" show origin/main:scripts/portreap.sh > "$REAPER" 2>/dev/null \
    || cp "$REPO/scripts/portreap.sh" "$REAPER" 2>/dev/null || true
git -C "$REPO" show origin/main:scripts/devstop.sh > "$LOG_DIR/devstop.sh" 2>/dev/null \
    || cp "$REPO/scripts/devstop.sh" "$LOG_DIR/devstop.sh" 2>/dev/null || true
if [[ -s "$REAPER" ]]; then
    zsh "$REAPER" "$DEV" >> "$LOG" 2>&1 \
        || echo "$(date): portreap: :$DEV not reaped (HOLD or error) — the session falls back as before (#7930)" >> "$LOG"
fi

# #1622: session-start screenshot smoke — launch, shoot a blank page, close (~1 s).
# Its verdict rides the warden's pulse as `shots=ok(mode)` / `shots=broken(reason)`
# so "Chrome is dead on this box" is said once, out loud, instead of every PR
# quietly skipping before/after shots. A failure is reported, never fatal: the
# session still builds; it just knows its screenshots will lie.
echo "$(date): chromesmoke: $(node "$REPO/scripts/chromesmoke.mjs" 2>&1 | tail -1)" >> "$LOG"

# halt (#605): a `halt` label on any open issue is Jon freezing the factory.
# The warden already refuses to kick; this catches launchd's own timer and any
# hand-start, so a frozen factory cannot start a new session by any door.
if [[ -f "$REPO/scripts/jonq.mjs" ]] && [[ "$(node "$REPO/scripts/jonq.mjs" halt 2>/dev/null)" == yes ]]; then
    echo "$(date): halt label open — the forge stays asleep until Jon lifts it" >> "$LOG"
    exit 0
fi

# #8348: test window — this slot's machine has left the lanes for a fixed
# window to try a model, setting or version. The warden skips the lane too;
# this gate keeps launchd's own timer from starting a session onto a machine
# under experiment. Fail-open: no state file / no jq -> nobody is out, launch
# as usual (the #7524 shape: a broken reader never blocks a launch).
TWSTATE="/tmp/forge/testwindows-state.json"
if [[ -s "$TWSTATE" ]] && command -v jq >/dev/null 2>&1 \
   && jq -e --arg l "$SLOT" '[(.windows[]? | select(.phase == "draining" or .phase == "active") | (.outLanes // [])[])] | index($l) != null' "$TWSTATE" >/dev/null 2>&1; then
    echo "$(date): test window — slot $SLOT's machine is out; skipping (#8348)" >> "$LOG"
    exit 0
fi

# #7524: name lookups are the factory's first dependency — every gh call (the
# claim scripts, the warden's record reads, every push) resolves api.github.com
# through THIS shell. On 2026-12-14 a dead resolver killed hours of lanes while
# the record still read healthy, and the workaround was an ad-hoc proxy that
# did not survive a reboot. The gate runs one fresh getaddrinfo; a dead verdict
# says so in the log and exits cleanly — never a proxy. Fail-open: a missing
# lib or a tool error (rc 2) never blocks a launch.
if [[ -s "$REPO/scripts/dnscheck.mjs" ]]; then
    DNSRC=0
    node "$REPO/scripts/dnscheck.mjs" --gate >>"$LOG" 2>&1 || DNSRC=$?
    if (( DNSRC == 1 )); then
        echo "$(date): name lookups are dead in this shell — exiting cleanly, no proxy workaround (#7524)" >> "$LOG"
        exit 0
    elif (( DNSRC != 0 )); then
        echo "$(date): dnscheck tool error (rc=$DNSRC) — fail-open, launching anyway (#7524)" >> "$LOG"
    fi
fi

# #1614 oMLX key rotation: the tap providers keep their OWN copy of the key,
# so when provider.omlx is rotated they go stale and every session dies at the
# first request ("Invalid API key", launchd exit 1 — Nov 5 killed both builder
# slots and QA·Studio for three hours). Re-sync at every launch, BEFORE the
# provider routing below picks a model, so this session rides the fresh key.
# Merge = install (the sleepwatch pattern): the lib runs from origin/main, not
# the lagging working tree. Fail-open: no lib / no source key -> route as
# before. The summary names providers only — a key value never reaches a log.
KEYSYNC="$LOG_DIR/keysync.mjs"
git -C "$REPO" show origin/main:scripts/lib/keysync.mjs > "$KEYSYNC" 2>/dev/null \
    || cp "$REPO/scripts/lib/keysync.mjs" "$KEYSYNC" 2>/dev/null || true
[[ -s "$KEYSYNC" ]] && node "$KEYSYNC" sync "$HOME/.config/opencode/opencode.json" >> "$LOG" 2>&1

# TAP (scripts/tap.mjs): when the slot's tap answers AND its provider exists
# in ~/.config/opencode/opencode.json, route this session through it so
# `watch.sh --live` shows tokens as they generate. #1356: each slot gets its
# OWN tap (:8010 slot a, :8012 slot b) so the live panes don't mix streams.
# #6156: the M5 slots get their own too (:8016 c, :8017 d, upstream-host
# 100.65.45.116) so the live viewer's panes show the M5 build streams.
# #7255: lane e joins with :8018 (provider `omlxtape`).
# Fail-open: no tap, or no provider -> the session talks to oMLX directly, as
# before. (The model string still contains no lane pattern: see watch.sh.)
if [[ "$SLOT" == a ]]; then
    TAPPORT=8010; TAPPROV=omlxtap; TAPJOB=com.jalfern.tap-builder
elif [[ "$SLOT" == b ]]; then
    TAPPORT=8012; TAPPROV=omlxtapb; TAPJOB=com.jalfern.tap-builderb
elif [[ "$SLOT" == c ]]; then
    TAPPORT=8016; TAPPROV=omlxtapc; TAPJOB=com.jalfern.tap-builderc
elif [[ "$SLOT" == d ]]; then
    TAPPORT=8017; TAPPROV=omlxtapd; TAPJOB=com.jalfern.tap-builderd
elif [[ "$SLOT" == e ]]; then
    TAPPORT=8018; TAPPROV=omlxtape; TAPJOB=com.jalfern.tap-buildere
else
    TAPPORT=""; TAPPROV=""; TAPJOB=""
fi
# merge = install (the tap-studio pattern): slot b's tap plist comes from
# origin/main, never the lagging working tree.
OCFG="$HOME/.config/opencode/opencode.json"
if [[ -n "$TAPJOB" ]]; then
    # #2286: launchd ONLY loads *.plist from LaunchAgents — the original
    # install path here lacked the extension, so bootstrap silently never
    # loaded, :8012 stayed dead and the BUILDER·B LIVE pane never showed
    # anything (found 2026-11-14: orphan file com.jalfern.tap-builderb in
    # ~/Library/LaunchAgents, no service in launchctl print). Self-heal:
    # move the extensionless orphan onto its real name, then bootstrap.
    LAD="$HOME/Library/LaunchAgents"
    LA="$LAD/$TAPJOB.plist"
    if [[ -f "$LAD/$TAPJOB" && ! -f "$LA" ]]; then mv "$LAD/$TAPJOB" "$LA"; fi
    if ! launchctl print "gui/$(id -u)/$TAPJOB" >/dev/null 2>&1; then
        mkdir -p "$LAD"
        if { [[ -f "$LA" ]] || git -C "$REPO" show "origin/main:scripts/$TAPJOB.plist" > "$LA" 2>/dev/null; } \
           && launchctl bootstrap "gui/$(id -u)" "$LA" >/dev/null 2>&1; then
            echo "$(date): bootstrapped $TAPJOB" >> "$LOG"
        fi
    fi
    # clone the provider from the slot's model source so the apiKey stays on
    # the machine (#1356); the M5 slots clone omlxm5 (#6156)
    case "$SLOT" in
        c) TAPSRC=omlxm5; TAPCLONE=8016 ;;
        d) TAPSRC=omlxm5; TAPCLONE=8017 ;;
        e) TAPSRC=omlxm5; TAPCLONE=8018 ;;
        *) TAPSRC=omlx; TAPCLONE=$TAPPORT ;;
    esac
    if jq -e ".provider.$TAPSRC" "$OCFG" >/dev/null 2>&1 && ! jq -e ".provider.$TAPPROV" "$OCFG" >/dev/null 2>&1; then
        T=$(mktemp) && jq --arg p "$TAPPROV" --arg s "$TAPSRC" --arg u "http://127.0.0.1:$TAPCLONE/v1" \
            '.provider[$p] = (.provider[$s] | .options.baseURL = $u)' "$OCFG" > "$T" \
            && mv "$T" "$OCFG" || rm -f "$T"
    fi
fi
OCFG="$HOME/.config/opencode/opencode.json"
MODEL_ARGS=()
# (Any HTTP answer counts, even a 401 from oMLX's key check; 000 = tap down,
# 502 = tap up but oMLX behind it down.)
if [[ "$SLOT" == c || "$SLOT" == d || "$SLOT" == e ]]; then
    # M5 slots authenticate the way the mini lanes do: the M5's oMLX has its
    # OWN API key, kept in provider omlxm5 of ~/.config/opencode/opencode.json
    # (set up once by hand, like omlxmini; keysync.mjs never touches it and
    # this script never reads it). No provider -> no session: an M5 slot must
    # never fall back to the Studio's own model.
    if ! jq -e ".provider.$M5_PROV" "$OCFG" >/dev/null 2>&1; then
        echo "$(date): no provider $M5_PROV in opencode.json, slot $SLOT skipping" >> "$LOG"
        exit 0
    fi
    M=$(jq -r '.model' "$REPO/opencode.json")
    # #6156: ride the slot's tap when it answers and its provider exists
    # (same fail-open rule as a/b); otherwise straight to M5's oMLX.
    TAP_CODE=$(curl -s -o /dev/null -m 2 -w '%{http_code}' "http://127.0.0.1:$TAPPORT/v1/models")
    if [[ "$TAP_CODE" != 000 && "$TAP_CODE" != 502 ]] \
       && jq -e ".provider.$TAPPROV" "$OCFG" >/dev/null 2>&1; then
        MODEL_ARGS=(--model "$TAPPROV/${M#*/}")
    else
        MODEL_ARGS=(--model "$M5_PROV/${M#*/}")
    fi
else
TAP_CODE=$(curl -s -o /dev/null -m 2 -w '%{http_code}' "http://127.0.0.1:$TAPPORT/v1/models")
if [[ "$TAP_CODE" != 000 && "$TAP_CODE" != 502 ]] \
   && jq -e ".provider.$TAPPROV" "$OCFG" >/dev/null 2>&1; then
    M=$(jq -r '.model' "$REPO/opencode.json")
    MODEL_ARGS=(--model "$TAPPROV/${M#*/}")
fi
fi
echo "$(date): model route: ${MODEL_ARGS[*]:-direct (no tap)}" >> "$LOG"

PROMPT="You are THE FORGE on slot $SLOT. Open scripts/LANES.md and execute its session procedure exactly, end to end, without asking questions. AGENTS.md is the law. Time-box yourself to 3 hours. The cap is real (#8423): scripts/lib/capwatch.mjs warns your log near the cap, then saves your worktree, releases your claim and ends the session — checkpoint and push as you go."
# #1258: the slot names its port and its claim script — the playbook's ladder
# stays the same, only claim mechanics and the dev server differ per slot.
export DEV_PORT=$DEV
PROMPT="$PROMPT Slot notes (#1258): claim with scripts/forge-claim.sh <n> $SLOT \"<plan>\"; your dev server port is $DEV — start yours with \`npm run dev -- --port $DEV --strictPort\` (DEV_PORT is exported; browser scripts read it). Never use or stop another lane's port. Stop your dev server ONLY with \`scripts/devstop.sh\` (kills by port); never \`pkill -f\` a pattern — lane prompts contain \"npm run dev\", so a pattern kill ends the lanes themselves."

# #6194: AGENTS rule 9, enforced by the harness instead of lane discipline —
# a single base64/minified line must never reach a lane's model context
# (#6191). The lane prompt points at scripts/lib/outcap.mjs; the FULL output
# stays on disk under FORGE_OUTCAP_DIR for when a lane really needs it.
export FORGE_OUTCAP_DIR="${FORGE_OUTCAP_DIR:-/tmp/forge/outcap}"
PROMPT="$PROMPT OUTPUT CAP (#6194, AGENTS rule 9 enforced): pipe any output that may be long through \`scripts/lib/outcap.mjs\` (\`cmd | scripts/lib/outcap.mjs\`, or \`scripts/lib/outcap.mjs -- cmd\`): single lines over 2000 chars are capped (\`…[N chars cut]\`), base64/minified lines (500+ chars) become a one-line marker, and the FULL output is kept under $FORGE_OUTCAP_DIR — the marker names the path. Never let a raw log, build dump or base64 blob into your context."

# #7941: the critic seat — the warden's criticseat step wrote
# /tmp/forge/critic-<slot> (line 1: the PR number, line 2: the squad slug)
# when a squad slice PR went up with no trusted verdict at its head. A fresh
# (<20 min) file means THIS fire is a CRITIC SESSION: judge the PR per the
# brief — not the ladder. Consumed like the target/neverdry files; the
# identity line stays "THE FORGE on slot $SLOT." so the slot locks, the
# warden witnesses and forge status keep working. #10516: the period IS the
# witness contract — every reader (warden lane table, telemetry, the watch
# supervisor, criticseat's seatLive) pgrep "THE FORGE on slot <slot>\.", so
# the critic prompt carries it exactly like the builder prompt does; without
# it seatLive never sees a live critic fire and the WAITING guard fails open.
CRIT=""
CRITSQUAD=""
cf="$LOG_DIR/critic-$SLOT"
if [[ -n "$(find "$cf" -maxdepth 0 -mmin -20 2>/dev/null)" ]]; then
    CRIT=$(head -1 "$cf" 2>/dev/null | tr -dc '0-9')
    CRITSQUAD=$(sed -n '2p' "$cf" 2>/dev/null | tr -dc 'a-z0-9-')
    rm -f "$cf"   # consumed — the next needed kick rewrites it
fi
if [[ -n "$CRIT" ]]; then
    echo "$(date): critic seat fire — judge PR #$CRIT (squad ${CRITSQUAD:-?})" >> "$LOG"
    PROMPT="You are THE FORGE on slot $SLOT. Wearing the CRITIC SEAT hat (#7941), this fire is a critic session for squad ${CRITSQUAD:-?}: judge PR #$CRIT and nothing else. Do NOT run the scripts/LANES.md ladder, do NOT claim, build or merge anything — the seat takes no build work from any squad. AGENTS.md is the law. Time-box 45 minutes."
    PROMPT="$PROMPT Seat procedure: (1) Read the PR and its slice issue (gh pr view $CRIT; the slice is its closing issue, a Closes/Fixes/Resolves #N in the body, or the trailing (#N) in the title), plus docs/forge/critic-brief.md — then name the ONE quality the slice was meant to improve, from the brief rubric: skater animation, board, camera, park, speed and momentum, tricks and combos, look, feedback effects. (2) NEVER judge your own work (#7941 item 6): if the slice issue newest FORGE/QA claim comment is this slot — FORGE ($SLOT): — do not judge; comment why on the PR and exit. (3) Fetch the branch (git fetch origin <branch>), find the merge base (git merge-base origin/main <head-sha>), and record BOTH sides with the recorder: node scripts/grindbaseline.mjs <merge-base-sha> /tmp/forge/critic/$SLOT/base and node scripts/grindbaseline.mjs <head-sha> /tmp/forge/critic/$SLOT/head — each records into <outdir>/<sha>/ and spawns plus stops its own dev server (never pass --port: an answering port may serve a different checkout). Pick --runs that exercise the target quality (runs: flat, rail, flip, ramp, line — e.g. tricks or animation: rail,flip; camera, park, look, momentum: line,flat; unsure: all five). If the slice's meta block carries a run: line (required at filing, #8294), that run goes into --runs FIRST — the judge composes its sheets from the named run alone, so it must be recorded on BOTH sides. If that named run is NOT in your checkout's RUNS table (scripts/grindbaseline.mjs — the slice's PR adds it, so main does not carry it yet at fire time, #9955), never record a fallback pair: a rider-axis slice judged on the standard runs reads SAME by construction (#9948's measured +1.682 m/s was forced to SAME). Worktree the PR head and record BOTH sides with ITS harness: git fetch origin pull/$CRIT/head && git worktree add --detach /tmp/forge/critic/$SLOT/prhead FETCH_HEAD && ln -s \"$HOME/Dev/retrogames/node_modules\" /tmp/forge/critic/$SLOT/prhead/node_modules — then run node /tmp/forge/critic/$SLOT/prhead/scripts/grindbaseline.mjs with the SAME <merge-base-sha> / <head-sha> targets and outdirs (the recording side must carry the named run; the target commit's game code is still what is recorded — the before side's ?rider= seats nothing at base and the standard rider pays the toll: that is the correct baseline). Remove the worktree when done: git -C \"$HOME/Dev/retrogames\" worktree remove --force /tmp/forge/critic/$SLOT/prhead. (4) Judge and post: node scripts/critic.mjs judge --before /tmp/forge/critic/$SLOT/base/<base-sha> --after /tmp/forge/critic/$SLOT/head/<head-sha> --target '<quality>' --strictness <the criticStrictness in scripts/squads/${CRITSQUAD}.json> --reference $HOME/Dev/forge-reference/grindcity/ --pr $CRIT --post --store ${CRITSQUAD}. The judge reads the slice itself with --pr (#7995, raised by #8294, relaxed by #8522): the slice's run: line names the run judged, and the bar is that nothing a player sees got WORSE — BETTER, SAME and \"can't tell\" all PASS with the critic's note attached (the critic advises, it does not block). A bug-labelled PR is judged at LOW (a fix is not a quality slice); a slice naming no run — or a run the recording does not carry — is JUDGED on the standard recorded runs at the low bar with a note on the verdict (filing still asks for the run; nothing is refused at the judge). The judge endpoint is the engine default and stays so: provider omlx, THIS machine oMLX, Qwen4-35B-A3B-oQ8e-mtp preferred — never set CRITIC_MODEL, never point the judge at an M5 provider (no memory headroom there, #7941 item 3). --store persists the verdict plus its sheets under $HOME/Dev/forge-squads/${CRITSQUAD}/verdicts/<headSha>/ and appends one scores.jsonl line carrying the seconds. (5) Report the seat wall-clock on the slice issue, comment starting FORGE ($SLOT): — the verdict, the recording seconds, the judging seconds, the call count (does one seat keep up with four lanes?). (6) Exit. The merge gate reads the posted marker and re-hashes the store record behind it — a bare CRITIC: PASS comment no longer opens a merge (#7995); on a third REJECT critic.mjs notes the count on the slice's closing issue — nothing parks on Jon (#8522 item 3; replaces #7941 item 5)."
    PROMPT="$PROMPT OUTPUT CAP (#6194, AGENTS rule 9 enforced): pipe any output that may be long through scripts/lib/outcap.mjs — never let a raw log, build dump or base64 blob into your context. Recordings live outside the repo; the reference set is FROZEN — never copy it into the repo or a PR. Stop any dev server you started with scripts/devstop.sh, never a pkill pattern."
fi

# target (#1258): the warden writes its assignment to /tmp/forge/target-<slot>
# right before kickstart; fresh (<20 min) means it belongs to THIS fire. A
# session takes it FIRST but still via forge-claim.sh — a stale assignment
# (another lane claimed it since) is refused there and the ladder takes over.
# #7941: a critic fire consumes the slot first — the verdict is time-sensitive,
# the target waits for the next tick.
TARGET=""
tf="$LOG_DIR/target-$SLOT"
if [[ -z "$CRIT" && -n "$(find "$tf" -maxdepth 0 -mmin -20 2>/dev/null)" ]]; then
    TARGET=$(head -1 "$tf" 2>/dev/null | tr -dc '0-9')
    rm -f "$tf"   # consumed — the next needed kick rewrites it
fi
if [[ -n "$TARGET" ]]; then
    echo "$(date): warden target #$TARGET for slot $SLOT" >> "$LOG"
    PROMPT="$PROMPT TARGET (#1258): the warden assigned issue #$TARGET to your slot — at the claim step take it first with scripts/forge-claim.sh $TARGET $SLOT; if that is REFUSED, run the normal ladder."
fi

# never-dry (#1615): the warden kicked THIS slot off an empty board. Fresh
# (<20 min) means it belongs to this fire; the file names the stage it saw
# ("Myst 3 weak"). The session still runs the ladder first — the board may
# have filled between the tick and this start, and since #7131 the ladder
# itself ends with the oldest unheld `bug` rung — and takes the never-dry
# rung of LANES.md (rung 6) only if that whole ladder claims nothing.
# #7294: when the file carries a SCOUT verdict instead (the written gap list
# is spent — every gap owned or held), the prompt is a SCOUTING session on
# the named game: play it as a player, write the next player-visible gaps,
# ship the top one. The ladder still runs first either way.
if [[ -z "$CRIT" && -z "$TARGET" ]]; then
    ndf="$LOG_DIR/neverdry-$SLOT"
    if [[ -n "$(find "$ndf" -maxdepth 0 -mmin -20 2>/dev/null)" ]]; then
        NDSTAGE=$(head -1 "$ndf" 2>/dev/null | tr -dc 'A-Za-z0-9 ._-')
        rm -f "$ndf"   # consumed — the next needed kick rewrites it
        if [[ "$NDSTAGE" == SQUADSCOUT* ]]; then
            SQUADSLUG="${NDSTAGE#SQUADSCOUT }"
            # #10461 fix 1: the squad's own-game scout. No FORGE_SCOUT export —
            # the scout's slices carry the squad label and squadgate rule 1 lets
            # a squad lane claim its own squad's issues unconditionally; the
            # #8464 exemption would only widen the fence, and fix 1 keeps this
            # lane ON the squad's work ahead of any other game.
            echo "$(date): squad-scout kick — squad: ${SQUADSLUG:-?}" >> "$LOG"
            PROMPT="$PROMPT SQUAD SCOUT (#10461): the squad \"$SQUADSLUG\"'s shelf is EMPTY — no open squad:$SQUADSLUG slice — and this lane is on that squad, so its next work is a scout of the squad's OWN game, ahead of any other game. Do NOT run the claim ladder first: squadgate fences this lane to the squad's shelf, and the shelf is dry — there is nothing to claim. Run a SCOUTING SESSION on the squad's game (find it in src/config/games.js; play it as a player would — attract, a full run on desktop AND at phone size) and hold it against the real reference set, in this order: (1) Jon's words on the goal issue — the squad store at ~/Dev/forge-squads/$SQUADSLUG/squad.json names it (goalIssue); read the issue; (2) the gap between the live game and the reference set — the sheets and feel clips shipped for this squad under ~/Dev/forge-reference/ (see its README for the naming), plus the bar in docs/ART.md; (3) the game README's own Honest-gaps list, LAST — an empty or stale list is not a veto and never ends the plan. Write what is FURTHEST from them as slices onto the squad's shelf — one slice per thing a player would notice, each with a quality (QUALITIES in scripts/lib/squadplan.mjs names them; the CLI refuses a wrong guess and lists them), an area and a run: node scripts/director.mjs slice --game $SQUADSLUG --lane $SLOT --quality <q> --area <code area> --run <run id> --title \"...\" --body-file <file you wrote the slice body to>. Areas must be unique across the squad's open slices (the invariants refuse two). \"Not manufactured\" means a player would visibly feel it AND it traces to one of the three sources — it does NOT need to have been written down already. Then claim the first slice you filed (scripts/forge-claim.sh — rule 1 lets a squad lane claim its own squad's issues) and BUILD it in this session, shipping it the normal way — it is game code, so it counts for AGENTS rule 4. Record the scout in scripts/scout-log.json keyed by the game's registry dir (last as an ISO date, found as a count, one-line note) and commit it with the PR. A scout that finds nothing player-visible records found: 0 in one line, says what it looked at, and stops — it never invents work."
        elif [[ "$NDSTAGE" == SCOUT* ]]; then
            SCOUTGAME="${NDSTAGE#SCOUT }"
            # #8507: the #8464 scout-claim exemption (squadgate.mjs) reads this
            # env var; without the export the squad fence REFUSES a fresh
            # scout-kick issue and the exemption is dead code in production.
            export FORGE_SCOUT=1
            echo "$(date): scout kick — target: ${SCOUTGAME:-?}" >> "$LOG"
            PROMPT="$PROMPT SCOUT (#7294): the board was empty when the warden ticked — every written gap on the shelf is owned or held, so the picker answered a scouting kick for $SCOUTGAME instead of NONE. Run the normal ladder first: if the board filled between the tick and this start, claim the ladder item and skip this. Otherwise run a SCOUTING SESSION on $SCOUTGAME (LANES.md rung 6): play it as a player would — attract, a full run on desktop AND at phone size — hold it against the original it is modelled on and the bar in docs/ART.md, and write what a player would notice is missing or wrong as new Honest-gaps bullets in the game's README (player-visible only: a missing mechanic, enemy, level, mode, weapon or rule from the original, a feel problem, a readability problem — not boot cards, load screens, wrappers, check plumbing or wording). Record the scout in scripts/scout-log.json keyed by the game's registry dir (an object with last as an ISO date, found as a count, and a one-line note) and commit it with the PR. Build the top gap in this same session and ship it the normal way — it is game code, so it counts for AGENTS rule 4. A scout that finds nothing player-visible records found: 0 in one line and stops — it never invents work."
        else
            echo "$(date): never-dry kick — weakest seen: ${NDSTAGE:-?}" >> "$LOG"
            PROMPT="$PROMPT NEVER-DRY (#1571/#1615, bottom rung #7131): the board was empty when the warden ticked (weakest stage it saw: ${NDSTAGE:-unknown}). Run the normal ladder first — since #7131 it ends with the oldest unheld \`bug\` rung: a lane-filed bug note is builder work, claimed with scripts/forge-claim.sh like any other item. Only if that whole ladder claims nothing, take the never-dry stage: file POLISH for that game, claim it, and ship one real gameplay fix — polish is the LAST resort now, not the second-to-last."
        fi
    fi
fi

# steer (#605): jalfern's `steer` label outranks `next` at the cycle boundary
# (warden step 4 already ranks it; this names it so the session claims it
# without re-deriving the order).
if [[ -z "$CRIT" && -z "$TARGET" ]] && [[ -f "$REPO/scripts/jonq.mjs" ]]; then
    STEER=$(node "$REPO/scripts/jonq.mjs" steer 2>/dev/null)
    if [[ -n "$STEER" ]]; then
        echo "$(date): steer $STEER — taking it ahead of the queue this session" >> "$LOG"
        PROMPT="$PROMPT STEER (#605): issue $STEER carries jalfern's steer label — at the claim step take it ahead of the normal queue order."
    fi
fi

# #601 red-main freeze + #6192 one owner: builders never fix main — the QA
# studio lane owns it. A freeze stops merging, not building (#5094): keep
# shipping games; only merges wait for green. (A critic fire merges nothing —
# the warning stays off its prompt.)
if [[ -z "$CRIT" ]] && [[ -x "$REPO/scripts/main-ok.sh" ]] && ! "$REPO/scripts/main-ok.sh" >/dev/null 2>&1; then
    echo "$(date): MAIN RED — nightly failed; slot keeps building (#6192: the studio owns red main)" >> "$LOG"
    PROMPT="$PROMPT WARNING (#601 merge freeze): main is red. Do NOT diagnose it, do NOT read the failing nightly run, do NOT re-run the failing check — the QA studio lane owns red main (#6192). Keep building your game; do not merge anything until main is green."
fi

# #8423: HARD CAP on builder sessions. "Time-box yourself to 3 hours" was
# only a sentence: the model has no clock, and on 2026-12-17 slot a ran 7 h
# 40 min on #8253 holding its item because nothing could stop it. The QA
# lanes have had a real watchdog since 2026-10-14 (QA_CAP_MIN, forge-qa.sh);
# builders get the same mechanism: scripts/lib/capwatch.mjs warns the session
# log at cap−15 min, then at the cap saves the worktree (commit+push, skipping
# a --mutant-frozen tree), releases the claim the session made (claim dead +
# the building label off — the item is back in the pool) and ends the session.
# FORGE_CAP_MIN overrides the 180 default. Merge = install (the keysync /
# portreap pattern): the lib rides origin/main, not the lagging tree;
# fail-open — a missing lib means no cap, exactly as before. Proven by
# `npm run forgecapcheck`; `forge status` flags any session past the cap.
CAP_MIN=${FORGE_CAP_MIN:-180}
CAPWATCH="$LOG_DIR/capwatch.mjs"
git -C "$REPO" show origin/main:scripts/lib/capwatch.mjs > "$CAPWATCH" 2>/dev/null \
    || cp "$REPO/scripts/lib/capwatch.mjs" "$CAPWATCH" 2>/dev/null || true

# --auto: headless runs cannot answer permission prompts (an auto-reject
# silently killed session #2 mid-build). opencode.json carries the guard
# rails (no force-push, no push to main, no ~/.ssh) around the autonomy.
# Background the session so callers (launchd, the warden) never block on a
# 3-hour build; the session's own lock dedupes the next fire.
# launchd KILLS backgrounded children when the job's script exits (macOS
# process tracking) — an 08:00-2026-10-10 corpse proved it: every session so
# far was started by the warden (a live parent), never by launchd itself.
# So: launchd must run opencode IN THE FOREGROUND (--foreground); the warden
# calls this script plain and gets the old non-blocking behaviour.
# The newest-log link moves only when a session really starts. The warden reads
# the linked log's `session exit=` tail as proof the lane's last session is done
# (slot_exited, #7575). Linked at the top of this script, every refused fire
# swapped that proof for a one-line stub, and the lane's own wrap comments then
# read as a live session for up to 90 min (2026-12-28..31).
ln -sf "$LOG" "$LAST_LINK"
# #13036: a new session invalidates the previous session's done-proof — the
# marker must never read as THIS session's wrap. The warden's kick path reads
# an exit=0 tail without a marker as "client detached, session may live on"
# and asks the session witnesses before refiring.
rm -f "$LOG_DIR/sessiondone-$SLOT"

if (( FG )); then
    echo "$(date): FOREGROUND session pid=$$ log=$LOG slot=$SLOT cap=${CAP_MIN}m" >> "$LOG"
    /opt/homebrew/bin/opencode run "${MODEL_ARGS[@]}" --auto "$PROMPT" >> "$LOG" 2>&1 &
    OC=$!
    # #11742: the fire lock — written at fire time, read by every kick path.
    printf '%s %s\n' "$OC" "$(date +%s)" > "$LOG_DIR/fire-$SLOT.pid.tmp" \
        && mv -f "$LOG_DIR/fire-$SLOT.pid.tmp" "$LOG_DIR/fire-$SLOT.pid" \
        && echo "$(date): fire lock <- pid $OC (#11742)" >> "$LOG"
    WD=""
    if [[ -s "$CAPWATCH" ]]; then
        node "$CAPWATCH" run --pid $OC --slot "$SLOT" --log "$LOG" --cap "$CAP_MIN" >> "$LOG" 2>&1 &
        WD=$!
    else
        echo "$(date): capwatch lib unavailable — no hard cap this session (#8423)" >> "$LOG"
    fi
    wait $OC; STATUS=$?
    # let the watchdog finish its cap work before the script exits: launchd
    # kills backgrounded children with the job, and the release comment must
    # land before that (the `session exit=` tail stays the log's last line —
    # slotlive's done-when discriminator reads its last 200 chars, #7575).
    [[ -n "$WD" ]] && wait $WD 2>/dev/null
    # #9642: the client can exit while its server-side session still works —
    # `session exit=` must not claim done while the slot's tap stream is still
    # moving (witnessed 2026-12-21: slot e logged exit=0 at 10:52Z, merged a PR
    # at 11:00Z, and the warden kicked it 11:12Z on the strength of that line).
    # Hold the line until the stream is quiet; cap 20 min = slotlive's own
    # patience (#8724), so a still-working session is never held past it.
    # merge = install (the capwatch pattern), fail-open: no lib / no stream ->
    # the line lands exactly as before. The hold also keeps THIS launchd job
    # alive, so the warden's kickstart is a no-op instead of a duplicate fire.
    QUIESCE="$LOG_DIR/quiesce.mjs"
    git -C "$REPO" show origin/main:scripts/lib/quiesce.mjs > "$QUIESCE" 2>/dev/null \
        || cp "$REPO/scripts/lib/quiesce.mjs" "$QUIESCE" 2>/dev/null || true
    case "$SLOT" in
        a) QSTREAM="$LOG_DIR/stream-builder.log" ;;
        *) QSTREAM="$LOG_DIR/stream-builder$SLOT.log" ;;
    esac
    if [[ -s "$QUIESCE" && -e "$QSTREAM" ]]; then
        node "$QUIESCE" --stream "$QSTREAM" --grace 90 --cap 1800 >/dev/null 2>&1
        QRC=$?
        echo "$(date): exit hold rc=$QRC (#9642)" >> "$LOG"
    fi
    echo "$(date): session exit=$STATUS" >> "$LOG"
    exit $STATUS
fi

nohup /opt/homebrew/bin/opencode run "${MODEL_ARGS[@]}" --auto "$PROMPT" >> "$LOG" 2>&1 &
BG=$!
STATUS=0
echo "$(date): kicked forge session pid=$BG log=$LOG slot=$SLOT cap=${CAP_MIN}m" >> "$LOG"
# #11742: the fire lock — written at fire time, read by every kick path.
printf '%s %s\n' "$BG" "$(date +%s)" > "$LOG_DIR/fire-$SLOT.pid.tmp" \
    && mv -f "$LOG_DIR/fire-$SLOT.pid.tmp" "$LOG_DIR/fire-$SLOT.pid" \
    && echo "$(date): fire lock <- pid $BG (#11742)" >> "$LOG"
if [[ -s "$CAPWATCH" ]]; then
    # orphaned with the session (the warden's fire is a live parent; launchd
    # only reaps children of jobs IT started, and those take --foreground)
    nohup node "$CAPWATCH" run --pid $BG --slot "$SLOT" --log "$LOG" --cap "$CAP_MIN" >> "$LOG" 2>&1 &
fi

{
    echo "=== forge $STAMP exit=$STATUS ==="
    git -C "$REPO" log --oneline -1 origin/main 2>/dev/null
    gh issue list --repo jalfern/retrogames --label game-queue --json number,title --jq '.[] | "queued #\(.number) \(.title)"' 2>/dev/null
} >> "$LOG"

# prune to the newest 50 runs (each slot); nonomatch: a slot with no logs yet (c, d, e) must not abort the script
setopt nonomatch
ls -t "$LOG_DIR"/2*.log 2>/dev/null | tail -n +51 | xargs rm -f 2>/dev/null
ls -t "$LOG_DIR"/forge-b2*.log 2>/dev/null | tail -n +51 | xargs rm -f 2>/dev/null
ls -t "$LOG_DIR"/forge-c2*.log 2>/dev/null | tail -n +51 | xargs rm -f 2>/dev/null
ls -t "$LOG_DIR"/forge-d2*.log 2>/dev/null | tail -n +51 | xargs rm -f 2>/dev/null
ls -t "$LOG_DIR"/forge-e2*.log 2>/dev/null | tail -n +51 | xargs rm -f 2>/dev/null
exit $STATUS
