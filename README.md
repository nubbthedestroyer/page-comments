# Page Comments for AI Coding Agents

Point at anything on a page in your own Chrome, write a comment, and send it straight to Claude or another
coding agent.

## Why it exists

Coding agents that check web pages often use a browser of their own. That gets in the way in two places:

- **Sign-ins.** Claude's built-in browser can't use the logins and saved passwords in your Chrome, so any page behind a
  sign-in is hard to show it.
- **Opening a window.** Claude Projects sometimes has trouble opening a browser window for you to comment in.

Page Comments turns it around. You stay in the Chrome you already use, signed in as you are. You click an element or
drag over an area, say what should change, and press **Send**. The agent gets your words, a picture, and enough
detail to find the element in the code. It never sees your passwords, and needs no access to your browser.

## What you can do

- Click the extension's icon (or press Option+Shift+C) on any page, and comment on elements or areas.
- Let an agent open a page for you with the toolbar on, and wait for your comments.
- Press **Send**. The first time on a site it asks who gets the comments, then it remembers. It never guesses, so one
  project's comments don't reach another project's agent. Send only shows up when an agent can get the comments.
- Open **Settings** in the toolbar to connect a Claude session, or to change who gets a site's comments.
- Have Send post comments to a web address too, such as a Slack channel's or an automation's. You add it in **Settings**,
  for the sites you choose. This works without the add-on. See [INSTALL.md](INSTALL.md#optional-post-comments-to-slack-or-another-web-address).
- Press **Copy prompt** and paste it to any agent. It holds the comments themselves, so it works without any setup. With
  the add-on it also says exactly which folders hold the screenshots and details. When Send can't reach an agent, the
  toolbar says so and points here.
- Press the comment count, such as **3 comments on 2 pages**, to see what Send and Copy prompt will include. Clear one comment,
  one page or everything there, with Undo. Comments already handed over can be cleared too, so Copy prompt stops repeating
  them. Their saved files stay. The **✕** beside the count deletes all of them at once, after asking.
- Send to a Claude Code cloud session, or start or continue a session in another tool, by pressing Send.

| Tool | Status |
| --- | --- |
| Claude Code, and Claude Projects threads | Tested in real use |
| Codex | Beta |
| OpenCode | Beta |
| Antigravity | Beta |

Beta means the support is built and tested against stand-ins, but not proven in real use yet. The toolbar marks those
tools as beta too.

**[INSTALL.md](INSTALL.md) has the steps.** It works on a Mac with Google Chrome.

## How it works

| Part | What it is |
| --- | --- |
| `extension/` | The Chrome extension: the toolbar, the pictures and the element details. |
| `host/host.py` | The local add-on. Chrome starts it on Send. It saves comments on your computer and passes them on. |
| `host/comments_mcp.py` | A local MCP server, so coding tools can open a page, wait for comments and read them. |
| `host/update.py` | Installs new versions from GitHub, by itself if you turn that on. |
| `host/setup.py` | Connects the tools, chooses where Send goes, and lists what is new. |
| `docs/comments-folder.md` | How the comments folder works. It is also put in that folder as its README. |
| `store/` | What a Chrome Web Store listing needs. |
| `docs/status.md` | What is proven, what is not, and what comes next. Start here to continue development. |

Everything is in `~/Documents/page-comments`: the program in `app/`, and the comments, sorted so that anyone can tell what is new:

- `inbox/`: no agent has been given these yet, or the delivery failed
- `sent/`: an agent has them
- `archive/`: finished

Without the local add-on, Send leaves the comments in the page itself (as JSON in `script#page-comments`, with no
pictures), where an agent that can read the page, such as Claude in Chrome, finds them.

## Privacy

Everything stays on your computer until you press Send. There is no server and no tracking. Pictures
show the page as you see it, private data included, and they go to the agent you send them to. A web address you add gets
no pictures. See
[PRIVACY.md](PRIVACY.md).

## Working on it

    python3 tests/test_host.py     # the add-on, about 10 seconds
    node tests/browser.js          # the whole thing in a throwaway browser; its first lines say how
    node tests/clear.js            # clearing and Copy prompt, in Chromium (needs playwright, macOS or Linux)
    node tests/address.js          # posting to Slack and other addresses, with stand-ins for them (also needs openssl)
    store/build.sh                 # the zip to upload to the Chrome Web Store

To try a change from this folder, run `bash install.sh`: the extension reloads itself once its toolbars are closed. To
get everything that is merged within about a minute, turn on automatic updates once, see [INSTALL.md](INSTALL.md).
For a release, raise the version in `manifest.json` and `worker.js`.

Page Comments is an independent project. It is not made, endorsed or sponsored by Anthropic, OpenAI, Google or the
makers of OpenCode. Their product names belong to them.
