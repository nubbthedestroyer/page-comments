#!/usr/bin/python3
"""Installs new versions of Page Comments from its git repository.

  update.py                 install the newest version now
  update.py auto            also do it by itself, about a minute after each change
  update.py manual          stop doing it by itself
  update.py follow BRANCH   take versions from this branch, to try one before it is merged.
                            It goes back to main when the branch is deleted
  update.py status          what is installed, and how the last update went

It keeps its own copy of the repository in source/, next to this folder, and
never touches another one. host.py runs "check" while Chrome is open. It does
nothing until somebody has run "auto".
"""
import contextlib, fcntl, json, os, subprocess, sys

import host

APP = os.path.dirname(host.HERE)
SOURCE = os.path.join(APP, "source")
STATE = os.path.join(host.HERE, "update.json")
DEFAULTS = {"repo": "https://github.com/nubbthedestroyer/page-comments.git", "branch": "main", "auto": False}


def state():
    try:
        with open(STATE) as f:
            return {**DEFAULTS, **json.load(f)}
    except (OSError, ValueError):
        return dict(DEFAULTS)


def keep(**changes):
    new = {**state(), **changes}
    with open(STATE + ".new", "w") as f:
        json.dump(new, f, indent=2)
    os.replace(STATE + ".new", STATE)


def run(*cmd, timeout=120):
    # Nobody is there to type a password, so a missing sign-in has to fail at once.
    r = subprocess.run(cmd, capture_output=True, text=True, stdin=subprocess.DEVNULL, timeout=timeout,
                       env={**os.environ, "GIT_TERMINAL_PROMPT": "0"})
    if r.returncode:
        raise RuntimeError((r.stderr or r.stdout).strip()[-400:] or f"{cmd[0]} stopped with {r.returncode}")
    return r.stdout.strip()


def newest(branch):
    out = run("git", "ls-remote", state()["repo"], "refs/heads/" + branch, timeout=30)
    return out.split()[0] if out else None


def install(commit, older):
    if not os.path.isdir(os.path.join(SOURCE, ".git")):
        run("git", "init", "-q", SOURCE)
    run("git", "-C", SOURCE, "fetch", "-q", "--depth=1", state()["repo"], commit)
    run("git", "-C", SOURCE, "checkout", "-q", "--force", "--detach", commit)
    # A broken add-on could not fetch its own repair, so look before replacing the one that works.
    for name in ("host.py", "update.py"):
        with open(os.path.join(SOURCE, "host", name)) as f:
            compile(f.read(), name, "exec")
    with open(os.path.join(SOURCE, "extension", "manifest.json")) as f:
        version = json.load(f)["version"]
    number = lambda v: [int(n) for n in (v or "0").split(".")]
    if not older and number(version) < number(host.version()):
        raise RuntimeError(f"It is {version}, older than the {host.version()} you have. To go back anyway, run follow with that branch.")
    run("bash", os.path.join(SOURCE, "install.sh"))
    return version


@contextlib.contextmanager
def alone(wait=True):
    """One at a time: two Chrome profiles can both look, while somebody runs this by hand."""
    with open(os.path.join(host.HERE, "update.lock"), "w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | (0 if wait else fcntl.LOCK_NB))
        yield


def update(by_itself=False, again=True, older=False):
    """Returns what happened, in words. By itself, it tries a commit that failed only once. With again,
    it installs one that is already here once more. Call it inside alone()."""
    s = state()
    if by_itself and not s["auto"]:
        return "Automatic updates are off."
    try:
        commit = newest(s["branch"])
        if not commit and s["branch"] != "main":  # merged and deleted
            keep(branch="main")
            s, commit = state(), newest("main")
        if not commit:
            raise RuntimeError("It has no main branch.")
    except Exception as e:  # offline, or no sign-in: the next check tries again
        keep(error=f"Could not reach the repository: {e}")
        raise
    if not again and commit == s.get("commit"):
        if s.get("error"):
            keep(error=None)
        return "Already the newest version."
    if by_itself and commit == s.get("failed"):
        return "This version failed to install before."
    try:
        version = install(commit, older)
    except Exception as e:
        keep(failed=commit, error=f"Could not install {commit[:7]}: {e}")
        raise
    keep(commit=commit, version=version, at=host.now(), failed=None, error=None)
    return f"Installed {version} ({commit[:7]} from {s['branch']})."


def start_check():
    """For host.py: looks for a new version in the background, away from the pipe to Chrome."""
    return subprocess.Popen([sys.executable, os.path.abspath(__file__), "check"], stdin=subprocess.DEVNULL,
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)


def main(args):
    what = args[0] if args else "now"
    if what == "status" and len(args) == 1:
        s = state()
        print(f"Version {host.version()}, from {s['branch']}{' at ' + s['commit'][:7] if s.get('commit') else ''}. "
              f"Automatic updates are {'on' if s['auto'] else 'off'}.")
        if s.get("error"):
            print(s["error"])
        return
    if what == "check" and len(args) == 1:
        with contextlib.suppress(BlockingIOError), alone(wait=False):
            print(update(by_itself=True, again=False))
        return
    if what not in ("now", "auto", "manual", "follow") or len(args) != (2 if what == "follow" else min(len(args), 1)):
        sys.exit(__doc__)
    with alone():
        if what == "manual":
            keep(auto=False)
            return print("New versions are installed only when you run this.")
        if what == "follow":
            if not newest(args[1]):
                sys.exit(f"There is no branch called {args[1]}.")
            keep(branch=args[1])
        print(update(older=what == "follow"))
        if what == "auto":
            keep(auto=True)
            print(f"From now on, new versions on {state()['branch']} install themselves while Chrome is open.")


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except (RuntimeError, OSError, ValueError, SyntaxError, subprocess.TimeoutExpired) as e:
        sys.exit(str(e))
