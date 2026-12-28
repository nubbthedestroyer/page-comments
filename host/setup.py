#!/usr/bin/python3
"""Connects the Page Comments add-on to the coding tools on this computer.

  setup.py list                         show which comments are new, sent and archived
  setup.py migrate                      sort comments saved by a version before 1.5
  setup.py status                      what is installed and connected
  setup.py connect claude codex ...    add it to these tools (or: all)
  setup.py disconnect claude codex ... take it out again
  setup.py send-to NAME claude SESSION  make Send go to a Claude Code cloud session
  setup.py send-to NAME TOOL FOLDER [SESSION]
                                       make Send start TOOL (codex, opencode or
                                       antigravity) in FOLDER for comments named
                                       NAME, or resume SESSION there
  setup.py stop-sending NAME
  setup.py moved OLD_PROGRAM_FOLDER     point connected tools at this copy instead
"""
import json, os, re, shutil, subprocess, sys

import host

SERVER = os.path.join(host.HERE, "comments_mcp.py")
PY = "/usr/bin/python3"
HOME = os.path.expanduser("~")
CODEX = os.path.join(HOME, ".codex/config.toml")
ANTIGRAVITY = os.path.join(HOME, ".gemini/config/mcp_config.json")


def opencode_file():
    folder = os.path.join(HOME, ".config/opencode")
    return next((p for p in (os.path.join(folder, n) for n in ("opencode.jsonc", "opencode.json")) if os.path.exists(p)),
                os.path.join(folder, "opencode.json"))


def run(*cmd):
    r = subprocess.run(cmd, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    return r.returncode == 0, (r.stdout + r.stderr).strip()


def edit_json(path, change):
    old = open(path).read() if os.path.exists(path) else ""
    try:
        data = json.loads(old) if old.strip() else {}
    except ValueError:
        sys.exit(f"{path} has comments or a mistake in it, so I left it alone. Add the entry from INSTALL.md by hand.")
    change(data)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if old:
        with open(path + ".before-page-comments", "w") as f:
            f.write(old)
    with open(path, "w") as f:
        f.write(json.dumps(data, indent=2, ensure_ascii=False) + "\n")


def opencode_v2():
    ok, version = run("opencode", "--version")
    return ok and not re.search(r"\b[01]\.\d+\.\d+", version)


def claude(on):
    if on:
        run("claude", "mcp", "remove", "--scope", "user", "page-comments")
        return run("claude", "mcp", "add", "--scope", "user", "page-comments", "--", PY, SERVER)
    return run("claude", "mcp", "remove", "--scope", "user", "page-comments")


def codex(on):
    text = open(CODEX).read() if os.path.exists(CODEX) else ""
    clean = re.sub(r"\n*\[mcp_servers\.page-comments(\.env)?\]\n(?:(?!\[).*\n?)*", "\n", text)
    if on:
        clean = (clean.rstrip() + f'\n\n[mcp_servers.page-comments]\ncommand = "{PY}"\nargs = ["{SERVER}"]\ntool_timeout_sec = 1600\n'
                 '\n[mcp_servers.page-comments.env]\nPAGE_COMMENTS_WAIT = "1500"\n').lstrip()
    os.makedirs(os.path.dirname(CODEX), exist_ok=True)
    if text:
        shutil.copy2(CODEX, CODEX + ".before-page-comments")
    with open(CODEX, "w") as f:
        f.write(clean)
    return True, ""


def opencode(on):
    v2 = opencode_v2()

    def change(data):
        servers = data.setdefault("mcp", {})
        if v2:
            servers = servers.setdefault("servers", {})
        servers.pop("page-comments", None)
        if on:
            entry = {"type": "local", "command": [PY, SERVER], "environment": {"PAGE_COMMENTS_WAIT": "1500"}}
            servers["page-comments"] = entry if v2 else {**entry, "enabled": True, "timeout": 1600000}
    edit_json(opencode_file(), change)
    return True, ""


def antigravity(on):
    def change(data):
        servers = data.setdefault("mcpServers", {})
        servers.pop("page-comments", None)
        if on:
            servers["page-comments"] = {"command": PY, "args": [SERVER], "env": {"PAGE_COMMENTS_WAIT": "1500"}, "timeoutSeconds": 1600}
    edit_json(ANTIGRAVITY, change)
    return True, ""


TOOLS = {"claude": claude, "codex": codex, "opencode": opencode, "antigravity": antigravity}


def installed(tool):
    if tool == "antigravity":
        return os.path.isdir("/Applications/Antigravity.app") or bool(shutil.which("agy"))
    return bool(shutil.which(tool))


def connected(tool):
    if tool == "claude":
        return installed(tool) and run("claude", "mcp", "get", "page-comments")[0]
    path = {"codex": CODEX, "opencode": opencode_file(), "antigravity": ANTIGRAVITY}[tool]
    return os.path.exists(path) and "comments_mcp.py" in open(path).read()


def moved(old):
    """Points the tools that used the copy in the old folder at this one."""
    before = os.path.join(old, "host/comments_mcp.py")
    done = []
    if installed("claude") and before in run("claude", "mcp", "get", "page-comments")[1]:
        ok, said = claude(True)
        done.append("claude" if ok else f"claude (failed: {said})")
    for tool, path in {"codex": CODEX, "opencode": opencode_file(), "antigravity": ANTIGRAVITY}.items():
        text = open(path).read() if os.path.exists(path) else ""
        if before in text:
            shutil.copy2(path, path + ".before-page-comments")
            with open(path, "w") as f:
                f.write(text.replace(before, SERVER))
            done.append(tool)
    return done


def main(args):
    if not args or args[0] in ("-h", "--help", "help"):
        return print(__doc__)
    what, rest = args[0], args[1:]
    if what == "status":
        for tool in TOOLS:
            print(f"{tool}{' (beta)' if tool in host.LABEL else ''}: {'installed' if installed(tool) else 'not installed'}, {'connected' if connected(tool) else 'not connected'}")
        print(f"Comments are saved in {host.root_path()}")
        for name, t in host.targets().items():
            print(f"Send \"{name}\" to: {t if isinstance(t, str) else ' '.join(filter(None, (t['tool'], t['folder'], t.get('session') or '(new session)')))}")
    elif what == "list":
        for stage in host.STAGES:
            folders = host.batch_folders(stage)
            print(f"{stage}/ {len(folders)}")
            for folder in folders if stage != "archive" else []:
                s = host.status(folder)
                last = (s.get("deliveries") or [{}])[-1]
                print(f"  {folder}\n    {s.get('comments', '?')} for {s.get('for') or 'anyone'}, saved {s.get('saved_at', 'earlier')}"
                      + (f", sent {s['sent_at']}" if s.get("sent_at") else "") + (f", last try failed: {last['error']}" if last.get("error") else ""))
    elif what == "migrate":
        print(f"Sorted {host.migrate()} older batches.")
    elif what in ("connect", "disconnect") and rest:
        for tool in [t for t in TOOLS if installed(t)] if rest == ["all"] else rest:
            if tool not in TOOLS:
                sys.exit(f"I don't know {tool}. Choose from {', '.join(TOOLS)}.")
            ok, said = TOOLS[tool](what == "connect")
            print(f"{tool}: {what + 'ed' if ok else 'failed: ' + said}")
        print("Restart the tool, or start a new session in it, to pick this up.")
    elif what == "moved" and len(rest) == 1:
        print(f"Now using this copy: {', '.join(moved(rest[0])) or 'no tool was connected to the old one'}.")
    elif what == "send-to" and len(rest) == 3 and rest[1] == "claude":
        if not host.good_target(rest[2]):
            sys.exit("That needs a cloud session id, such as session_01AbC.")
        host.add_target(rest[0], rest[2])
        print(f"Send now reaches that session for \"{rest[0]}\".")
    elif what == "send-to" and len(rest) in (3, 4):
        name, tool, folder = rest[0], rest[1], os.path.abspath(os.path.expanduser(rest[2]))
        target = {"tool": tool, "folder": folder, **({"session": rest[3]} if len(rest) == 4 else {})}
        if not host.good_target(target):
            sys.exit(f"That needs one of {', '.join(host.TOOLS)}, a folder that exists and, if you give one, a session id.")
        host.add_target(name, target)
        print(f"Choose \"{name}\" in the toolbar's settings, or when Send asks, to send comments there.")
    elif what == "stop-sending" and len(rest) == 1:
        host.add_target(rest[0], None)
        print(f"Send no longer starts anything for \"{rest[0]}\".")
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main(sys.argv[1:])
