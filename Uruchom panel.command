#!/bin/zsh
cd "$(dirname "$0")"
mkdir -p dane
LOG="dane/serwer.log"

site_ok() {
  curl -sf -o /dev/null --max-time 2 "http://127.0.0.1:8765/"
}

if ! site_ok; then
  if lsof -tiTCP:8765 -sTCP:LISTEN >/dev/null 2>&1; then
    lsof -tiTCP:8765 -sTCP:LISTEN | xargs kill
    sleep 0.3
  fi
  nohup python3 serwer.py >> "$LOG" 2>&1 &
  for i in {1..12}; do
    site_ok && break
    sleep 0.25
  done
fi

if site_ok; then
  open "http://127.0.0.1:8765/"
else
  osascript -e 'display alert "Nie udało się uruchomić strony" message "Sprawdź, czy Python jest zainstalowany, i spróbuj ponownie."'
  exit 1
fi
