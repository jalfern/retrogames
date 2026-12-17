#!/bin/zsh
# Parity gate for the Swift port of SSX's sim core (#2402): the web game is the spec.
#  1. Spines.swift still matches course.js's SPINES table.
#  2. The six courses: geometry helpers sampled down every run, the glade and
#     the scenery plan, bit for bit against course.js (what the renderer will read).
#  3. Every committed golden (public/traces/ssx-*) replays field-for-field with
#     every recorded hash, and the repo's own diff tool agrees on the Swift
#     port's traces.
#  4. Autopilot races: web sim + planner.js against the Swift sim + Planner.swift,
#     whole tournaments on both rotations, showoff, freeride and warmup, the
#     cold and the hot line, clean and fuzzed — the hash streams must be byte-equal.
#  5. Pad-lane races: the web's recording + per-tick trace of whole fuzzed
#     runs, replayed in Swift — every field, every tick.
#  6. Render parity: ssx-render replays parity/scenes.json through SSXRender and
#     compares each frame with the web's own (parity/web, captured by
#     scripts/parity.sh --web). Needs a Metal device.
#  7. With --app: the Xcode project builds for macOS, tvOS, visionOS and iOS
#     (simulators), unsigned.
set -e
cd "${0:A:h}"
root=../..
tmp=$(mktemp -d)
node scripts/genspines.mjs --check
swift build -q -c release
B=.build/release/ssx-trace
node scripts/coursedump.mjs > $tmp/course.js.txt
$B course > $tmp/course.sw.txt
cmp $tmp/course.js.txt $tmp/course.sw.txt
echo "MATCH   courses: $(wc -l < $tmp/course.js.txt | tr -d ' ') lines of geometry + scenery plan, bit for bit"
$B check $root/public/traces
for n in race tricks crash; do
    $B trace $root/public/traces/ssx-$n.json $tmp/$n.port.json >/dev/null
    node $root/scripts/goldentrace.mjs diff $root/public/traces/ssx-$n.trace.json $tmp/$n.port.json
done
runs=0; fails=0; lines=0
# mode seed rider ticks line fuzzSeed
for args in "race 0 0 20000 cold 0" "race 1 0 20000 cold 0" "race 0 4 20000 cold 4" "race 1 2 20000 cold 2" "race 7 3 20000 cold 13" \
            "race 0 0 20000 hot 0" "race 1 2 20000 hot 17" "showoff 0 2 20000 hot 0" "showoff 3 4 20000 hot 11" "showoff 0 0 20000 cold 23" \
            "freeride 0 0 20000 cold 0" "freeride 1 4 20000 cold 3" "warmup 0 2 20000 cold 21" "warmup 1 0 20000 hot 0" "race 4294967295 0 20000 cold 29"; do
    a=(${=args})
    node scripts/autopilot.mjs $a > $tmp/js.txt
    $B autopilot $a > $tmp/sw.txt
    runs=$((runs+1)); lines=$((lines + $(wc -l < $tmp/js.txt)))
    cmp -s $tmp/js.txt $tmp/sw.txt || { fails=$((fails+1)); echo "autopilot $args: $(cmp $tmp/js.txt $tmp/sw.txt)"; }
done
echo "autopilot/fuzz: $runs runs, $lines hash lines, $fails differ"
rruns=0; rfails=0
race() {
    rruns=$((rruns+1))
    node scripts/race.mjs $tmp/r "$@" >$tmp/what.txt
    $B race $tmp/r.json $tmp/r.trace.json >$tmp/out.txt || rfails=$((rfails+1))
    echo "$(cat $tmp/out.txt) <- $(cut -c1-60 $tmp/what.txt)"
}
race --seed 0                              # the classic side, three heats, clean
race --seed 0 --rider 4 --fuzz 4           # fuzzed: a rock bounce, tree and wall crashes, bobbles
race --seed 1 --rider 2 --fuzz 2           # the backcountry side, fuzzed: rock bounce + rock bobble
race --mode showoff --rider 2 --fuzz 3
race --mode freeride --seed 1 --rider 4 --fuzz 19
echo "races: $rruns runs (every field, every tick), $rfails differ"
rm -rf $tmp
swift build -q -c release --product ssx-render
.build/release/ssx-render frames | sed 's/  (.*//'
pfail=0
.build/release/ssx-render compare || pfail=1
afail=0
if [[ "$1" == "--app" ]]; then
    dd=$(mktemp -d)
    for d in 'platform=macOS' 'generic/platform=tvOS Simulator' 'generic/platform=visionOS Simulator' 'generic/platform=iOS Simulator'; do
        if xcodebuild -project SSX.xcodeproj -scheme SSX -configuration Release -destination "$d" -derivedDataPath $dd \
            CODE_SIGNING_ALLOWED=NO build >$dd/log.txt 2>&1; then echo "app build OK: $d"
        else afail=1; echo "app build FAILED: $d"; grep -E "error" $dd/log.txt | sort -u | head -10; fi
    done
    rm -rf $dd
fi
[ $fails -eq 0 ] && [ $rfails -eq 0 ] && [ $pfail -eq 0 ] && [ $afail -eq 0 ]
