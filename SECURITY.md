# Security

## Reporting a problem

Please report it privately: open the [Security tab](https://github.com/nubbthedestroyer/page-comments/security) of this
repository and press **Report a vulnerability**. Don't open a public issue for it. Say which version you have and how to
repeat the problem. Only the newest version gets fixes.

## What each part can reach

| Part | Can reach | Limits |
| --- | --- | --- |
| Extension | The page where you click its icon, while that tab stays on the same site | It can start by itself on pages an agent opens only after you press **Allow**. For a web address you add, it asks for that one site. |
| Local add-on | Your files, as any program you run | Chrome starts it only for this extension's id. It writes comments to the comments folder, and starts only the tools you connected. |
| MCP server | The comments folder | It runs inside your coding tool and talks to it over stdin and stdout. It opens no network port. |
| Updater | This repository, through `git` | Off until you turn it on. |

## Worth knowing before you use it

- **Text from a page can try to instruct your agent.** A page you comment on could hold text written to mislead an AI. Comments
  are marked so that an agent can tell your words from the page's, and the instructions that go with them say to ignore
  the rest. That lowers the risk but can't rule it out, so keep your agent's own approval prompts on.
- **Pictures show what you see**, private data included. They go to the agent you send to.
- **A web address you add works like a password.** Anyone who has it can post to it. The extension keeps it in its own storage and
  shows the toolbar only its host name.
- **Automatic updates run whatever is on `main`**, or on the branch you follow. Turn them on only if you trust everyone who can change it.
- **Comments left in the page** without the add-on can be read by that page's own scripts.

[PRIVACY.md](PRIVACY.md) says what is recorded and who gets it.
