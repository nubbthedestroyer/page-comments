# Where things stand

For whoever picks this up next. Last updated 2026-12-29, version 1.12.0.

## Proven

- Commenting, sending and saving with the real extension, in Chromium, by automated clicks.
- On a real Mac: saving from Chrome, and Send waking a Claude Projects thread (version 1.3), and Claude Code waiting through
  the MCP server and getting the comments (version 1.4). The inbox, sent and archive folders came in 1.5.
- `tests/test_host.py`: folders, status, failed deliveries, a waiting tool, and sorting of older comments.
- `tests/address.js`: posting to a web address, with stand-ins for Slack and an automation. Chrome's own permission question
  was checked by hand in Chromium, both answers.

## Not proven

- **Posting to the real Slack**: the message follows Slack's documentation, but no real channel has had one yet.
- **Codex and OpenCode**: the MCP server and Send worked with Codex 0.180.0 and OpenCode 1.19.6 against a stand-in for the
  AI model, on version 1.4. No real session yet.
- **Antigravity**: only its command line was checked, with a stand-in for `agy`.
- **Claude in Chrome reading comments left in the page**, when the add-on is missing: the page side works, but Claude in Chrome
  itself has not been tried.
- **Windows and Linux**: `install.sh` is for macOS only.

When one is proven, take it out of `LABEL` in `host/host.py` to drop its beta mark in the toolbar, and update the
table in the README, INSTALL.md and `setup.py status`.

## Worth knowing

- `codex exec` cancels MCP tools that have no annotations, because nobody is there to approve them. The ones in
  `comments_mcp.py` must stay truthful.
- Codex gives up on an MCP call after 60 seconds by default. `setup.py connect` raises that.
- Chrome reads an unpacked extension's page scripts and manifest from disk, but keeps running the old background script
  until the extension is reloaded. Restarting Chrome does not help, and neither does loading a new folder. On 2026-12-28 this hid the old "Wake it" box, so Send saved
  comments and told nobody. Since 1.7 that script is `worker.js`, a new
  name so that Chrome drops the old one. It carries its own `VERSION` and reloads itself when `host.py` finds a
  newer one on disk. The test checks that the two versions match.
- Since 1.9 a reload follows `host/build.txt`, a checksum that `install.sh` writes last, so a change shows up without a new
  version number. `host.py` tells the extension when it changes, and also starts `host/update.py`, so updates come only
  while Chrome is open.
- Comments without a name go to nobody. Before 1.7 they went to one default session, whatever the site, which could hand one
  project's comments to another.
- Web addresses (1.10) are the extension's job, not the add-on's, so that somebody with only the store version can use them.
  Each comment goes to the addresses ticked for the site it was made on, whatever page Send is pressed on. Chrome
  asks for permission only right after a click, so `addAddress` must ask before it waits for anything.
- `setup.py connect claude` lets Claude wait for and read comments. It does not make Send reach anyone by itself: that takes a
  tool that is waiting right now, or a saved target. Until 1.8 the toolbar showed Send and "asks on Send" anyway, with
  nobody to ask about. Now Send is hidden then, and Copy prompt leads.
- `key` in the manifest keeps the local extension id fixed, which the add-on checks. The private half was not kept, so the
  store will give another id.
- The page can read whatever is put into it. Treat everything but the Comment lines as untrusted.

## Next

**Updates for many computers.** `host/update.py` is for developers: it needs git. Everybody else
gets the extension from the Chrome Web Store, and Chrome updates it at startup and every few hours
([source](https://developer.chrome.com/docs/extensions/develop/concepts/extensions-update-lifecycle)). `worker.js` already
handles that: it loads a waiting store update once the toolbars are closed, and the settings button asks Chrome to look.
Neither has run against the real store. The store doesn't update the local add-on, so that needs a signed installer with
its own updates, and the extension has to keep working with older add-ons.

The Chrome Web Store: `store/listing.md` has the text for every field, and under "Before submitting" what is still
missing. Nothing has been submitted. `welcome.html` (1.12) is there because the store wants a clear yes inside the extension
before it records anything ([source](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq)). When
what is recorded or where it goes changes, that page, `PRIVACY.md`, the listing and the store's privacy tab change together,
and people who already agreed have to be told.
