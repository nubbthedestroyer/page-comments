# Changelog

The newest version is first. The number is the one in `extension/manifest.json`.

## 1.12.0 (2026-12-29)

- A welcome page says what is recorded and where it goes. Nothing is recorded until you agree there. If you have
  commented with an earlier version, you won't see it.
- The settings link to the add-on when it is missing.

## 1.11.0 (2026-12-29)

- The comment count has an ✕ that deletes every comment, after asking, with Undo.

## 1.10.0 (2026-12-28)

- Send can also post comments to Slack or another web address, for the sites you choose. This works without the add-on.

## 1.9.0 (2026-12-28)

- `update.py auto` installs new versions by itself, and `update.py follow` tries a branch before it is merged.
- The extension reloads itself whenever its installed files change, once its toolbars are closed.
- **Check for updates** in the settings.

## 1.8.0 (2026-12-28)

- A **Settings** button replaces the box for choosing an agent. You can connect a Claude session there by pasting its link.
- **Send** shows only when somebody can get the comments, and says who.
- The comment count shows what Copy prompt will include, and clears one comment, one page or everything, with Undo.
- The copied prompt explains itself to an agent that knows nothing about Page Comments, and says where the files are.

## 1.7.0 (2026-12-28)

- Send asks once per site who gets the comments, instead of using one default for every project.
- When nobody got the comments, the toolbar says so, and Copy prompt holds the comments themselves.
- The program moved from `~/page-comments` to `~/Documents/page-comments/app`.
- Fixed: Chrome could keep running an old background script after an update, so that Send told nobody.

## 1.6.0 (2026-12-28)

- **Copy prompt** button.

## 1.5.0 (2026-12-28)

- The first version in this repository. Comments are sorted into `inbox/`, `sent/` and `archive/`.
