"""Tests the local add-on with stand-in tools, in a temporary folder. Touches nothing in your home folder."""
import json, os, shutil, struct, subprocess, sys, tempfile, time, unittest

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


if __name__ == "__main__":
    unittest.main()
