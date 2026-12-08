#!/bin/zsh
# Local launcher. Run deliberately from Finder; never stops an unrelated listener.
set -u
APP_DIR="${0:A:h:h}"
cd "$APP_DIR" || exit 1
NODE_BIN="$(command -v node 2>/dev/null || true)"
[[ -n "$NODE_BIN" ]] || NODE_BIN=/usr/local/bin/node
if [[ ! -x "$NODE_BIN" ]] || ! "$NODE_BIN" -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 24 ? 0 : 1)'; then
  print 'ต้องติดตั้ง Node.js รุ่น 24 ขึ้นไปก่อนเปิด Winwin'
  read -r '?กด Enter เพื่อปิด'; exit 1
fi
APP_URL=http://127.0.0.1:3000
CURRENT_HEALTH="$(/usr/bin/curl --max-time 3 -fsS "$APP_URL/api/health" 2>/dev/null || true)"
if print -r -- "$CURRENT_HEALTH" | "$NODE_BIN" -e 'let s="";process.stdin.on("data",c=>s+=c);process.stdin.on("end",()=>{try{const h=JSON.parse(s);process.exit(h.ok===true && h.venueDiscoveryVersion>=2 ? 0:1)}catch{process.exit(1)}})'; then
  /usr/bin/open "$APP_URL/demo/venues"
  print 'เปิด Winwin ที่ทำงานอยู่แล้ว'; exit 0
fi
LISTENERS="$(/usr/sbin/lsof -nP -tiTCP:3000 -sTCP:LISTEN 2>/dev/null || true)"
if [[ -n "$LISTENERS" ]]; then
  typeset -a APP_PIDS
  APP_PIDS=( ${(f)LISTENERS} )
  for APP_PID in "${APP_PIDS[@]}"; do
    PROCESS_DIR="$(/usr/sbin/lsof -a -p "$APP_PID" -d cwd -Fn 2>/dev/null | /usr/bin/sed -n 's/^n//p')"
    if [[ "$PROCESS_DIR" != "$APP_DIR" ]]; then
      print 'พอร์ต 3000 ถูกใช้งานโดยโปรแกรมอื่น จึงไม่ได้หยุดโปรแกรมนั้น'
      read -r '?กด Enter เพื่อปิด'; exit 1
    fi
  done
  print 'พบ Winwin เวอร์ชันเดิม เปิดใหม่เพื่อโหลดหน้าจอล่าสุดได้'
  read -r 'REPLY?พิมพ์ y แล้วกด Enter เพื่อเปิดใหม่ (การเชื่อมต่อเดิมจะหยุดชั่วคราว): '
  [[ "$REPLY" == y || "$REPLY" == Y ]] || exit 0
  for APP_PID in "${APP_PIDS[@]}"; do
    kill -TERM "$APP_PID" || exit 1
  done
  for ATTEMPT in {1..15}; do
    [[ -z "$(/usr/sbin/lsof -nP -tiTCP:3000 -sTCP:LISTEN 2>/dev/null || true)" ]] && break
    /bin/sleep 1
  done
  if [[ -n "$(/usr/sbin/lsof -nP -tiTCP:3000 -sTCP:LISTEN 2>/dev/null || true)" ]]; then
    print 'เซิร์ฟเวอร์เดิมยังปิดไม่เสร็จ กรุณาลองเปิดไฟล์นี้อีกครั้ง'; read -r '?กด Enter เพื่อปิด'; exit 1
  fi
fi
print 'กำลังเปิด Winwin — เก็บหน้าต่างนี้ไว้ระหว่างใช้งาน'
# Open the page only after the server reports the new discovery version.
(
  for ATTEMPT in {1..20}; do
    if /usr/bin/curl --max-time 1 -fsS "$APP_URL/api/health" 2>/dev/null | /usr/bin/grep -q '"venueDiscoveryVersion":2'; then
      /usr/bin/open "$APP_URL/demo/venues"; exit
    fi
    /bin/sleep 1
  done
) &
WINWIN_HOST=127.0.0.1 WINWIN_PORT=3000 "$NODE_BIN" --env-file-if-exists=.env server/main.mjs
read -r '?Winwin หยุดทำงานแล้ว กด Enter เพื่อปิด'
