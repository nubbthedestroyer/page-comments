# When something doesn't work

Two commands answer most questions:

    /usr/bin/python3 ~/Documents/page-comments/app/host/setup.py status     # which tools are connected
    /usr/bin/python3 ~/Documents/page-comments/app/host/setup.py list       # where your comments are, and why a delivery failed

Your comments are safe while you look: a Send that fails keeps them, and **Copy prompt** works without any of this.

## The toolbar

| What you see | Why, and what to do |
| --- | --- |
| The icon says **n/a** | Chrome keeps extensions off its own pages and the Chrome Web Store. Try it on an ordinary web page. |
| The icon says **new** | A new version is ready. Close the comment toolbar and it loads. |
| "Page Comments was updated. Press reload on its card…" | Do that in `chrome://extensions`, then refresh the page. Restarting Chrome is not enough. |
| Nothing happens after an update | Refresh the page. A page that was already open still has the old toolbar. |
| You can't click the page | Picking is on. Press Esc to pause it, and **Pick** to go on. |
| No React component or source file is recorded | They show up only on React pages, and the source file only in development builds of some React versions. The selector and text are always there. |
| "No picture this time, but the element is recorded." | Chrome refused the picture. The comment still works. Delete it and pick again if the picture matters. |

## Send

| What you see | Why, and what to do |
| --- | --- |
| There is no Send button | Nobody can get the comments yet. Connect a session or add a web address in **Settings**, or use **Copy prompt**. |
| "This needs the local add-on, which isn't answering" | Run `bash install.sh`. If you did, check that `/usr/bin/python3 --version` works and that you use Google Chrome, not another browser: the installer registers the add-on only there. |
| "Saved, but no agent was told" | Nothing is set up or waiting for that name. Paste **Copy prompt** to your agent, or connect it in **Settings**. |
| "Claude Code is not installed on this computer" | Send reaches a Claude session through the `claude` command. Install Claude Code and sign in. |
| An error from the Claude session | The session may have ended or been replaced. Remove it in **Settings** and connect the new link. |
| "The tool that was waiting did not pick them up." | It stopped waiting. Ask it to read the page comments, or press **Copy prompt**. |
| "… command is not installed on this computer" | The add-on looks in the usual places, such as `~/.local/bin` and `/opt/homebrew/bin`. Install the tool there. |
| Codex, OpenCode or Antigravity started but did nothing | Read the newest file in `~/Documents/page-comments/_claude/runs`. |

## Slack and other web addresses

| What you see | Why, and what to do |
| --- | --- |
| "Not added. Chrome needs your permission" | Add it again and press **Allow**. |
| "… answered 404" or another number | The address refused the message. It may have been removed: make a new one, and replace it in **Settings**. |
| It works on one site only | That is on purpose. Tick the address in **Settings** on each site that should use it. |
| Discord or Microsoft Teams refuses it | They expect another message shape. Put an automation in between. |

## The coding tool

| What you see | Why, and what to do |
| --- | --- |
| It doesn't know about page comments | Start a new session after `setup.py connect`. Then check `setup.py status`. |
| "Chrome did not pick it up" | Open Chrome, and check in `chrome://extensions` that the extension is on. You can also open the page and click its icon yourself. |
| "… has comments or a mistake in it, so I left it alone" | `setup.py` doesn't edit a settings file it can't read. Add the entry by hand, see [INSTALL.md](../INSTALL.md#setting-it-up-by-hand). |

## Updates

`update.py status` says which version you have and why the last update failed. "Could not reach the repository" means that you are
offline or `git` isn't working. When a version fails to install, the working one stays, and the next version is tried.

Still stuck? [Open an issue](https://github.com/nubbthedestroyer/page-comments/issues), without private pages or web addresses in it.
