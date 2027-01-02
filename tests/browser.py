"""Drives a hidden Chrome, for tests/test_browser.py. Nothing to install: it only needs Chrome itself."""
import functools
import http.server
import json
import os
import shutil
import subprocess
import tempfile
import threading
import time
from pathlib import Path

ROOT = Path(__file__).parent.parent
CHROME = next(filter(None, [
    shutil.which("google-chrome"), shutil.which("chromium"),
    next((p for p in ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"] if os.path.exists(p)), None),
]), None)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class Browser:
    """One Chrome and one page. Commands go through a pipe, one at a time."""

    def __init__(self):
        self.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.url = f"http://127.0.0.1:{self.server.server_address[1]}/"
        self.folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        read_in, self.write = os.pipe()
        self.read, write_out = os.pipe()

        def pipes():  # Chrome reads commands on 3 and answers on 4
            first, second = os.dup2(read_in, 13), os.dup2(write_out, 14)
            os.dup2(first, 3)
            os.dup2(second, 4)

        flags = ["--headless=new", "--remote-debugging-pipe", "--no-first-run", f"--user-data-dir={self.folder.name}"]
        if os.environ.get("CI"):
            flags.append("--no-sandbox")
        self.process = subprocess.Popen([CHROME, *flags, "about:blank"], preexec_fn=pipes, close_fds=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        os.close(read_in)
        os.close(write_out)
        self.buffer, self.count, self.session = b"", 0, None
        page = self.send("Target.createTarget", url="about:blank")["targetId"]
        self.session = self.send("Target.attachToTarget", targetId=page, flatten=True)["sessionId"]
        self.send("Page.enable")
        self.send("Emulation.setFocusEmulationEnabled", enabled=True)

    def send(self, method, **params):
        self.count += 1
        message = {"id": self.count, "method": method, "params": params} | ({"sessionId": self.session} if self.session else {})
        os.write(self.write, json.dumps(message).encode() + b"\0")
        while True:
            while b"\0" not in self.buffer:
                part = os.read(self.read, 1 << 20)
                if not part:
                    raise RuntimeError("Chrome stopped")
                self.buffer += part
            reply, self.buffer = self.buffer.split(b"\0", 1)
            reply = json.loads(reply)
            if reply.get("id") == self.count:
                if "error" in reply:
                    raise RuntimeError(f"{method}: {reply['error']}")
                return reply["result"]

    def run(self, script):
        """Runs JavaScript in the page and gives back what it returns."""
        reply = self.send("Runtime.evaluate", expression=f"(async () => {{ {script} }})()", awaitPromise=True, returnByValue=True)
        if "exceptionDetails" in reply:
            raise RuntimeError(json.dumps(reply["exceptionDetails"])[:500])
        return reply["result"].get("value")

    def wait(self, test, seconds=10):
        end = time.time() + seconds
        while not self.run(f"return Boolean({test})"):
            if time.time() > end:
                raise AssertionError(f"never happened: {test}")
            time.sleep(0.03)

    def open(self, hash="", width=1280, height=800):
        self.send("Emulation.setDeviceMetricsOverride", width=width, height=height, deviceScaleFactor=1, mobile=width < 768)
        self.send("Page.navigate", url="about:blank")
        self.send("Page.navigate", url=self.url + hash)
        self.wait("document.readyState === 'complete' && document.querySelector('.go')?.disabled === false")

    def key(self, key, text=None):
        codes = {"Enter": 13, "Escape": 27, "Tab": 9, "ArrowDown": 40, "ArrowUp": 38, "Home": 36, "End": 35}
        for kind in ("keyDown", "keyUp"):
            extra = {"text": text} if text and kind == "keyDown" else {}
            self.send("Input.dispatchKeyEvent", type=kind, key=key, code=key, windowsVirtualKeyCode=codes.get(key, 0), **extra)

    def type(self, words):
        for letter in words:
            self.key(letter, letter)

    def close(self):
        self.process.kill()
        self.process.wait()
        self.server.shutdown()
        self.folder.cleanup()
