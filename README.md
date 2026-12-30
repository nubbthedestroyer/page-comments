<p align="center">
  <img src="docs/assets/hero.gif" width="100%" alt="Page Comments. Show your coding agent what you mean. Someone clicks a pale Check out button on a shop's page, writes “Use the green from the logo, with white text” and presses Send. Claude Code gets the comment with the button's source file, changes the code, and the button turns green.">
</p>

<p align="center">
  Page Comments is a Chrome extension for giving feedback to Claude Code and other coding agents.<br>
  Click what's wrong on the page, write a comment, and your agent gets your words, a picture and the element's place in the code.
</p>

<p align="center">
  <a href="#install"><img alt="Chrome 116 or later" src="https://img.shields.io/badge/Chrome-116%2B-2563EB?style=flat&labelColor=18181B&logo=googlechrome&logoColor=white"></a>
  <a href="#install"><img alt="Local add-on for macOS" src="https://img.shields.io/badge/add--on-macOS-2563EB?style=flat&labelColor=18181B&logo=apple&logoColor=white"></a>
  <a href="https://github.com/nubbthedestroyer/page-comments/actions/workflows/test.yml"><img alt="Test status" src="https://github.com/nubbthedestroyer/page-comments/actions/workflows/test.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/license-MIT-2563EB?style=flat&labelColor=18181B"></a>
</p>

<p align="center">
  <a href="#try-the-extension"><img src="docs/assets/button-try.png" height="64" alt="Try the extension: load it in Chrome, no setup"></a>
  &nbsp;
  <a href="#install-on-a-mac"><img src="docs/assets/button-mac.png" height="64" alt="Install on a Mac: send straight to your agent"></a>
</p>

<p align="center">
  <a href="INSTALL.md">Setup guide</a>
  &nbsp;&nbsp;&nbsp;
  <a href="docs/troubleshooting.md">Troubleshooting</a>
  &nbsp;&nbsp;&nbsp;
  <a href="CHANGELOG.md">What's new</a>
  &nbsp;&nbsp;&nbsp;
  <a href="https://github.com/nubbthedestroyer/page-comments/issues">Report a bug</a>
</p>

## See it work

<p align="center">
  <img src="docs/assets/demo.gif" width="100%" alt="A tour of the real extension in five steps. Point: elements are outlined as the mouse moves. Comment: a price and an area of the order summary each get a comment. Review: a list shows both before they go. Send: it asks who gets them. Paste: the copied prompt appears in another coding agent, with both comments and their selectors.">
</p>

## What it does

- **Works in the Chrome you already use.** You stay signed in, so you can comment on pages that an agent's own browser can't open. The agent never gets access to your browser.
- **Finds the code for the agent.** Each comment carries the selector, text, styles and pictures, and on React pages the component names and, where React gives it, the source file and line.
- **Sends to the right agent.** It asks once for each site and never guesses, so one project's comments don't end up in another.
- **Lets agents ask you.** Say “Open localhost:3000 so I can leave comments”. Your agent opens the page and waits for you to press Send.
- **Pastes anywhere.** **Copy prompt** turns your comments into a message for any agent, with nothing to set up.
- **Posts to Slack, or starts an automation**, for the sites you choose. [How to set it up](INSTALL.md#optional-post-comments-to-slack-or-another-web-address).
- **Keeps your comments on your computer** until you hand them over. There is no server, account or tracking ([privacy](PRIVACY.md)).

<p align="center">
  <img src="docs/assets/what-your-agent-gets.png" width="100%" alt="You write one line, your agent gets the rest. Next to the comment “Use the green from the logo, with white text” is what was recorded: the page localhost:3000/cart, the element button.pay, its selector, the React components CheckoutButton, OrderSummary and CartPage, the source file src/cart/CheckoutButton.tsx line 12, its styles and two pictures.">
</p>

## Works with your agent

| Agent | How comments get there | Status |
| --- | --- | --- |
| Claude Code, and Claude Projects threads | Send | Tested in real use |
| Codex, OpenCode, Antigravity | Send | Beta: tested with stand-ins, not yet in real use |
| Anything else | Copy prompt | Works with any agent you can paste to |

## Install

Page Comments isn't in the Chrome Web Store yet, so you load it from this repository.

### Try the extension

This is enough to comment and to use **Copy prompt**.

```sh
git clone https://github.com/nubbthedestroyer/page-comments.git
```

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Press **Load unpacked** and choose the `page-comments/extension` folder.
3. Open a web page and click the extension's icon, or press Option+Shift+C (Alt+Shift+C).

It is tested on macOS and Linux, and hasn't been tried on Windows.

### Install on a Mac

The local add-on saves screenshots and lets **Send** reach your agent. It needs Python 3.9, which comes with Apple's Command Line Tools.

```sh
git clone https://github.com/nubbthedestroyer/page-comments.git
bash page-comments/install.sh
/usr/bin/python3 ~/Documents/page-comments/app/host/setup.py connect claude
```

Then load the extension as above, but choose `~/Documents/page-comments/app/extension`. Start a new Claude Code session and say:

> Open http://localhost:3000 so I can leave page comments.

For another tool, write `codex`, `opencode` or `antigravity` instead of `claude`. The [setup guide](INSTALL.md) covers automatic updates, sending to a session that isn't waiting, and removing it all.

## Docs

[Setup guide](INSTALL.md) · [Troubleshooting](docs/troubleshooting.md) · [Privacy](PRIVACY.md) · [Security](SECURITY.md) · [The comments folder](docs/comments-folder.md) · [How it's built](docs/architecture.md) · [What's proven and what's next](docs/status.md) · [Changelog](CHANGELOG.md)

## Contributing

Bug reports and pull requests are welcome. There is nothing to build: [CONTRIBUTING.md](CONTRIBUTING.md) says how to run a change and test it. Please report security problems [privately](SECURITY.md).

## Licence

[MIT](LICENSE). Page Comments is an independent project. It is not made, endorsed or sponsored by Anthropic, OpenAI, Google or the makers of OpenCode, and their product names belong to them.
