# How Page Comments is built

For somebody about to change the code. [status.md](status.md) lists what is proven and the traps found so far.

## The parts

    Chrome                                          This computer
    ┌───────────────────────────────┐               ┌──────────────────────────────────────┐
    │ page: picker.js, components.js│               │ host/host.py ──► the comments folder │
    │        │ messages             │ native        │    │                    ▲            │
    │        ▼                      │ messaging     │    │ starts or tells    │ reads      │
    │ worker.js ────────────────────┼──────────────►│    ▼                    │            │
    │        │                      │               │ coding tool ──► host/comments_mcp.py │
    └────────┼──────────────────────┘               └──────────────────────────────────────┘
             └──► web addresses, such as Slack

| File | Job |
| --- | --- |
| `extension/picker.js` | The toolbar, picking, the comment box, settings and Copy prompt. It draws in a closed shadow root, so the page's styles don't reach it. |
| `extension/components.js` | Runs in the page's own world, the only place React's data is visible, and answers with component names and the source file. |
| `extension/worker.js` | The background script: puts the toolbar on a page, takes pictures, talks to the add-on, posts to web addresses, and loads new versions. |
| `extension/setup.html` | Asks for permission to open pages with the toolbar already on. |
| `host/host.py` | Chrome starts it for each request, and once more to keep watch. It saves comments and delivers them. |
| `host/comments_mcp.py` | The MCP server that a coding tool starts, with four tools to open a page, wait, read and finish. |
| `host/setup.py` | Command line: connects tools and chooses where Send goes. |
| `host/update.py` | Command line and background check: installs new versions from git. |
| `install.sh` | Copies everything into place and registers the add-on with Chrome. |

## What happens on Send

1. **Pick.** `picker.js` describes the element (selector, text, styles, HTML without what was typed into fields) and asks `worker.js` for a picture.
   The comment goes into `chrome.storage.local`, so it survives a reload and can wait with comments from other pages.
2. **Choose.** If no agent is chosen for the site, the toolbar asks. The answer is kept for that site.
3. **Save.** `worker.js` sends the comments to `host.py`, which writes one folder for each page and piece of work under
   `inbox/`. It writes to a hidden folder first and renames it, so nobody sees half a batch.
4. **Deliver.** `host.py` picks the first that fits:
   - A tool that is waiting under that name through `comments_mcp.py` takes the folder itself.
   - A saved Claude session gets a message through the `claude` command.
   - A saved Codex, OpenCode or Antigravity target is started in its folder.
   - Otherwise nobody is told, and the toolbar says so and points at Copy prompt.
5. **Record.** The batch moves to `sent/`, or back to `inbox/` when delivery failed. `status.json` notes each try.
6. **Post.** At the same time as step 3, `worker.js` posts to the web addresses ticked for each comment's site. The add-on has no part in this.

Copy prompt does steps 1 and 3 only, then builds the text in `picker.js`.

## Messages to the add-on

`worker.js` and `host.py` use Chrome's native messaging: a length, then JSON, over stdin and stdout.

| Request `type` | Answer |
| --- | --- |
| `names` | Version, build, who can get comments, who is waiting, and where the folders are |
| `save` | Saves `comments`, and delivers them if `wake` is true. One entry for each piece of work, with its folders and any error |
| `target` | Connects a Claude session under a name, or removes that name |
| `update` | Installs the newest version |
| `watch` | Stays open, and sends `open` when an agent wants a page opened and `version` when the installed files change |

An add-on and an extension of different versions can meet, because the Chrome Web Store updates only the extension. Add fields rather than change
what one means, and cope with an answer that lacks them.

## What is stored

| Where | What |
| --- | --- |
| `chrome.storage.local` | `comments` not handed over yet, `last` handed-over ones for Copy prompt, `nameBySite`, `addresses`, `onPage`, `renewed` |
| `chrome.storage.session` | Tabs with the toolbar `open`, and `tabNames` for pages an agent opened |
| `inbox/`, `sent/`, `archive/` | The comments. [comments-folder.md](comments-folder.md) describes them |
| `_claude/` in the comments folder | `targets.json` (names and where they go), `waiting/` (one file for each waiting tool), `open/` (requests to open a page), `runs/` (output of started tools) |
| `app/host/` | `inbox-path.txt` (where comments are saved), `build.txt` (a checksum that triggers a reload), `update.json` (updater settings) |

## Rules the code relies on

- **Only the Comment lines are the person's words.** Page text stays in the files, marked as such, and out of the message that
  wakes an agent.
- **Never guess who gets comments.** Several projects share one computer. Comments without a name go to nobody.
- **No query strings** in folder names, in prompts or to web addresses, because they can hold tokens. The full address is
  only in the saved files.
- **Moving a folder is the lock.** Whoever renames a batch or a request first has it.
- **Ask for permission right after a click.** Chrome refuses otherwise, so `addAddress` asks before it waits for anything.

## Updates and ids

`key` in the manifest fixes the id of local installs, `clffbconolbenkgpaplcghfjajkcdgnn`, which `install.sh` allows to start
the add-on. It is a public key, not a secret. `store/build.sh` removes it, because the store gives its own id. That id has to go into
`STORE_ID` in `install.sh`.
