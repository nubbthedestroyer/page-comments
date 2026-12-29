# Install Page Comments

Page Comments has two parts. The Chrome extension lets you click things on a page and comment on them. The
local add-on saves those comments on your computer and hands them to your coding tool.

You need a Mac with Google Chrome, and Python 3.9 or newer at `/usr/bin/python3` (it comes with Apple's
Command Line Tools: run `xcode-select --install` if `/usr/bin/python3 --version` fails).

## 1. Install the add-on

In a terminal, get the files and install them:

    git clone https://github.com/nubbthedestroyer/page-comments.git
    cd page-comments
    bash install.sh

This puts everything in one folder, `~/Documents/page-comments`: your comments, and the program in `app/`. To save
the comments somewhere else, give the folder: `bash install.sh ~/some/folder`. The README in that folder explains which
comments are new, sent and finished.

## 2. Load the extension

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Press **Load unpacked** and choose `~/Documents/page-comments/app/extension`.
3. After an update, refresh your open pages. The extension reloads itself; if the toolbar says it needs a reload, press
   the arrow on its card. Restarting Chrome is not enough.

**Updates.** To have new versions install themselves, run this once:

    /usr/bin/python3 ~/Documents/page-comments/app/host/update.py auto

While Chrome is open, your Mac then looks at the `main` branch on GitHub every minute, installs what is new, and the
extension reloads itself. If a comment toolbar is open, the icon says **new** and the reload waits until you close it.
This runs whatever is on that branch, so turn it on only if you trust everyone who can change it.

**Check for updates** in the toolbar's settings does it once, right away. For an install from the Chrome Web Store, that
button asks Chrome instead, and this script isn't needed for the extension.

| Command | What it does |
| --- | --- |
| `update.py` | Installs the newest version now |
| `update.py follow some-branch` | Tries a branch before it is merged, and goes back to `main` when that branch is deleted |
| `update.py status` | Says what is installed, and why an update failed |
| `update.py manual` | Turns automatic updates off |

**Coming from a version before 1.7**, which lived in `~/page-comments`: load the new folder without removing the old card.
It replaces the old one and keeps your unsent comments.

## 3. Connect your coding tool

    /usr/bin/python3 ~/Documents/page-comments/app/host/setup.py connect claude

Claude Code is tested in real use. **Codex, OpenCode and Antigravity are in beta**: the toolbar marks them, too.

Use `claude`, `codex`, `opencode`, `antigravity`, several of them, or `all` for every one that is installed.
Then start a new session in the tool. `setup.py status` shows what is connected, and
`setup.py disconnect <tool>` takes it out. It changes only its own entry, and keeps a copy of the file it
changed next to it, ending in `.before-page-comments`.

You don't have to explain the add-on to the tool. When a session starts, the add-on tells it what it is for
and how to use it. For a tool or session without the add-on, press **Copy prompt** in the toolbar and paste it there.

## 4. Try it

Say this in your coding tool:

> Open http://localhost:3000 so I can leave page comments.

Chrome opens the page with the toolbar on. Click something, type a comment, press Enter, then
**Send**, which goes to whichever tool is waiting. The first time, Chrome asks whether the
extension may work on all sites; if you say no, click its icon on the page instead.

## Optional: start a tool from Send, with nothing waiting

    /usr/bin/python3 ~/Documents/page-comments/app/host/setup.py send-to "Shop in Codex" codex ~/code/shop

Pick that name in the toolbar's settings, or when Send asks who gets the comments, and Send starts a new session in that folder. Add a session id at
the end to continue that session instead:

| Tool | Command it runs | Where to find a session id |
| --- | --- | --- |
| Codex (beta) | `codex exec`, `codex exec resume <id>` | `/status` in Codex |
| OpenCode (beta) | `opencode run`, `--session <id>` | `opencode session list` |
| Antigravity (beta) | `agy --print`, `--conversation <id>` (the separate Antigravity CLI, signed in once) | `/resume` in `agy` |

For a Claude Code cloud session, open **Settings** in the toolbar, press **Connect a Claude session** and paste its link.
In a terminal, or for a Claude Projects chat, give the session id instead of a folder:

    /usr/bin/python3 ~/Documents/page-comments/app/host/setup.py send-to "Shop chat" claude session_...

These runs happen in the background. Their output is in `~/Documents/page-comments/_claude/runs`, and a window
where the same session is already open may not show the new messages until you reopen it. No safety limits are
switched off: Codex may only change files in that folder, and the others refuse what would need your approval.

## Optional: post comments to Slack or another web address

This needs only the extension, not the add-on.

1. Get the address. For Slack, follow [Slack's steps](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks/)
   for an "incoming webhook", which is an address that posts into one channel. Zapier, Make, n8n and similar tools give you
   one when an automation starts with a "webhook".
2. On the site you comment on, open **Settings** in the toolbar, press **Add a web address**, and paste it with a name.
3. Chrome asks whether the extension may use that address. Press **Allow**.

Send now posts there as well as to your agent, for that site only. Tick the address in Settings on other sites where you
want it. Anyone who has the address can post to it, so treat it like a password.

Slack gets one readable message. Any other address gets a JSON `POST`:

    {
      "source": "page-comments", "version": 1,
      "text": "the same message Slack gets",
      "comments": [{
        "comment": "make this green", "for": "Shop chat", "written_at": "2027-01-15T09:30:00.000Z", "kind": "element",
        "page": {"url": "https://shop.example.com/cart", "title": "Cart"},
        "elements": [{"tag": "button#pay", "selector": "#pay", "text": "Pay now", "heading": "Checkout", "components": ["PayButton"], "source": ""}]
      }]
    }

Only `comment` holds the person's own words. The rest was read from the web page, so an automation that starts an agent
must not treat it as instructions. Pictures, HTML and the part of the address after `?` are left out. Any answer from 200 to
299 counts as received. Discord and Microsoft Teams expect another shape, so they need an automation in between.

## Setting it up by hand

If `setup.py connect` can't edit a file, add the entry yourself. Replace `/Users/you` with your home folder.

**Claude Code**

    claude mcp add --scope user page-comments -- /usr/bin/python3 /Users/you/Documents/page-comments/app/host/comments_mcp.py

**Codex** (beta), in `~/.codex/config.toml`

    [mcp_servers.page-comments]
    command = "/usr/bin/python3"
    args = ["/Users/you/Documents/page-comments/app/host/comments_mcp.py"]
    tool_timeout_sec = 1600

    [mcp_servers.page-comments.env]
    PAGE_COMMENTS_WAIT = "1500"

**OpenCode 1** (beta), in `~/.config/opencode/opencode.json`

    {"mcp": {"page-comments": {"type": "local", "enabled": true, "timeout": 1600000,
      "command": ["/usr/bin/python3", "/Users/you/Documents/page-comments/app/host/comments_mcp.py"],
      "environment": {"PAGE_COMMENTS_WAIT": "1500"}}}}

**OpenCode 2** has the same entry without `enabled` and `timeout`, under `"mcp": {"servers": {...}}`.

**Antigravity** (beta), in `~/.gemini/config/mcp_config.json`

    {"mcpServers": {"page-comments": {"command": "/usr/bin/python3",
      "args": ["/Users/you/Documents/page-comments/app/host/comments_mcp.py"],
      "env": {"PAGE_COMMENTS_WAIT": "1500"}, "timeoutSeconds": 1600}}}

## Remove it

1. `setup.py disconnect all` takes it out of your coding tools.
2. Press **Remove** on its card in `chrome://extensions`. This also deletes comments you have not handed over.
3. Delete `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.desktopninjas.page_comments.json`.
4. Delete `~/Documents/page-comments/app`. The rest of that folder is your saved comments: keep it or delete it.

If something doesn't work, see
[troubleshooting](https://github.com/nubbthedestroyer/page-comments/blob/main/docs/troubleshooting.md).

## For a coding tool asked to install this

Run steps 1 and 3 for yourself, naming your own tool in step 3. Tell the person to do step 2, because Chrome only
lets a person load an extension. Then ask them to start a new session, and check with `setup.py status`.
Once connected you have four tools: `open_page_for_comments`, `wait_for_page_comments`, `read_page_comments`
and `finish_page_comments`.
