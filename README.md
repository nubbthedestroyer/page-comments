# Page Comments for AI Coding Agents

[![Test](https://github.com/nubbthedestroyer/page-comments/actions/workflows/test.yml/badge.svg)](https://github.com/nubbthedestroyer/page-comments/actions/workflows/test.yml)

Point at anything on a page in your own Chrome, write a comment, and send it straight to Claude or another
coding agent.

![A shop's cart page with the "Check out" button outlined, a comment box under it, and the Page Comments toolbar at the bottom](store/screenshots/1-comment.png)

**Contents:** [Why it exists](#why-it-exists) · [Quick start](#quick-start) · [What you can do](#what-you-can-do) ·
[Which tools it works with](#which-tools-it-works-with) · [How it works](#how-it-works) · [Privacy](#privacy) ·
[Documentation](#documentation) · [Contributing](#contributing) · [Licence](#licence)

## Why it exists

Coding agents that check web pages often use a browser of their own. That gets in the way in two places:

- **Sign-ins.** Claude's built-in browser can't use the logins and saved passwords in your Chrome, so any page behind a
  sign-in is hard to show it.
- **Opening a window.** Claude Projects sometimes has trouble opening a browser window for you to comment in.

Page Comments turns it around. You stay in the Chrome you already use, signed in as you are. You click an element or
drag over an area, say what should change, and press **Send**. The agent gets your words, a picture, and enough
detail to find the element in the code. It never sees your passwords, and needs no access to your browser.

## Quick start

You need Google Chrome 116 or newer. It is not in the Chrome Web Store yet, so you load it from this repository:

    git clone https://github.com/nubbthedestroyer/page-comments.git
    cd page-comments

**Just the extension.** This is enough to comment and paste the result to any agent.

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Press **Load unpacked** and choose the `extension` folder.
3. Click the extension's icon on a web page, click something, write what should change, and press Enter.
4. Press **Copy prompt** and paste it to your agent.

**With the local add-on, on a Mac.** This adds screenshots, saved files, and **Send** straight to an agent.

    bash install.sh
    /usr/bin/python3 ~/Documents/page-comments/app/host/setup.py connect claude

Then load `~/Documents/page-comments/app/extension` as in step 2. [INSTALL.md](INSTALL.md) has every step, the other
tools, and automatic updates.

## What you can do

**Comment**

- Click the extension's icon, or press Option+Shift+C (Alt+Shift+C), on any page. Click an element, or drag over an area.
- Press ↑ to widen the choice to the element around it, and ↓ to go back. Esc pauses, so that you can use the page.
- Click a numbered pin to change or delete that comment.
- Let an agent open a page for you with the toolbar on, and wait for your comments.

**Hand the comments over**

- Press **Send**. The first time on a site it asks who gets the comments, then it remembers. It never guesses, so one
  project's comments don't reach another project's agent. Send only shows up when somebody can get the comments.
- Press **Copy prompt** and paste it to any agent. It holds the comments themselves, so it works without any setup. With
  the add-on it also says exactly which folders hold the screenshots and details. When Send can't reach an agent, the
  toolbar says so and points here.
- Have Send post comments to a web address too, such as a Slack channel's or an automation's. You add it in **Settings**,
  for the sites you choose. This works without the add-on. See
  [INSTALL.md](INSTALL.md#optional-post-comments-to-slack-or-another-web-address).
- Send to a Claude Code cloud session, or start or continue a session in another tool, by pressing Send.

**Keep track**

- Press the comment count, such as **3 comments on 2 pages**, to see what Send and Copy prompt will include. Clear one
  comment, one page or everything there, with Undo. The ✕ next to the count deletes them all, after asking.
- Comments already handed over can be cleared too, so Copy prompt stops repeating them. Their saved files stay.

| What is ready to go | Who gets it |
| --- | --- |
| ![The list of comments that Copy prompt and Send will include](store/screenshots/2-list.png) | ![The settings, with agents and web addresses for this site](store/screenshots/3-settings.png) |

## Which tools it works with

| Tool | Status |
| --- | --- |
| Claude Code, and Claude Projects threads | Tested in real use |
| Codex | Beta |
| OpenCode | Beta |
| Antigravity | Beta |
| Any other agent | Paste what **Copy prompt** gives you |

Beta means the support is built and tested against stand-ins, but not proven in real use yet. The toolbar marks those
tools as beta too.

**On which computers.** The add-on is for a Mac with Google Chrome. The extension alone has no Mac-only parts: it
is tested on Linux with Chromium, and has not been tried on Windows.

## How it works

1. The extension puts a toolbar on the page. When you pick an element it records a picture, and what helps to find the element in the
   code: selector, text, styles, and React component and source file where it can.
2. Send passes your comments to the local add-on, a small Python program that Chrome starts. It saves them in
   `~/Documents/page-comments` and hands them to the agent you chose.
3. The agent reads them, makes the changes, and files the comments as finished.

The folder a comment is in says how far it is:

- `inbox/`: no agent has been given these yet, or the delivery failed
- `sent/`: an agent has them
- `archive/`: finished

Without the add-on, comments go out by Copy prompt or to a web address. **Settings** can also leave them in the page
itself, for an agent that can read it, such as Claude in Chrome.

| Part | What it is |
| --- | --- |
| `extension/` | The Chrome extension: the toolbar, the pictures and the element details. |
| `host/` | The local add-on: `host.py` saves and delivers, `comments_mcp.py` lets coding tools wait for and read comments, `setup.py` connects them, `update.py` installs new versions. |
| `tests/` | Tests for the add-on, and for the real extension in a throwaway browser. |
| `docs/` | How it is built, what is proven, and help when something fails. |
| `store/` | What a Chrome Web Store listing needs. |

## Privacy

There is no server, account or tracking. Comments stay on your computer until you hand them over. Pictures show the page as you
see it, private data included, and they go to the agent you send them to. A web address you add gets no pictures. See
[PRIVACY.md](PRIVACY.md), and [SECURITY.md](SECURITY.md) for what the parts can reach and how to report a problem.

## Documentation

| To | Read |
| --- | --- |
| Install it, connect a tool, post to Slack, update or remove it | [INSTALL.md](INSTALL.md) |
| Fix something that doesn't work | [docs/troubleshooting.md](docs/troubleshooting.md) |
| Understand the saved files, or read them from a script | [docs/comments-folder.md](docs/comments-folder.md) |
| Understand the code | [docs/architecture.md](docs/architecture.md) |
| See what is proven, what isn't, and what comes next | [docs/status.md](docs/status.md) |
| See what changed in each version | [CHANGELOG.md](CHANGELOG.md) |

## Contributing

Bug reports and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) says how to run a change and test it.

## Licence

[MIT](LICENSE). You may use, change and share it, as long as you keep the copyright notice.

Page Comments is an independent project. It is not made, endorsed or sponsored by Anthropic, OpenAI, Google or the
makers of OpenCode. Their product names belong to them.
