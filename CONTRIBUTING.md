# Contributing

Bug reports, ideas and pull requests are welcome. For a security problem, follow [SECURITY.md](SECURITY.md) instead of
opening an issue.

## Reporting a bug

Say which version you have (**Settings** in the toolbar shows it), your system and Chrome version, which coding tool, what
you did, and what the toolbar said. Leave out private pages, and check pictures before you attach them:
they show the page as you saw it. [docs/troubleshooting.md](docs/troubleshooting.md) may already have the answer.

## Running a change

There is nothing to build. The extension is plain JavaScript, and the add-on uses only Python's standard library.

- **On a Mac, with the add-on:** run `bash install.sh`. It copies your folder over the installed one, and the extension
  reloads itself once its toolbars are closed. If automatic updates are on, the next new version replaces your change, so turn them off
  first with `update.py manual`.
- **The extension alone:** load the `extension` folder in `chrome://extensions`, and press the arrow on its card after each change.

[docs/architecture.md](docs/architecture.md) explains the parts, and "Worth knowing" in [docs/status.md](docs/status.md)
lists traps that already cost somebody time.

## Testing

    python3 tests/test_host.py     # the add-on, about 10 seconds. GitHub runs this on every pull request
    node tests/clear.js            # clearing and Copy prompt
    node tests/address.js          # posting to Slack and other addresses, with stand-ins (needs openssl)
    node tests/welcome.js          # nothing is recorded before the person agrees
    node tests/browser.js          # installing, sending, updating: the whole thing

All but the first drive the real extension in a throwaway browser on macOS or Linux, and don't touch your own Chrome. They need
Playwright:

    npm i --no-save playwright playwright-core && npx playwright install chromium

`tests/browser.js` needs `CHROME` set to a Chromium or Chrome for Testing program, and the full git history, because it
upgrades from an old version. The browser tests run only by hand, so say in the pull request which ones you ran.

## Before you open a pull request

- **Keep the version numbers the same** in `extension/manifest.json` and `extension/worker.js`. A test checks it. Raise both for a
  release, along with the number in `tests/browser.js`, and add the version to [CHANGELOG.md](CHANGELOG.md).
- **Keep text from web pages apart from the person's words.** Only the comment is the person's. Everything else was
  written by a page and must never be passed on as an instruction.
- **Send only where the person chose.** If it isn't clear who should get a comment, ask or say so. Never guess.
- **No new dependencies** in `extension/` or `host/`, and nothing newer than Python 3.9 in `host/`, which is what a Mac has.
- **Update the docs** in the same pull request, `PRIVACY.md` too if a change affects what is recorded or where it goes.
- Write what people see in plain words, and say what they can do when something fails.
