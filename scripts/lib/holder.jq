# holder.jq — the holder verdict program (#2921/#3836/#7499), ONE copy for
# both sites that ask "who holds this issue, and are they still live": the
# warden's step-4 kick path (target-held skip #2797) and the plan-time
# holder_live prefetch (#8724 defect 2 — the planner must not hand a free
# lane an issue another live lane is still inside).
# Run under SYSTEM jq with -rs over gh's --paginate pages: gh's own --jq is
# gojq/RE2 and dies on the lookahead below (#3836 — the skip failed open for
# three weeks because of exactly that). The program ALWAYS prints one line —
# "<kicks> <holder|-> <age-min|999>" — so EMPTY output or a NON-ZERO pipe
# means the query itself failed, never "no holder": the kick site fails
# CLOSED (#7499), the plan site leaves holder_live ABSENT (fail-open — absent
# is today's behavior, and the kick-time check stays the backstop).
# --arg slot <lane-id>: the slot whose kick counts are reported; the plan
# site passes an empty slot (kick counts are unused there).
def lane: capture("^(QA|FORGE) \\((?<n>[a-z0-9-]+)\\)").n;
def released: test("^(QA|FORGE) \\([a-z0-9-]+\\): (yielding|claim dead|waiting on Jon)");
(add // []) as $all
| [$all[] | .body] as $b
# #7499: the $b line indexed the SLURPED PAGE array ([.[] | .body]
# walked the one-array-per-page gh output and hit .body on a page —
# "Cannot index array with string" on EVERY input shape). Every
# holder query died since #2921 (2026-11-21) and the #3836
# fail-closed turned each death into a skipped kick — three weeks
# of step-4 builder kicks, silent behind "gh/jq silent". $all is
# the flattened comment list; F11 now runs the program for real so
# the engine can never drift from the pinned string again.
# (#8724: the program is read from THIS file by jq -f — it left the
# single-quoted shell string, so the old no-apostrophes rule is gone;
# the F11 harness points HJQ here and runs THIS file for real.)
| ($b | (map(startswith("WARDEN") | not) | rindex(true)) as $last
   | $b[(($last // -1) + 1):] | map(select(startswith("WARDEN: builder \($slot) idle"))) | length) as $kicks
| ([$all[] | select(.body | test("^(QA|FORGE) \\([a-z0-9-]+\\):"))]) as $ns
| ($ns | last) as $nl
| ([$ns[] | select(.body | test("^(QA|FORGE) \\([a-z0-9-]+\\): (?!yielding|claim dead|waiting on Jon)"))] | last) as $q
| ([$ns[] | select(.body | test("^(QA|FORGE) \\([a-z0-9-]+\\): claimed"))] | last) as $c
# #7173: a release frees the item — same rule as qa-claim.sh /
# forge-claim.sh. Freed reads as "no holder" so a released item
# never trips the target-held skip and returns to normal kicks.
| (if $c == null then false
   else ($nl != null and ($nl.body | released)
         and ($nl.body | lane) == ($c.body | lane) and $nl.created_at > $c.created_at)
   end) as $freed1
| (if $c == null then null
   else ([$ns[] | select(.created_at > $c.created_at and (.body | released)
                 and (.body | lane) == ($c.body | lane))][0])
   end) as $R
| (if $R == null then false
   else ([$ns[] | select(.created_at > $R.created_at
                 and ((.body | released) | not))][0] == null)
   end) as $freed2
| if ($freed1 or $freed2) or $c == null or $q == null then "\($kicks) - 999"
  else "\($kicks) \($c.body | lane) \(((now - ($q.created_at | fromdateiso8601)) / 60) | floor)" end