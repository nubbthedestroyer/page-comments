# Chrome Web Store listing

Nothing has been submitted. This is what to fill in, tab by tab, in the
[developer dashboard](https://chrome.google.com/webstore/devconsole).

## Store listing tab

**Name** and **summary** come from the manifest. **Category:** Developer Tools. **Language:** English.

**Description**

> Click anything on a web page, write what should change, and hand it to your coding agent.
>
> Page Comments works in the Chrome you already use, signed in as you are. Pick an element or drag over an area and write a comment. Your agent gets your words, plus what it needs to find that spot in the code: the selector, the text, and the React component and source file where the page shows them.
>
> READY RIGHT AWAY
> • Copy prompt puts all your comments in one message. Paste it to any coding agent.
> • Comment on several pages, then hand everything over at once.
> • See what will be included, clear what you don't need, and undo if you change your mind.
> • Post comments to Slack or your own automation, on the sites you choose.
>
> WITH THE FREE MAC ADD-ON
> • Send comments straight to an agent session, with screenshots.
> • Let an agent open a page for you and wait for your comments.
> • Works with Claude Code. Codex, OpenCode and Antigravity are in beta.
> The add-on is a separate, open source download. It needs a Mac and a few commands in a terminal: https://github.com/nubbthedestroyer/page-comments
>
> YOUR DATA
> When you comment, the extension records your words, the page's address and title, a picture of the visible page, details of the element, and basic browser details. It all stays on your computer until you hand it over, and goes only to the agents and addresses you choose. No account, no tracking, no ads. The developer receives nothing.
>
> Page Comments is an independent project. It is not made or endorsed by Anthropic, OpenAI, Google or Slack.

**Graphics**

| Field | File |
| --- | --- |
| Store icon | `store/icon.png` (128x128, with the margin the store asks for) |
| Screenshots | `store/screenshots/`, in the order of their numbers (1280x800, an invented shop) |
| Small promo tile | `store/promo.png` (440x280) |

**Homepage URL:** https://github.com/nubbthedestroyer/page-comments
**Support URL:** https://github.com/nubbthedestroyer/page-comments/issues

## Privacy tab

**Single purpose:** Let a person comment on parts of a web page and hand those comments to their own coding agent.

**Why each permission**

| Permission | Reason |
| --- | --- |
| `activeTab` | Shows the comment toolbar on the page where the person clicks the extension's icon, and takes a picture of the visible page when they pick something to comment on. |
| `scripting` | Puts the comment toolbar into that page. All scripts are part of the extension's package. |
| `storage` | Keeps comments, and the person's settings, on the computer until the comments are handed over. |
| `unlimitedStorage` | Comments that are not handed over yet include pictures of the page, which can pass the normal storage limit. |
| `nativeMessaging` | Hands comments to an optional, open source add-on that the person installs separately. It saves them as files on the computer and passes them to the person's coding agent. The extension works without it. |
| Host permission (`<all_urls>`, optional) | Never asked for at install. If the person installed the add-on and an agent opens a page for them, a page in the extension explains why and asks, so the toolbar can start there without a click. If they add a web address to post comments to, only that one site is asked for, and it is given back when they remove it. |

**Remote code:** No, I am not using remote code.

**Data usage:** tick **Website content** (text, pictures and element details of what the person comments on) and **Web
history** (the address, title and time of pages the person comments on, and no others). The store counts data that only
stays on the computer too. Then tick all three statements under it. They are true: nothing is sold, used for anything else, or used for lending.

**Privacy policy URL:** https://github.com/nubbthedestroyer/page-comments/blob/main/PRIVACY.md

## Distribution tab

Free, all regions. **Unlisted** is the careful start: only people with the link can install it, and it can be made public later.

## Test instructions tab

> No account or sign-in is needed.
> 1. After installing, a welcome page opens. Press "Agree and start".
> 2. Open any website, such as https://example.com, and click the extension's icon.
> 3. Click the heading on the page, type a comment and press Save.
> 4. Press "Copy prompt" and paste into any text field. The message holds your comment and the element's details.
> 5. Press the comment count in the toolbar to see and clear comments.
> The settings button mentions an optional add-on for Mac. Without it, "Send to an agent" is unavailable, and everything above works.

## Making the files

- `build.sh` makes `dist/page-comments-<version>.zip`, without the `key` that fixes the id for local installs.
- `promo.html` is the source of `promo.png` and `icon.png`.

## Before submitting

1. **The repository has to be public.** The privacy policy, the add-on and the support page are all links into it.
2. **The store's extension id.** The store gives the extension a new id as soon as the zip is uploaded, before any
   review. The add-on only answers ids it knows, so put it in `STORE_ID` in `install.sh` and merge that first.
3. **The developer account** needs a publisher name, a verified contact email and 2-step verification.

## Good to know

**The name** leaves "Claude" out on purpose. Anthropic lets others say in plain text what a product works with,
but not use the Claude Code or Anthropic names in a product's name, and other uses of its names need written permission
([source](https://code.claude.com/docs/en/legal-and-compliance)). The store also bars suggesting an endorsement
([source](https://developer.chrome.com/docs/webstore/program-policies/impersonation-and-intellectual-property)).
