#!/bin/bash
# Puts Page Comments in ~/Documents/page-comments and tells Chrome where its local add-on is.
# Everything is in that one folder: the comments, and the program in app/.
# Usage: install.sh [another folder where comments are saved]
set -euo pipefail
LOCAL_ID="clffbconolbenkgpaplcghfjajkcdgnn"
STORE_ID=""  # the id the Chrome Web Store gives the extension, once it is there
from="$(cd "$(dirname "$0")" && pwd)"
home="$HOME/Documents/page-comments"
to="$home/app"
old="$HOME/page-comments"  # where versions before 1.7 put the program
saved="$(cat "$to/host/inbox-path.txt" 2>/dev/null || cat "$old/host/inbox-path.txt" 2>/dev/null || true)"
comments="${1:-${saved:-$home}}"
hosts="$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts"
/usr/bin/python3 --version
mkdir -p "$to" "$hosts" "$comments/inbox" "$comments/sent" "$comments/archive" "$comments/_claude/open"
comments="$(cd "$comments" && pwd)"
cp "$from/docs/comments-folder.md" "$comments/README.md"
cp "$from/README.md" "$from/INSTALL.md" "$from/PRIVACY.md" "$to/"
rm -f "$to/host/build.txt"  # until everything is in place, see the end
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
# Last, because this is what tells a running extension to load the new files.
(cd "$from/extension" && find . -type f ! -name '.*' | LC_ALL=C sort | while read -r f; do echo "$f"; cat "$f"; done) | cksum > "$to/host/build.txt"
echo "Installed in $to. INSTALL.md there has the next steps."
if [ -d "$old/extension" ]; then
  /usr/bin/python3 "$to/host/setup.py" moved "$old"
  echo "Moved from $old. In chrome://extensions, press Load unpacked and choose $to/extension."
  echo "Don't remove the old card first: loading the new folder replaces it and keeps unsent comments."
  echo "Delete $old once that works and your open coding sessions have ended."
fi
