#!/bin/zsh
# portreap — reap a PROVABLY DEAD dev server on one port, by port. (#7930)
#
#   scripts/portreap.sh [port]     (default: $DEV_PORT)
#
# A lane's named port can be squatted by a vite whose session died: the
# launcher reparents to launchd (PPID 1), the warden's port witness reads the
# chain (no opencode ancestor) FREE and kicks — but nothing reaps it, and the
# next session's `--strictPort` bind dies (#7930: 9 h on slot d's 5182, two
# sessions fell back to 5184). forge.sh calls this at every slot launch for
# the slot's OWN port, after its "session already running" guard; a lane may
# also run it by hand on its own port.
#
# REAP only when ALL hold for EVERY listener on the port:
#   1. the listener is a node/vite command (dev-server shape — a service
#      that happens to hold a port is never touched);
#   2. no `opencode` in its ancestor chain — a serve-hosted driver is
#      invisible to pgrep but its chain carries opencode (#2121): HOLD;
#   3. death proof: an `npm run dev` ancestor whose PPID is 1, or the
#      listener's own PPID is 1 (the launcher died first) — reparenting to
#      launchd IS the proof that no live shell holds the tree;
#   4. the listener is older than REAP_AGE seconds (default 7200, the
#      issue's "~2 h"). Age is the backstop for the one shape the chain
#      cannot see: a live session whose tool shell died mid-run reparents
#      the server too — but such a tree is young (#2121's residual, held
#      down by the cap, not by death evidence).
# Anything less is HOLD (exit 1) — the port stays; the session falls back as
# before. The kill itself is devstop.sh's (by port + its npm parent — never
# a pattern kill: lane prompts carry "npm run dev" in their argv).
set -u
PORT=${1:-${DEV_PORT:-}}
[[ -z "$PORT" ]] && { echo "portreap: no port (pass one or set DEV_PORT)"; exit 2; }
REAP_AGE=${REAP_AGE:-7200}
DEVSTOP="${0:a:h}/devstop.sh"

PIDS=($(lsof -nP -t -iTCP:$PORT -sTCP:LISTEN 2>/dev/null))
(( ${#PIDS} )) || { echo "portreap: :$PORT free"; exit 0; }

for p in $PIDS; do
    cmd=$(ps -o command= -p "$p" 2>/dev/null | head -1)
    case "$cmd" in
        *node*|*vite*) ;;
        *) echo "portreap: HOLD :$PORT pid $p — not a node/vite listener: $cmd"; exit 1 ;;
    esac
    # chain walk: the listener itself + its ancestors, up to (not incl.) launchd.
    # `read` splits on IFS and skips leading whitespace — ps pads the ppid field
    # to the header width, so a one-digit PPID arrives as "   1 npm run dev …"
    # and a ${pl%% *} split would read an EMPTY ppid (the #7930 shape held).
    pid=$p; oc=0; npmorph=0
    while [[ "$pid" != 1 && -n "$pid" ]]; do
        pl=$(ps -o ppid=,command= -p "$pid" 2>/dev/null) || break
        [[ -z "${pl// /}" ]] && break
        read -r ppid pcmd <<< "$pl"
        [[ "$pcmd" == *opencode* ]] && oc=1
        case "$pcmd" in
            "npm run dev"*) [[ "$ppid" == 1 ]] && npmorph=1 ;;
        esac
        pid=$ppid
    done
    if (( oc )); then
        echo "portreap: HOLD :$PORT pid $p — opencode in its chain (a live serve-hosted driver, #2121)"
        exit 1
    fi
    selfppid=$(ps -o ppid= -p "$p" 2>/dev/null | tr -d ' ')
    if (( ! npmorph )) && [[ "$selfppid" != 1 ]]; then
        echo "portreap: HOLD :$PORT pid $p — no death proof (parent $selfppid alive, launcher not orphaned)"
        exit 1
    fi
    age=$(ps -o etime= -p "$p" 2>/dev/null | awk '{
        n = split($0, a, "-"); d = (n > 1) ? a[1] : 0; t = a[n]
        split(t, b, ":")
        s = (length(b) == 3) ? b[1]*3600 + b[2]*60 + b[3] : (length(b) == 2) ? b[1]*60 + b[2] : b[1]
        print d*86400 + s
    }')
    [[ "$age" =~ ^[0-9]+$ ]] || { echo "portreap: HOLD :$PORT pid $p — age unreadable"; exit 1; }
    if (( age <= REAP_AGE )); then
        echo "portreap: HOLD :$PORT pid $p — ${age}s old, REAP_AGE=${REAP_AGE}s (young: might be a live tree)"
        exit 1
    fi
done

[[ -f "$DEVSTOP" ]] || { echo "portreap: HOLD :$PORT — no devstop.sh beside it"; exit 1; }
zsh "$DEVSTOP" "$PORT" \
    && echo "portreap: :$PORT reaped — orphaned dev server, by port (#7930)" \
    || { echo "portreap: :$PORT devstop failed — port still held"; exit 1; }