#!/bin/bash
# Puts Page Comments in ~/page-comments and tells Chrome where its local add-on is.
# Usage: install.sh [folder where comments are saved]
set -euo pipefail
LOCAL_ID="clffbconolbenkgpaplcghfjajkcdgnn"
STORE_ID=""  # the id the Chrome Web Store gives the extension, once it is there
from="$(cd "$(dirname "$0")" && pwd)"
to="$HOME/page-comments"
saved="$(cat "$to/host/inbox-path.txt" 2>/dev/null || true)"
comments="${1:-${saved:-$HOME/Documents/page-comments}}"
hosts="$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts"
/usr/bin/python3 --version
mkdir -p "$to" "$hosts" "$comments/inbox" "$comments/sent" "$comments/archive" "$comments/_claude/open"
comments="$(cd "$comments" && pwd)"
cp "$from/docs/comments-folder.md" "$comments/README.md"
cp "$from/README.md" "$from/INSTALL.md" "$from/PRIVACY.md" "$to/"
cp -R "$from/extension" "$from/host" "$to/"
printf '%s\n' "$comments" > "$to/host/inbox-path.txt"
chmod 755 "$to/host/host.py"
/usr/bin/python3 "$to/host/setup.py" migrate
origins="\"chrome-extension://$LOCAL_ID/\""
[ -z "$STORE_ID" ] || origins="$origins, \"chrome-extension://$STORE_ID/\""
cat > "$hosts/com.desktopninjas.page_comments.json" <<JSON
{
  "name": "com.desktopninjas.page_comments",
  "description": "Saves page comments for coding agents",
  "path": "$to/host/host.py",
  "type": "stdio",
  "allowed_origins": [$origins]
}
JSON
echo "Installed in $to. INSTALL.md there has the next steps."
