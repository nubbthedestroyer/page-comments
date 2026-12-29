# Chrome Web Store listing

Nothing has been submitted. This is what to fill in, field by field.

**Name:** Page Comments for AI Coding Agents

**Summary** (from the manifest): Point at anything on a page in your own signed-in Chrome, write a comment, and send
it to Claude or another coding agent.

**Category:** Developer Tools. **Language:** English.

**Description**

> Show your coding agent what you mean, in the Chrome you already use.
>
> Claude's built-in browser can't use your Chrome logins, and Claude Projects sometimes has trouble opening a browser
> window. With Page Comments you stay in your own signed-in Chrome: click an element or drag over an area, write
> what should change, and press Send. Your agent gets your words, a picture, and the details it needs to find that
> element in the code.
>
> Works with Claude Code and Claude Projects. Codex, OpenCode and Antigravity are in beta.
>
> You can also have Send post your comments to a Slack channel or start an automation.
>
> Sending straight to an agent needs a small free add-on on your Mac. No account, no server, no tracking.
>
> An independent project, not made or endorsed by Anthropic, OpenAI or Google.

**Single purpose:** Let a person comment on parts of a web page and hand those comments to their own coding agent.

**Why each permission**

| Permission | Reason |
| --- | --- |
| `activeTab` | Show the toolbar on, and take a picture of, the page where the person clicks the icon. |
| `scripting` | Put the toolbar on that page. |
| `storage` | Keep comments until they are sent. |
| `unlimitedStorage` | The pictures in unsent comments can pass the normal limit. |
| `nativeMessaging` | Hand comments to the local add-on, which saves them and passes them to the agent. |
| `<all_urls>`, optional | Asked for only when an agent first opens a page for the person, so the toolbar can start there without a click. When the person adds a web address to post comments to, only that one site is asked for. |

**Remote code:** none. **Data types to tick:** website content; personal communications no; web history no (only the
address of a page the person comments on, which falls under website content and should be described as such).

## Files

- `build.sh` makes `dist/page-comments-<version>.zip`, without the `key` that fixes the id for local installs.
- `screenshots/`: 1280x800, made with an invented shop. Taken with version 1.11.
- Icon: `extension/icons/128.png`.

## Before submitting

1. **A public privacy policy address.** The form asks for a link, and `PRIVACY.md` in this repository can be it once
   the repository is public.
2. **A public place to get the add-on.** Store users need `install.sh` and `host/`. A public repository covers that for people
   who know git; everyone else needs a real installer, see `docs/status.md`.
3. **The store's extension id.** The store gives the extension a new id. Installs need it, so put it in `STORE_ID` in
   `install.sh` before release.
4. **The name.** It leaves "Claude" out on purpose. Anthropic lets others say in plain text what a product works with,
   but not use the Claude Code or Anthropic names in a product's name, and other uses of its names need written permission
   ([source](https://code.claude.com/docs/en/legal-and-compliance)). The store also bars suggesting an endorsement
   ([source](https://developer.chrome.com/docs/webstore/program-policies/impersonation-and-intellectual-property)).
