#!/bin/zsh
# The QA MASTER driver — one session = one feedback item, lane parallel to
# the forge. Every session runs here on the Studio; the node named is where
# its model runs.
#
#   forge-qa.sh [--foreground] [mini|mini2|mbp|studio|builder|gpu3090]      (default: mini)
#
#   mini    — Mac mini, omlxmini via the :18000 tunnel  (launchd: com.jalfern.forge-qa)
#   mini2   — the mini's SECOND QA slot (#2280): same model stream, its own
#             session identity, port, tap and launchd job  (launchd: com.jalfern.forge-qa-mini2)
#   mbp     — MacBook Pro, omlxmbp via the :18001 tunnel (launchd: com.jalfern.forge-qa-mbp).
#             PARKED 2026-10-19: the warden no longer kicks it. Re-enable in warden.sh step 5.
#   studio  — the Studio's own model on :8000, a second stream beside the builder
#             (launchd: com.jalfern.forge-qa-studio, kicked by the warden)
#   builder — the Studio's model again, in the BUILDER's slot: the warden kicks it
#             only when no game is queued or building. A game that arrives waits
#             for this one item to finish, then builds (forge.sh and warden step 4
#             both skip while it runs). (launchd: com.jalfern.forge-qa-builder)
#   gpu3090 — the 3090 box (jonubuntubox) via the :18091 tunnel, idle-time only
#             (#4821): its gate answers 503 "3090 busy" whenever training holds the
#             GPU, and this script refuses to start a session then. The warden kicks
#             it like any QA lane, but the planner never counts it as capacity —
#             it may vanish mid-session.  (launchd: com.jalfern.forge-qa-3090)
#
# A lane's identity is its node name in the prompt ("QA MASTER on node <node>."),
# so "is this lane busy?" is a pgrep on that, and lanes never block each other.
# (The model string no longer works for that: studio and builder share one.)
# Each lane gets its own dev-server port (DEV_PORT, read by every browser
# script) so two sessions never screenshot each other's server. 5173 stays
# the forge lane's.
#
# Logs: /tmp/forge/qa-<tag><stamp>.log (newest: last-qa.log, last-qa-<node>.log)

set -u
FG=0; NODE=mini
for a in "$@"; do
    case "$a" in
        --foreground) FG=1 ;;
        mini|mini2|mbp|studio|builder|gpu3090) NODE=$a ;;
    esac
done

REPO="$HOME/Dev/retrogames"
STUDIO_MODEL=$(jq -r '.model' "$REPO/opencode.json" 2>/dev/null)
EXTRA=""
case "$NODE" in
    # 2026-11-22 (Jon): both mini slots on Inkling 2 Mini oQ4e, on oMLX 0.8.3. Same-load test on the mini
    # (2 sessions x ~27-60K): 2/2 sessions, peak 48.6 GB, no memory pressure; first token 5-20 s vs 35-42 s
    # for 27B oQ4e; 27B oQ8e could not hold 2 streams at all. (The 2026-11-21 trial failed on oMLX 0.8.2
    # from KV memory, fixed in 0.8.3.) Judge on session length vs the 27B history. Roll back: put a 27B
    # model string back on both lines. Record: ~/Dev/infra/omlx/UPGRADES.md on the studio.
    # 2026-12-05 (Jon): both mini slots move to Qwen4-35B-A3B oQ4e (33 GB; Inkling and Qwen4 don't both fit in
    # 64 GB). Studio QA trial 12-04/05: ~60 tok/s in lane work vs Flash-Next ~42, 9/9 clean sessions overnight.
    # Context capped at 96K for the mini's memory (opencode.json). While no lane runs Inkling, `reimagine` and
    # plain `demo` issues wait. Roll back: put "omlxmini/Inkling-2-Mini-oQ4e-mtp" back on both lines.
    # 2026-12-06 (Jon): keep a second model's point of view on taste: slot mini goes back to Inkling, mini2 stays
    # on Qwen4. Both fit side by side with Qwen4's PLE offload on (Qwen4 ~22 GB + Inkling ~16 GB of 64 GB).
    # This slot again takes `reimagine` and plain `demo` issues (the Inkling rules below).
    # 2026-12-13 (Jon, #7254): Inkling out for now — the mini slot goes back to Qwen4-35B-A3B oQ4e, so every
    # lane runs the same model before "every lane takes all work" (#5094) lands. The second model's point of
    # view on taste is suspended, not dropped. studio-infra caps the mini's Qwen4 entry at 256K (was 96K) and
    # turns its PLE SSD offload off right after this merges — the offload only existed to fit beside Inkling.
    # With no lane on Inkling, `reimagine` and plain `demo` routing opens to every lane (the EXTRA text below).
    # Roll back: put "omlxmini/Inkling-2-Mini-oQ4e-mtp" back on the mini line.
    mini)    MODEL="omlxmini/Qwen4-35B-A3B-oQ4e-mtp"; PORT=18000; TAG="";         DEV=5174 ;;
    mini2)   MODEL="omlxmini/Qwen4-35B-A3B-oQ4e-mtp"; PORT=18000; TAG="mini2-";   DEV=5179
             # #2280: the mini's second QA slot — same model stream as mini (Jon
             # accepted shared inference for the two; back off to one slot in
             # warden.sh step 5 if it does not pay).
             EXTRA=" You are QA slot mini2: the mini's model stream is shared with the mini lane, so keep prompts and contexts lean." ;;
    mbp)     MODEL="omlxmbp/Qwen3.8-27B-oQ4e-mtp";  PORT=18001; TAG="mbp-";     DEV=5175
             # The MBP is slow, so it never drives a browser.
             EXTRA=" Node checks only: never run browser suites (*play scripts, npm run verify, shot.mjs). So pick only an item you can finish and verify with Node checks in one session; skip items that need screenshots or a browser, or touch many games, and leave those to the other nodes." ;;
    # 2026-12-04 (Jon): one-lane Qwen4 trial on the studio QA lane (oMLX 0.8.5, Trust Remote Code on for this model).
    # Clean bench vs Flash-Next (MTP off, as the other lanes run it): single-stream decode 98 vs 74 tok/s at 8-32K,
    # 120 vs 74 at 32-64K. Judge on the Desk (PRs per model-hour, CI first-try pass), not tok/s.
    # Roll back: MODEL="$STUDIO_MODEL". Record: ~/Dev/infra/omlx/UPGRADES.md on the studio.
    studio)  MODEL="omlx/Qwen4-35B-A3B-oQ4e-mtp"; PORT=8000; TAG="studio-";  DEV=5176 ;;
    builder) MODEL="$STUDIO_MODEL"; PORT=8000; TAG="builder-"; DEV=5177
             EXTRA=" You are in the builder's slot because no game is queued: do this one item, then exit." ;;
    # #4821: the 3090 (jonubuntubox) as an idle-time QA node. OpenCode provider
    # `gpu3090` talks to the box's gate (:18091 tunnel -> :8091), which answers
    # 503 "3090 busy" while training holds the GPU — see the strict gate below.
    # DEV is NOT the 5178 the issue suggests: slot b pins it (forge.sh, and the
    # warden's kick_slot witness reads a driven :5178 as "slot b is live", which
    # would starve the builder every time this lane drives a browser). 5180 is
    # the first port no lane or check owns.
    # 2026-12-05 (Jon): the 3090 lane runs Qwen4-35B-A3B (Unsloth UD-IQ4_XS) on llama.cpp instead of ollama's Qwen3.8 27B.
    # Same box: decode 99-108 vs 51-66 tok/s, prefill ~3.5K vs ~1.5K tok/s, 64K context fits (21.5 GB). Server: user
    # service qwen4-lane behind the same gate (~/Dev/infra/forge-gpu). Roll back: MODEL="gpu3090/qwen3.8-27b-lane" and
    # 40K in EXTRA, then on the box `systemctl --user disable --now qwen4-lane` and GATE_UPSTREAM=http://127.0.0.1:11434.
    gpu3090) MODEL="gpu3090/qwen4-35b-a3b-lane"; PORT=18091; TAG="gpu3090-"; DEV=5180
             EXTRA=" Node gpu3090: the 3090 box, idle-time only — training always wins the GPU. Your model's context is 64K, so keep reads lean (AGENTS rule 9): grep before reading, ranges over whole files, tail long output. Pick only an item you can finish in one short session. If the model server answers 503 \"3090 busy\", the GPU has been claimed: rewrite STATE.md honestly and exit cleanly right away — never retry the model or churn the issue." ;;
esac
# Jon 2026-11-23: the WORK a QA lane takes follows its MODEL, not its node. Every QA lane
# (not the builder spill slot, not the browserless mbp) gets the art & fidelity rung when its
# queue is dry (LANES.md rung 7); `reimagine` issues went to the lane running Inkling — #7254
# (Jon 2026-12-13) pulls Inkling for now, so that routing is open to every lane (text below).
case "$NODE" in builder|mbp) ;; *)
    ART=" When the ladder leaves you nothing (no feedback, no queue item, idle-kick NONE), do one art & fidelity pass per LANES.md rung 7 instead of stopping: screenshot, critique against docs/ART.md, fix the top gap, re-screenshot. All art stays original; never copy or move closer to an original game's sprites or characters."
    # #7254 (Jon 2026-12-13): no lane runs Inkling any more, so the e″ rule 0/0b routing
    # is open to every QA lane — the second model's point of view is suspended, not dropped.
    # A `node:<node>`-labelled demo issue stays that node's model trial (Jon, 2026-12-04).
    EXTRA="$EXTRA$ART e″ rule 0 is open to every lane (no lane runs Inkling, #7254): an open \`reimagine\` issue is yours to claim and comes first. Rule 0b too: an open \`demo\` issue is yours to claim per docs/DEMO-BRIEF.md — except one carrying a \`node:\` label: that is that node's model trial, only its lane claims it." ;;
esac
export DEV_PORT=$DEV
EXTRA="$EXTRA Your dev server port is $DEV: start yours with \`npm run dev -- --port $DEV --strictPort\` (DEV_PORT=$DEV is set; the browser scripts read it, and shot.mjs takes --url). Never use or stop the server on 5173 or any other lane's port. Stop your dev server ONLY with \`scripts/devstop.sh\` (kills by port); never \`pkill -f\` a pattern — lane prompts contain \"npm run dev\", so a pattern kill ends the lanes themselves."

# #6194: AGENTS rule 9, enforced by the harness instead of lane discipline —
# a single base64/minified line must never reach a lane's model context
# (#6191). The lane prompt points at scripts/lib/outcap.mjs; the FULL output
# stays on disk under FORGE_OUTCAP_DIR for when a lane really needs it.
export FORGE_OUTCAP_DIR="${FORGE_OUTCAP_DIR:-/tmp/forge/outcap}"
EXTRA="$EXTRA OUTPUT CAP (#6194, AGENTS rule 9 enforced): pipe any output that may be long through \`scripts/lib/outcap.mjs\` (\`cmd | scripts/lib/outcap.mjs\`, or \`scripts/lib/outcap.mjs -- cmd\`): single lines over 2000 chars are capped (\`…[N chars cut]\`), base64/minified lines (500+ chars) become a one-line marker, and the FULL output is kept under $FORGE_OUTCAP_DIR — the marker names the path. Never let a raw log, build dump or base64 blob into your context."

LOG_DIR="/tmp/forge"
mkdir -p "$LOG_DIR"
STAMP=$(date +%Y%m%d-%H%M%S)
LOG="$LOG_DIR/qa-$TAG$STAMP.log"
LAST_LINK="$LOG_DIR/last-qa${TAG:+-${TAG%-}}.log"
# Prune up-front, not at the tail: the early exits below (halt, unreachable,
# #4821 gpu3090 gate) never reach the tail, and the 3090 lane self-ticks every
# 15 min while training holds the GPU — a tail prune would let dead logs pile up
# ~96/day on busy days. Same pattern, same keep-26 rule, every path runs it.
ls -t "$LOG_DIR"/qa-${TAG}2*.log 2>/dev/null | tail -n +26 | xargs rm -f 2>/dev/null

if pgrep -f "opencode run.*QA MASTER on node $NODE\\." >/dev/null; then
    echo "$(date): a QA session on $NODE is already running, skipping" >> "$LOG"
    exit 0
fi

# #11742: the fire lock — the launcher's own PID record, the layer a pattern
# match cannot miss. On 2026-12-27 THIS gate (pgrep) missed a live fire A
# 24 min into its session, and the warden's identical pattern missed it too:
# the duplicate fire ran merge machinery inside the first fire's worktree.
# The lock is written at fire time (`<pid> <epoch>` of the session just
# launched) and self-validates at every read (pid alive + its command line
# still carries this node's marker + age within the cap) — no reaper, and a
# dead or reused pid reads FREE. Merge = install (the slotlive pattern),
# fail-open: no lib = no gate, exactly as before.
FLK="$LOG_DIR/firelock.mjs"
git -C "$REPO" show origin/main:scripts/lib/firelock.mjs > "$FLK" 2>/dev/null \
    || cp "$REPO/scripts/lib/firelock.mjs" "$FLK" 2>/dev/null || true
if [[ -s "$FLK" ]] && [[ "$(node "$FLK" --file "$LOG_DIR/fire-qa-$NODE.pid" --marker "QA MASTER on node $NODE." 2>/dev/null | tail -1)" == BUSY* ]]; then
    echo "$(date): fire lock — a QA session on $NODE is alive (pid record), skipping (#11742)" >> "$LOG"
    exit 0
fi

# #12105: the SESSION witness — a dead CLI pid does not mean a dead session.
# The lock above tracks the pid; the #12105 shape (slot e, 2026-12-27) is a
# client that exits STATUS=0 while its server-side session still works — a
# pending background shell (forge-merge waiting on CI), a resumed turn — and
# every pid-shaped witness went dark with it, so the never-dry kick re-fired
# onto a live session. The opencode store is the source of truth: this lock's
# fire is identified by the lane marker + the lock's epoch, and the fire is
# skipped while that session is alive (dormant-resumable inside the cap is NOT
# dead). Merge = install, fail-open: no lib / no store / no match = no gate,
# exactly the pre-#12105 behavior.
SLK="$LOG_DIR/sessionlive.mjs"
git -C "$REPO" show origin/main:scripts/lib/sessionlive.mjs > "$SLK" 2>/dev/null \
    || cp "$REPO/scripts/lib/sessionlive.mjs" "$SLK" 2>/dev/null || true
if [[ -s "$SLK" && -f "$LOG_DIR/fire-qa-$NODE.pid" ]]; then
    FPOCH=$(awk '{print $2}' "$LOG_DIR/fire-qa-$NODE.pid" 2>/dev/null)
    if [[ -n "$FPOCH" && "$(node "$SLK" --marker "QA MASTER on node $NODE." --epoch "$FPOCH" 2>/dev/null)" == LIVE* ]]; then
        echo "$(date): session lock — a QA session on $NODE is alive past its client (store witness), skipping (#12105)" >> "$LOG"
        exit 0
    fi
fi

cd "$REPO" || exit 1

# #907 backstop: a killed session can orphan headless Chrome under launchd.
# #1266: lane-scoped by this node's DEV_PORT ($DEV) — two QA sessions that
# start while the other's browser is live no longer reap each other's Chrome;
# the second sweep only ever hits legacy unsuffixed dirs. Never a normal Chrome.
pkill -u "$(id -u)" -f "user-data-dir=/tmp/forge/p$DEV/" 2>/dev/null || true
pkill -u "$(id -u)" -f "user-data-dir=/tmp/forge/[^/]*-profile" 2>/dev/null || true

# #1622: session-start screenshot smoke (~1 s) — the verdict rides the pulse
# (`shots=ok(mode)` / `shots=broken(reason)`); reported, never fatal.
echo "$(date): chromesmoke: $(node "$REPO/scripts/chromesmoke.mjs" 2>&1 | tail -1)" >> "$LOG"

# halt (#605): Jon froze the lanes — no QA node starts a new session either.
# (A session already running finishes its current step, reports, and exits;
# the warden refuses to kick while the label is open.)
if [[ -f "$REPO/scripts/jonq.mjs" ]] && [[ "$(node "$REPO/scripts/jonq.mjs" halt 2>/dev/null)" == yes ]]; then
    echo "$(date): halt label open — $NODE QA stays asleep until Jon lifts it" >> "$LOG"
    exit 0
fi

# #8348: test window — this node's machine has left the lanes for a fixed
# window to try a model, setting or version. The warden skips the lane too;
# this gate keeps launchd's own timer from starting a session onto a machine
# under experiment. Fail-open: no state file / no jq -> nobody is out, launch
# as usual (the #7524 shape: a broken reader never blocks a launch).
TWSTATE="/tmp/forge/testwindows-state.json"
if [[ -s "$TWSTATE" ]] && command -v jq >/dev/null 2>&1 \
   && jq -e --arg l "$NODE" '[(.windows[]? | select(.phase == "draining" or .phase == "active") | (.outLanes // [])[])] | index($l) != null' "$TWSTATE" >/dev/null 2>&1; then
    echo "$(date): test window — $NODE's machine is out; skipping (#8348)" >> "$LOG"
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
        echo "$(date): name lookups are dead in this shell ($NODE) — exiting cleanly, no proxy workaround (#7524)" >> "$LOG"
        exit 0
    elif (( DNSRC != 0 )); then
        echo "$(date): dnscheck tool error (rc=$DNSRC) — fail-open, launching anyway (#7524)" >> "$LOG"
    fi
fi

# If this lane's model server is down, SKIP; the warden retries later.
# (studio and builder deliberately share the builder's model: a second
# stream batches with the first, and a session spends much of its time in
# builds, browsers and CI rather than inference. Jon, 2026-10-19.)
if ! curl -s -m 3 "http://127.0.0.1:$PORT/v1/models" >/dev/null 2>&1; then
    echo "$(date): $NODE unreachable on :$PORT, skipping QA this run " >> "$LOG"
    exit 0
fi

# #4821 strict gate (gpu3090 only): reachability is not enough for the 3090 —
# its GPU gate forwards when idle and answers 503 "3090 busy" when training
# holds the card; both are reachable. Require a 200 on /v1/models or exit
# before the session exists: no session, no issue churn, training has the GPU.
if [[ "$NODE" == gpu3090 ]]; then
    GATE_CODE=$(curl -s -o /dev/null -m 5 -w '%{http_code}' "http://127.0.0.1:$PORT/v1/models" 2>/dev/null)
    if [[ "$GATE_CODE" != 200 ]]; then
        echo "$(date): 3090 gate closed (HTTP $GATE_CODE on :$PORT) — training has the GPU, gpu3090 QA stays asleep" >> "$LOG"
        exit 0
    fi
fi

# #8473: scratch discipline — this session's scratch lives ONLY under
# $LOG_DIR/scratch/<node>/<stamp>/, and FORGE_SCRATCH names it for the session
# and any tool it runs. Created after every skip gate above, so a skipped fire
# leaves no folder behind. The warden prunes old folders daily
# (scripts/lib/scratch-prune.mjs); scripts/scratchprunecheck.mjs proves it.
SCRATCH="$LOG_DIR/scratch/$NODE/$STAMP"
mkdir -p "$SCRATCH"
export FORGE_SCRATCH="$SCRATCH"

# #1614 oMLX key rotation: tap providers hold their own copy of the key; a
# rotated source makes them stale and kills the session at the first request.
# Re-sync before the model routing below (merge = install: the lib comes from
# origin/main). The Mini/MBP providers have their OWN key and are never
# touched; the summary names providers only, never a key value. Fail-open.
KEYSYNC="$LOG_DIR/keysync.mjs"
git -C "$REPO" show origin/main:scripts/lib/keysync.mjs > "$KEYSYNC" 2>/dev/null \
    || cp "$REPO/scripts/lib/keysync.mjs" "$KEYSYNC" 2>/dev/null || true
[[ -s "$KEYSYNC" ]] && node "$KEYSYNC" sync "$HOME/.config/opencode/opencode.json" >> "$LOG" 2>&1

PROMPT="You are THE QA MASTER on node $NODE. Open scripts/LANES.md and execute its session procedure exactly, end to end, without asking questions. AGENTS.md is the law. Time-box yourself to 60 minutes.$EXTRA"

# TAP (#1268 studio, #1356 mini, #2280 mini2): lanes with their own model stream get their
# own live stream, like the builders' :8010 tap. Merge = install, warden's
# slot-b pattern: the job plist comes from origin/main (never the lagging
# working tree), and the provider is cloned from a provider with only the port
# changed (no secret in the repo — mini's key differs from the Studio's, so
# mini clones from omlxmini, studio from omlxtap).
# Fail-open everywhere: no job, no tap, no provider -> the session talks to
# its model direct, exactly forge.sh's behaviour.
MODEL_ARGS=(--model "$MODEL")
TAPPORT=""
if [[ "$NODE" == studio ]]; then
    JOB=com.jalfern.tap-studio; TAPPROV=omlxtapstudio; TAPPORT=8011; SRC_PROV=omlxtap
elif [[ "$NODE" == mini ]]; then
    JOB=com.jalfern.tap-mini; TAPPROV=omlxtapmini; TAPPORT=8013; SRC_PROV=omlxmini
elif [[ "$NODE" == mini2 ]]; then
    # #2280: own tap, same upstream (:18000) — the two mini lanes get separate
    # stream logs so watch's LIVE panes never mix their generations.
    JOB=com.jalfern.tap-mini2; TAPPROV=omlxtapmini2; TAPPORT=8014; SRC_PROV=omlxmini
elif [[ "$NODE" == gpu3090 ]]; then
    # #4821: own tap on the tunnel (:18091). The gate's 503 "3090 busy" rides
    # through verbatim (tap.mjs forwards upstream status), so the session sees
    # exactly what a direct call would. gpu3090 holds its own key — keysync's
    # allow-list never touches it (the omlxtapmini2 precedent).
    JOB=com.jalfern.tap-gpu3090; TAPPROV=gpu3090tap; TAPPORT=8015; SRC_PROV=gpu3090
fi
if [[ -n "$TAPPORT" ]]; then
    LA="$HOME/Library/LaunchAgents/$JOB.plist"
    if ! launchctl print "gui/$(id -u)/$JOB" >/dev/null 2>&1; then
        mkdir -p "$HOME/Library/LaunchAgents"
        if { [[ -f "$LA" ]] || git -C "$REPO" show "origin/main:scripts/$JOB.plist" > "$LA" 2>/dev/null; } \
           && launchctl bootstrap "gui/$(id -u)" "$LA" >/dev/null 2>&1; then
            echo "$(date): bootstrapped $JOB" >> "$LOG"
        fi
    fi
    OCFG="$HOME/.config/opencode/opencode.json"
    if jq -e ".provider.$SRC_PROV" "$OCFG" >/dev/null 2>&1 && ! jq -e ".provider.$TAPPROV" "$OCFG" >/dev/null 2>&1; then
        T=$(mktemp) && jq ".provider.$TAPPROV = (.provider.$SRC_PROV | .options.baseURL = \"http://127.0.0.1:$TAPPORT/v1\")" "$OCFG" > "$T" \
            && mv "$T" "$OCFG" || rm -f "$T"
    fi
    for i in 1 2 3; do
        TAP_CODE=$(curl -s -o /dev/null -m 2 -w '%{http_code}' "http://127.0.0.1:$TAPPORT/v1/models")
        [[ "$TAP_CODE" != 000 && "$TAP_CODE" != 502 ]] && break
        sleep 1
    done
    if [[ "$TAP_CODE" != 000 && "$TAP_CODE" != 502 ]] \
       && jq -e ".provider.$TAPPROV" "$OCFG" >/dev/null 2>&1; then
        MODEL_ARGS=(--model "$TAPPROV/${MODEL#*/}")
    fi
fi
echo "$(date): model route: ${MODEL_ARGS[*]}" >> "$LOG"

# #601 red-main freeze + #6192 one owner: main red means the QA studio lane
# owns the fix. No lane but the owner re-runs the failing check — a freeze
# stops merging, not building (#5094). The warden files the `red-main` issue
# and hands it to the next free QA lane when the studio is down >60 min.
if [[ -x "$REPO/scripts/main-ok.sh" ]] && ! "$REPO/scripts/main-ok.sh" >/dev/null 2>&1; then
    if [[ "$NODE" == studio ]]; then
        echo "$(date): MAIN RED — nightly failed; studio session opens as the red-main owner (#6192)" >> "$LOG"
        PROMPT="$PROMPT WARNING (#601 merge freeze, #6192 one owner): scripts/main-ok.sh says main is red or unreadable. An open \`red-main\` issue is your FIRST pick, ahead of feedback: the QA studio lane owns the diagnosis and the fix (LANES.md rung 2, a0b). Runbook: \`scripts/redmain-verify.sh\` (#6271) + docs/HARNESS.md \"Clearing a red main\". Do not merge anything else until main is green."
    else
        echo "$(date): MAIN RED — nightly failed; $NODE keeps its own item (#6192: the studio owns red main)" >> "$LOG"
        PROMPT="$PROMPT WARNING (#601 merge freeze): main is red. The QA studio lane owns the fix (#6192) — do NOT open the failing nightly run, do NOT re-run the failing check, do not merge anything until main is green. Keep working your own item: a freeze stops merging, not building (#5094). The one exception: a \`WARDEN: red-main handoff\` comment naming your node makes that issue yours (LANES.md rung 2, a0b)."
    fi
fi

# launchd KILLS backgrounded children when the job's script exits (macOS
# process tracking) — an 08:00-2026-10-10 corpse proved it: every session so
# far was started by the warden (a live parent), never by launchd itself.
# So: launchd must run opencode IN THE FOREGROUND (--foreground); the warden
# calls this script plain and gets the old non-blocking behaviour.
#
# HARD CAP. "Time-box yourself to 60 minutes" is only a sentence: the model
# has no clock, and on 2026-10-14 an MBP session ran 2 h without pushing. So a
# plain watchdog stops the session at QA_CAP_MIN (default 75) minutes, and it
# SAVES FIRST, because the model cannot be trusted to have pushed: it finds
# this node's claimed item (its newest claim comment is "QA (<node>): claimed"),
# commits everything in that item's worktree, pushes the qa/ branch, posts
# "QA (<node>): checkpoint", and only then kills. The next session resumes the
# branch (LANES.md), so a cap costs minutes, not the hour.
# 2026-11-22 (Jon): the mini slots run Inkling 2 Mini at ~11-17 tok/s with both streams busy; their
# first session hit the 75-min cap mid-item. Mini default 120; QA_CAP_MIN still overrides.
case "$NODE" in mini|mini2) CAP_DEFAULT=120 ;; *) CAP_DEFAULT=75 ;; esac
CAP_MIN=${QA_CAP_MIN:-$CAP_DEFAULT}
SLUG=jalfern/retrogames
save_checkpoint() {
    # WHICH worktree: the one this session's own log says it worked in. The
    # log records every file it read or edited by absolute path, and agents
    # name worktrees by slug (retrogames-qa-digdug), not by issue number, so
    # the path is the only reliable link (on 2026-10-15 a path-by-number lookup
    # found nothing, saved nothing, and the MBP redid #227 from scratch twice).
    local wt br n
    # #7088: worktrees moved under ~/Dev/forge-worktrees/; keep matching the
    # old ~/Dev/retrogames-qa-* location until those trees drain. The optional
    # group matches both; tail -1 takes the newest path named in the log.
    wt=$(grep -oE "$HOME/Dev/(forge-worktrees/)?retrogames-qa-[^/ \"']*" "$LOG" 2>/dev/null | tail -1)
    if [[ -z "$wt" || ! -d "$wt" ]]; then echo "$(date): no worktree in this session's log; nothing to save" >> "$LOG"; return; fi
    br=$(git -C "$wt" branch --show-current)
    [[ "$br" == qa/* ]] || { echo "$(date): $wt is on '$br', not a qa/ branch; not saving" >> "$LOG"; return; }
    git -C "$wt" add -A >/dev/null 2>&1
    git -C "$wt" commit -qm "QA ($NODE): WIP checkpoint at the ${CAP_MIN}-minute hard cap" >/dev/null 2>&1
    git -C "$wt" push -q -u origin HEAD >/dev/null 2>&1 || { echo "$(date): push of $br failed" >> "$LOG"; return; }
    echo "$(date): saved $wt to $br" >> "$LOG"
    # the checkpoint comment goes on this node's claimed item, when there is one
    for n in $(gh api "repos/$SLUG/issues?state=open&labels=building-qa&per_page=50" --jq '.[].number' 2>/dev/null); do
        gh api "repos/$SLUG/issues/$n/comments?per_page=100" \
            --jq '[.[] | select(.body | startswith("QA (")) | select(.body | contains("): claimed"))] | last | .body // ""' \
            2>/dev/null | grep -q "^QA ($NODE): claimed" || continue
        gh api "repos/$SLUG/issues/$n/comments" --silent -f body="QA ($NODE): checkpoint. The ${CAP_MIN}-minute hard cap stopped the session; its worktree is pushed to $br (unverified WIP). The next session resumes from it."
        break
    done
}
# The newest-log link moves only when a session really starts. The warden reads
# the linked log's `session exit=` tail as proof the lane's last session is done
# (slot_exited, #7575). Linked at the top of this script, every refused fire
# swapped that proof for a one-line stub, and the lane's own wrap comments then
# read as a live session for up to 90 min (2026-12-28..31).
ln -sf "$LOG" "$LAST_LINK"
# #13036: a new session invalidates the previous session's done-proof — the
# marker must never read as THIS session's wrap (see forge.sh's twin).
rm -f "$LOG_DIR/sessiondone-$NODE"

if (( FG )); then
    echo "$(date): FOREGROUND $NODE session pid=$$ log=$LOG cap=${CAP_MIN}m" >> "$LOG"
    /opt/homebrew/bin/opencode run "${MODEL_ARGS[@]}" --auto "$PROMPT" >> "$LOG" 2>&1 &
    OC=$!
    # #11742: the fire lock — written at fire time, read by every kick path.
    printf '%s %s\n' "$OC" "$(date +%s)" > "$LOG_DIR/fire-qa-$NODE.pid.tmp" \
        && mv -f "$LOG_DIR/fire-qa-$NODE.pid.tmp" "$LOG_DIR/fire-qa-$NODE.pid" \
        && echo "$(date): fire lock <- pid $OC (#11742)" >> "$LOG"
    ( sleep $(( CAP_MIN * 60 )); kill -0 $OC 2>/dev/null || exit 0
      echo "$(date): HARD CAP ${CAP_MIN}m: saving, then stopping the session" >> "$LOG"
      # #13036: the cap ends the lane by decree — stamp the done-marker so the
      # warden's kick path reads the exit tail as a provable death (the kill
      # exits nonzero anyway; the stamp makes the decree explicit). Fail-open.
      printf '%s %s\n' "$(date +%s)" "$NODE" > "$LOG_DIR/sessiondone-$NODE.tmp" \
          && mv -f "$LOG_DIR/sessiondone-$NODE.tmp" "$LOG_DIR/sessiondone-$NODE"
      save_checkpoint; kill $OC ) &
    WD=$!
    wait $OC; STATUS=$?
    kill $WD 2>/dev/null
    # #9642: same hold as forge.sh — the client can exit while the server-side
    # session still works; `session exit=` waits for this node's tap stream to
    # go quiet (cap 20 min = slotlive's patience, #8724). merge = install,
    # fail-open: no lib / no stream (builder, mbp have no tap) -> as before.
    QUIESCE="$LOG_DIR/quiesce.mjs"
    git -C "$REPO" show origin/main:scripts/lib/quiesce.mjs > "$QUIESCE" 2>/dev/null \
        || cp "$REPO/scripts/lib/quiesce.mjs" "$QUIESCE" 2>/dev/null || true
    case "$NODE" in
        mini|mini2|studio|gpu3090) QSTREAM="$LOG_DIR/stream-$NODE.log" ;;
        *) QSTREAM="" ;;
    esac
    if [[ -s "$QUIESCE" && -n "$QSTREAM" && -e "$QSTREAM" ]]; then
        node "$QUIESCE" --stream "$QSTREAM" --grace 90 --cap 1800 >/dev/null 2>&1
        QRC=$?
        echo "$(date): exit hold rc=$QRC (#9642)" >> "$LOG"
    fi
    echo "$(date): session exit=$STATUS" >> "$LOG"
    exit $STATUS
fi

nohup /opt/homebrew/bin/opencode run "${MODEL_ARGS[@]}" --auto "$PROMPT" >> "$LOG" 2>&1 &
BG=$!
echo "$(date): kicked $NODE QA session pid=$BG log=$LOG" >> "$LOG"
# #11742: the fire lock — written at fire time, read by every kick path.
printf '%s %s\n' "$BG" "$(date +%s)" > "$LOG_DIR/fire-qa-$NODE.pid.tmp" \
    && mv -f "$LOG_DIR/fire-qa-$NODE.pid.tmp" "$LOG_DIR/fire-qa-$NODE.pid" \
    && echo "$(date): fire lock <- pid $BG (#11742)" >> "$LOG"

exit 0
