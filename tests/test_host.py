"""Tests the local add-on with stand-in tools, in a temporary folder. Touches nothing in your home folder."""
import fcntl, json, os, shutil, struct, subprocess, sys, tempfile, time, unittest

SOURCE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "host")
PNG = "data:image/png;base64,iVBORw0KGgo="
FAKE = {"codex": 'sleep 8', "opencode": 'echo "Session not found"; exit 1', "agy": "true",
        "claude": 'cat > "$HOME/told.txt"; echo \'{"ok": true}\''}


def comment(name, url="https://shop.example.com/cart?token=1"):
    return {"kind": "element", "for": name, "comment": "do " + (name or "none"), "page": {"url": url, "title": "Cart"},
            "viewport": {"width": 1, "height": 1, "scrollY": 0}, "elements": [], "images": {"crop": PNG, "full": PNG}}


class Host(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.tmp)
        self.host, self.root, self.bin = (os.path.join(self.tmp, n) for n in ("host", "comments", "home/.local/bin"))
        shutil.copytree(SOURCE, self.host, ignore=shutil.ignore_patterns("__pycache__", "inbox-path.txt"))
        os.makedirs(self.bin)
        with open(os.path.join(self.host, "inbox-path.txt"), "w") as f:
            f.write(self.root)
        for name, body in FAKE.items():
            path = os.path.join(self.bin, name)
            with open(path, "w") as f:
                f.write("#!/bin/bash\n" + body + "\n")
            os.chmod(path, 0o755)
        self.env = {**os.environ, "HOME": os.path.join(self.tmp, "home")}

    def ask(self, message):
        data = json.dumps(message).encode()
        r = subprocess.run([sys.executable, os.path.join(self.host, "host.py")], input=struct.pack("=I", len(data)) + data,
                           capture_output=True, env=self.env)
        return json.loads(r.stdout[4:])

    def send(self, *comments, wake=True):
        reply = self.ask({"type": "save", "wake": wake, "comments": comments})
        self.assertTrue(reply["ok"], reply)
        return reply["batches"]

    def setup(self, *args):
        return subprocess.run([sys.executable, os.path.join(self.host, "setup.py"), *args], capture_output=True, text=True, env=self.env)

    def status(self, folder):
        with open(os.path.join(self.root, folder, "status.json")) as f:
            return json.load(f)

    def target(self, name, value):
        os.makedirs(os.path.join(self.root, "_claude"), exist_ok=True)
        with open(os.path.join(self.root, "_claude/targets.json"), "w") as f:
            json.dump({name: value}, f)

    def test_says_where_things_are(self):
        self.assertEqual(self.ask({"type": "names"})["folders"], {"comments": self.root, "program": self.tmp})

    def test_versions_match(self):
        extension = os.path.join(os.path.dirname(SOURCE), "extension")
        with open(os.path.join(extension, "manifest.json")) as f:
            version = json.load(f)["version"]
        with open(os.path.join(extension, "worker.js")) as f:
            self.assertIn(f'const VERSION = "{version}";', f.read())

    def test_no_name_goes_to_nobody(self):
        self.target("Project chat", "session_ABC")
        marks = os.path.join(self.root, "_claude/waiting")
        os.makedirs(marks)
        with open(os.path.join(marks, "1"), "w") as f:
            f.write("Other project\nclaude-code")
        [b] = self.send(comment(""))
        self.assertEqual((b["woke"], b["error"], b["for"]), (False, None, ""))
        self.assertTrue(b["folders"][0].startswith("inbox/"))
        self.assertFalse(os.path.exists(os.path.join(self.tmp, "home/told.txt")))

    def test_claude_session_by_command(self):
        self.assertEqual(self.setup("send-to", "Shop chat", "claude", "nonsense").returncode, 1)
        self.assertEqual(self.setup("send-to", "Shop chat", "claude", "session_ABC").returncode, 0)
        self.assertTrue(self.send(comment("Shop chat"))[0]["woke"])

    def test_moved_tools_use_the_new_copy(self):
        path = os.path.join(self.tmp, "home/.codex/config.toml")
        os.makedirs(os.path.dirname(path))
        with open(path, "w") as f:
            f.write('model = "x"\n[mcp_servers.page-comments]\nargs = ["/old/host/comments_mcp.py"]\n')
        self.assertIn("codex", self.setup("moved", "/old").stdout)
        with open(path) as f:
            text = f.read()
        self.assertIn(os.path.join(self.host, "comments_mcp.py"), text)
        self.assertTrue(text.startswith('model = "x"'))

    def test_settings_connect_and_remove(self):
        ask = lambda name, session: self.ask({"type": "target", "name": name, "session": session})
        self.assertEqual(ask(" Shop ", "session_ABC"), {"ok": True, "name": "Shop"})
        self.assertIn("already", ask("shop", "session_DEF")["error"])
        self.assertFalse(ask("Other", "session_A; rm")["ok"])
        self.assertFalse(ask("", "session_ABC")["ok"])
        self.assertEqual(self.ask({"type": "names"})["saved"], ["Shop"])
        self.assertTrue(self.send(comment("Shop"))[0]["woke"])
        self.assertTrue(ask("Shop", None)["ok"])
        self.assertEqual(self.ask({"type": "names"})["saved"], [])

    def test_unsent_stays_in_inbox(self):
        [b] = self.send(comment("Cart"), wake=False)
        self.assertRegex(b["folders"][0], r"^inbox/shop\.example\.com/cart/.*--cart$")
        self.assertEqual(self.status(b["folders"][0])["state"], "new")
        self.assertEqual({"comments.json", "comments.md", "status.json", "1-close.png", "1-window.png"},
                         set(os.listdir(os.path.join(self.root, b["folders"][0]))))

    def test_claude_session(self):
        self.target("Cart", "session_ABC")
        [b] = self.send(comment("cart"))
        self.assertTrue(b["woke"])
        with open(os.path.join(self.tmp, "home/told.txt")) as f:
            told = f.read()
        self.assertIn(os.path.join(self.root, b["folders"][0]), told)
        self.assertNotIn("token=1", told)
        s = self.status(b["folders"][0])
        self.assertEqual((s["state"], s["deliveries"][0]["to"]["session"]), ("sent", "session_ABC"))

    def test_running_tool_is_sent_and_failed_tool_goes_back(self):
        self.target("Cart", {"tool": "codex", "folder": self.tmp})
        self.assertTrue(self.send(comment("Cart"))[0]["folders"][0].startswith("sent/"))
        self.target("Cart", {"tool": "opencode", "folder": self.tmp})
        [b] = self.send(comment("Cart"))
        self.assertTrue(b["folders"][0].startswith("inbox/"))
        self.assertIn("Session not found", self.status(b["folders"][0])["deliveries"][0]["error"])

    def test_waiting_tool(self):
        p = subprocess.Popen([sys.executable, os.path.join(self.host, "comments_mcp.py")], stdin=subprocess.PIPE,
                             stdout=subprocess.PIPE, text=True, env=self.env)
        self.addCleanup(lambda: (p.stdin.close(), p.wait(), p.stdout.close()))

        def call(id, method, **params):
            p.stdin.write(json.dumps({"jsonrpc": "2.0", "id": id, "method": method, "params": params}) + "\n")
            p.stdin.flush()
        answer = lambda: json.loads(p.stdout.readline())["result"]
        call(1, "initialize", protocolVersion="2025-06-18", clientInfo={"name": "codex-mcp-client"})
        answer()
        call(2, "tools/call", name="wait_for_page_comments", arguments={"name": "cart", "seconds": 20})
        time.sleep(1.5)
        [b] = self.send(comment("Cart"))
        self.assertTrue(b["woke"], b)
        self.assertIn("Folder: " + b["folders"][0], answer()["content"][0]["text"])
        call(3, "tools/call", name="read_page_comments", arguments={})
        self.assertIn("No new page comments. 1 sent", answer()["content"][0]["text"])
        call(4, "tools/call", name="finish_page_comments", arguments={"folders": ["../../etc"]})
        self.assertTrue(answer()["isError"])
        call(5, "tools/call", name="finish_page_comments", arguments={"folders": b["folders"]})
        self.assertIn("archive/", answer()["content"][0]["text"])

    def test_old_layout_is_sorted(self):
        [b] = self.send(comment("Cart"), wake=False)
        old = os.path.join(self.root, "_claude/done/2026-01-01-old")
        os.makedirs(os.path.dirname(old))
        shutil.move(os.path.join(self.root, b["folders"][0]), old)
        self.assertIn("Sorted 1", self.setup("migrate").stdout)
        self.assertTrue(os.path.isdir(os.path.join(self.root, "archive/shop.example.com/cart/2026-01-01-old")))

    def test_updates_itself(self):
        """The real install.sh, from a repository on this disk, into a stand-in home folder."""
        repo, home = os.path.join(self.tmp, "repo"), os.path.join(self.tmp, "home")
        app = os.path.join(home, "Documents/page-comments/app")
        git = lambda *a: subprocess.run(["git", "-C", repo, "-c", "user.name=t", "-c", "user.email=t@example.com", *a], check=True, capture_output=True)
        up = lambda *a: subprocess.run([sys.executable, os.path.join(app, "host/update.py"), *a], capture_output=True, text=True, env=self.env)

        def read(name):
            with open(os.path.join(app, name)) as f:
                return f.read()

        def change(name, text):
            with open(os.path.join(repo, name), "a") as f:
                f.write(text)
            git("commit", "-qam", name)
        shutil.copytree(os.path.dirname(SOURCE), repo, ignore=shutil.ignore_patterns(".git", "node_modules", "__pycache__", "inbox-path.txt", "update.json"))
        git("init", "-q", "-b", "main")
        git("add", "-A")
        git("commit", "-qm", "first")
        subprocess.run(["bash", os.path.join(repo, "install.sh")], check=True, capture_output=True, env=self.env)
        with open(os.path.join(app, "host/update.json"), "w") as f:
            json.dump({"repo": repo}, f)
        build = read("host/build.txt")
        change("extension/picker.js", "// two\n")
        self.assertIn("off", up("check").stdout)
        self.assertEqual(read("host/build.txt"), build)
        # One run by hand waits for a look that is under way, instead of giving up.
        with open(os.path.join(app, "host/update.lock"), "w") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            by_hand = subprocess.Popen([sys.executable, os.path.join(app, "host/update.py"), "auto"], stdout=subprocess.PIPE, text=True, env=self.env)
            time.sleep(1)
        self.assertIn("Installed", by_hand.communicate()[0])
        self.assertNotEqual(read("host/build.txt"), build)
        # Chrome's connection is what looks for the next one, and says when it is there.
        host = os.path.join(app, "host/host.py")
        with open(host) as f:
            text = f.read()
        with open(host, "w") as f:
            f.write(text.replace("UPDATE_EVERY = 60", "UPDATE_EVERY = 1"))
        p = subprocess.Popen([sys.executable, host], stdin=subprocess.PIPE, stdout=subprocess.PIPE, env=self.env)
        self.addCleanup(lambda: (p.stdin.close(), p.wait(), p.stdout.close()))
        ask = json.dumps({"type": "watch"}).encode()
        p.stdin.write(struct.pack("=I", len(ask)) + ask)
        p.stdin.flush()
        hear = lambda: json.loads(p.stdout.read(struct.unpack("=I", p.stdout.read(4))[0]))
        first = hear()
        change("extension/picker.js", "// three\n")
        self.assertNotEqual(hear()["build"], first["build"])
        self.assertIn("// three", read("extension/picker.js"))
        # The button in the settings, which looks but doesn't install the same thing twice.
        self.host = os.path.join(app, "host")
        self.assertEqual(self.ask({"type": "update"}), {"ok": True, "changed": False, "version": json.loads(read("extension/manifest.json"))["version"]})
        # One that can't run is not installed, and the working one stays.
        change("host/host.py", "def broken(\n")
        self.assertNotEqual(up().returncode, 0)
        self.assertNotIn("def broken", read("host/host.py"))
        self.assertIn("Could not install", up("status").stdout)
        git("reset", "-q", "--hard", "HEAD~1")
        # Nor is an older one, unless it is asked for by name.
        with open(os.path.join(repo, "extension/manifest.json"), "r+") as f:
            old = dict(json.load(f), version="1.2.0")
            f.seek(0), f.truncate(), json.dump(old, f)
        git("commit", "-qam", "older")
        self.assertIn("older than", up().stderr)
        self.assertIn("Installed 1.2.0", up("follow", "main").stdout)
        git("reset", "-q", "--hard", "HEAD~1")
        # Trying a branch, until it is merged and deleted.
        git("checkout", "-qb", "try")
        change("extension/picker.js", "// four\n")
        self.assertIn("from try", up("follow", "try").stdout)
        git("checkout", "-q", "main")
        git("branch", "-qD", "try")
        self.assertNotEqual(up("follow", "try").returncode, 0)
        self.assertIn("from main", up().stdout)
        self.assertNotIn("// four", read("extension/picker.js"))


if __name__ == "__main__":
    unittest.main()
