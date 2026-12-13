#!/bin/zsh
# testflight.sh — archive native ports and upload them to TestFlight (#2443).
#
#   native/testflight.sh joust [emberwood gauntlet]   # upload these ports (iOS + tvOS)
#   native/testflight.sh all                          # all three
#   native/testflight.sh --changed                    # ports whose native/<port> or native/RetroKit
#                                                     # changed on origin/main since the last upload
#   native/testflight.sh --install                    # launchd agent: --changed every 30 min
#   PLATFORMS="iOS" native/testflight.sh joust        # one platform only
#   DRY=1 ...                                         # archive + export locally, no upload
#
# Runs on studio only. The archive signs for development with the App Store Connect API key
# (App Manager; key file passed by path only). Export + upload use the Apple ID signed in to
# Xcode > Settings > Accounts: that key may not use cloud distribution signing, Xcode's
# account (Jon, account holder) may.
# Build number = the built commit's UTC commit time, YYYYMMDD.HHMM: from git, unique per
# commit, and rising with every merge to main (a commit count would repeat across branches
# and squash-merges). The version stays MARKETING_VERSION from the project.
# Each port must already have an App Store Connect app record (Apple's API can't create
# one): Joust, Emberwood, Gauntlet under com.jalfern.retrogames.<port>.
set -euo pipefail

KEY_ID=9G2GAR96DP
ISSUER=69a6de76-a285-47e3-e053-5b8c7c11a4d1
KEY_PATH=$HOME/.appstoreconnect/private_keys/AuthKey_$KEY_ID.p8
TEAM=LD5J9B949R
NATIVE=${0:A:h}
REPO=${NATIVE:h}
OUT=${TESTFLIGHT_OUT:-$HOME/Dev/forge-worktrees/retrogames-testflight}
# #7088: the build checkout moved out of ~/Library/Developer (the ~139 GB
# backup volume, and outside the one fixed-path ~/Dev/forge-worktrees/
# exclusion that covers all forge churn) to ~/Dev/forge-worktrees/. One-time
# migration: carry the stamp over so the first --changed run does not re-upload;
# the --changed branch retires the old checkout (re-created at the new OUT).
OLD_OUT=${TESTFLIGHT_OLD_OUT:-$HOME/Library/Developer/retrogames-testflight}
STAMP=$OUT/last-uploaded            # origin/main sha the --changed mode last shipped
if [[ -f $OLD_OUT/last-uploaded && ! -f $STAMP ]]; then
  mkdir -p $OUT && cp $OLD_OUT/last-uploaded $STAMP
fi
PLATFORMS=(${=PLATFORMS:-iOS tvOS})
typeset -A SCHEME=(joust Joust emberwood Emberwood gauntlet Gauntlet)
ALL=(joust emberwood gauntlet)

[[ -f $KEY_PATH ]] || { echo "missing API key file $KEY_PATH" >&2; exit 2; }
mkdir -p $OUT

if [[ ${1:-} == --install ]]; then
  # launchd agent: run --changed every 30 minutes (zsh-wrapped, like every studio job).
  label=com.jalfern.native-testflight
  plist=$HOME/Library/LaunchAgents/$label.plist
  mkdir -p $HOME/Library/Logs
  cat > $plist <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$label</string>
  <key>ProgramArguments</key><array>
    <string>/bin/zsh</string><string>-lc</string><string>$NATIVE/testflight.sh --changed</string>
  </array>
  <key>StartInterval</key><integer>1800</integer>
  <key>StandardOutPath</key><string>$HOME/Library/Logs/native-testflight.log</string>
  <key>StandardErrorPath</key><string>$HOME/Library/Logs/native-testflight.log</string>
</dict></plist>
EOF
  launchctl bootout gui/$UID/$label 2>/dev/null || true
  launchctl bootstrap gui/$UID $plist
  echo "installed $plist (log: ~/Library/Logs/native-testflight.log)"
  exit 0
fi

ports=()
src=$REPO
if [[ ${1:-} == --changed ]]; then
  # Build from a clean detached checkout of origin/main, never the caller's tree.
  git -C $REPO fetch -q origin main
  head=$(git -C $REPO rev-parse origin/main)
  last=$(cat $STAMP 2>/dev/null || true)
  [[ $head == $last ]] && { echo "origin/main $head already uploaded"; exit 0; }
  src=$OUT/src
  # Retire the pre-#7088 checkout location once (#7088): its stamp already
  # migrated above, and the branch below re-creates $src at the new OUT.
  oldsrc=$OLD_OUT/src
  if [[ -d $oldsrc ]]; then
    git -C $REPO worktree remove --force $oldsrc 2>/dev/null || rm -rf $oldsrc
    git -C $REPO worktree prune
  fi
  # The forge's worktree purge (#2279) would remove this checkout (detached at origin/main,
  # so it looks landed). The untracked marker makes it dirty, which the purge keeps; if it
  # is gone anyway, prune the stale record and re-add it.
  git -C $REPO worktree prune
  if [[ ! -d $src ]]; then git -C $REPO worktree add -q --detach $src $head
  else git -C $src checkout -q --detach $head; fi
  echo "build checkout for native/testflight.sh (#2443); keeps worktreepurge off" > $src/.testflight-checkout
  # Always run origin/main's copy of this script, whichever checkout launchd points at.
  [[ $NATIVE == ${src:A}/native ]] || exec $src/native/testflight.sh --changed
  for p in $ALL; do
    if [[ -z $last ]] || ! git -C $REPO diff --quiet $last $head -- native/$p-claude native/RetroKit; then
      ports+=$p
    fi
  done
  (( ${#ports} )) || { echo $head > $STAMP; echo "no native changes since ${last:0:9}"; exit 0; }
elif [[ ${1:-} == all ]]; then
  ports=($ALL)
else
  ports=($@)
fi
(( ${#ports} )) || { sed -n '2,12p' $0; exit 2; }

build=$(TZ=UTC git -C $src log -1 --format=%cd --date=format-local:%Y%m%d.%H%M)
sha=$(git -C $src rev-parse --short HEAD)
auth=(-allowProvisioningUpdates -authenticationKeyPath $KEY_PATH
      -authenticationKeyID $KEY_ID -authenticationKeyIssuerID $ISSUER)

dest=upload; [[ -n ${DRY:-} ]] && dest=export
opts=$OUT/ExportOptions.plist
cat > $opts <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>$dest</string>
  <key>teamID</key><string>$TEAM</string>
  <key>signingStyle</key><string>automatic</string>
  <key>manageAppVersionAndBuildNumber</key><false/>
  <key>uploadSymbols</key><true/>
  <key>testFlightInternalTestingOnly</key><false/>
</dict></plist>
EOF

fail=0
for p in $ports; do
  s=${SCHEME[$p]:-}; [[ -n $s ]] || { echo "unknown port $p" >&2; exit 2; }
  for plat in $PLATFORMS; do
    tag=$p-$plat-$build
    arch=$OUT/$tag.xcarchive
    log=$OUT/$tag.log
    echo "== $p $plat build $build ($sha) → $log"
    rm -rf $arch $OUT/$tag-export
    if xcodebuild archive -project $src/native/$p-claude/$s.xcodeproj -scheme $s \
         -configuration Release -destination "generic/platform=$plat" -archivePath $arch \
         CURRENT_PROJECT_VERSION=$build $auth >$log 2>&1 \
       && xcodebuild -exportArchive -archivePath $arch -exportOptionsPlist $opts \
         -exportPath $OUT/$tag-export -allowProvisioningUpdates >>$log 2>&1; then
      echo "   ok${DRY:+ (dry run, not uploaded)}"
    else
      fail=1; echo "   FAILED:"; grep -E 'error|Error' $log | tail -8
    fi
  done
done

if [[ ${1:-} == --changed && $fail == 0 && -z ${DRY:-} ]]; then echo $head > $STAMP; fi
exit $fail
