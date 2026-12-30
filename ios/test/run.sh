#!/bin/bash
# Cài bản thử lên iPhone giả lập rồi chạy probe.js. Dùng: run.sh <TalkTranslate.app> <thư mục kết quả>
set -u; APP=$1; OUT=$2; HERE=$(cd "$(dirname "$0")" && pwd); ID=io.github.noivadich.talktranslate; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); L=$OUT/probe.txt; rm -f "$L"
/usr/libexec/PlistBuddy -c 'Add :NSAppTransportSecurity:NSAllowsLocalNetworking bool true' "$APP/Info.plist"
D=${SIM:-$(xcrun simctl list devices available | grep -E 'iPhone 1[5-9]|iPhone 2' | head -1 | grep -oE '[0-9A-F-]{36}')}
xcrun simctl boot "$D"; xcrun simctl bootstatus "$D" -b | tail -1
python3 -m venv /tmp/v && /tmp/v/bin/pip -q install websockets && { /tmp/v/bin/python "$HERE/server.py" > "$OUT/server.txt" 2>&1 & }
xcrun simctl install "$D" "$APP" || exit 1
xcrun simctl privacy "$D" grant microphone $ID; xcrun simctl privacy "$D" grant camera $ID
xcrun simctl status_bar "$D" override --time 9:41 --batteryLevel 100 2>/dev/null
SIMCTL_CHILD_TT_PROBE=$HERE/probe.js SIMCTL_CHILD_TT_PROBE_OUT=$L xcrun simctl launch "$D" $ID
seen=0
for i in $(seq 1 330); do
  n=$(wc -l < "$L" 2>/dev/null || echo 0)
  while [ $seen -lt $n ]; do seen=$((seen+1)); l=$(sed -n ${seen}p "$L"); echo "$l"
    case "$l" in SHOT*) xcrun simctl io "$D" screenshot "$OUT/${l#SHOT }.png" >/dev/null 2>&1;; SLEEP) (xcrun simctl launch "$D" com.apple.Preferences; sleep 15; xcrun simctl launch "$D" $ID) >/dev/null & ;; DONE) grep -c '^FAIL\|ERROR' "$L"; ls ~/Library/Logs/DiagnosticReports 2>/dev/null | grep -i talk; ! grep -q '^FAIL\|ERROR' "$L"; exit;; esac
  done; sleep 1
done
echo 'FAIL timed out'; xcrun simctl io "$D" screenshot "$OUT/stuck.png"; ls ~/Library/Logs/DiagnosticReports | tail -5; for f in ~/Library/Logs/DiagnosticReports/TalkTranslate*; do head -c 6000 "$f"; done; exit 1
