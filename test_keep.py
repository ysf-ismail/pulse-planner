"""python -B -m unittest test_keep      the optional keeper (Windows). No task, shortcut or server is made."""
import os
import socket
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path

import keep

HERE = Path(__file__).resolve().parent
NAP = [sys.executable, "-c", "import time; time.sleep(60)"]


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def wait_for(check, seconds=10):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        if check():
            return True
        time.sleep(.05)
    return False


class Keeper(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.data = Path(self.tmp.name)
        self.flag = self.data / "stopped"
        self.log = lambda: (self.data / "keep.log").read_text(encoding="utf-8") if (self.data / "keep.log").exists() else ""

    def tearDown(self):
        self.tmp.cleanup()

    def run_keeper(self, command, port):
        t = threading.Thread(target=keep.keep, args=(command, port, self.flag, .05), daemon=True)
        t.start()
        return t

    def test_a_stop_ends_it_and_the_program_it_started(self):
        t = self.run_keeper(NAP, free_port())
        self.assertTrue(wait_for(lambda: "started" in self.log()))
        self.flag.write_text("stopped", encoding="ascii")
        t.join(10)
        self.assertFalse(t.is_alive())
        self.assertIn("stopped", self.log().split("started", 1)[1])

    def test_it_starts_the_program_again_when_it_ends(self):
        t = self.run_keeper([sys.executable, "-c", "pass"], free_port())
        self.assertTrue(wait_for(lambda: self.log().count("started") >= 2, 20))
        self.flag.write_text("stopped", encoding="ascii")
        t.join(10)
        self.assertFalse(t.is_alive())

    def test_it_leaves_a_port_that_is_in_use_alone(self):
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            s.listen()
            t = self.run_keeper(NAP, s.getsockname()[1])
            time.sleep(.3)
            self.flag.write_text("stopped", encoding="ascii")
            t.join(10)
        self.assertNotIn("started", self.log())

    def test_after_a_stop_it_stays_stopped(self):
        self.flag.write_text("stopped", encoding="ascii")
        self.run_keeper(NAP, free_port()).join(5)
        self.assertEqual(self.log(), "")

    @unittest.skipUnless(os.name == "nt", "the keeper is for Windows")
    def test_one_keeper_at_a_time(self):
        port = free_port()
        first = keep.only_one(port)
        self.assertTrue(first)
        self.assertIsNone(keep.only_one(port))


class Scripts(unittest.TestCase):
    """Keeping it on is your choice, and Stop Pulse is obeyed."""

    def read(self, name):
        return (HERE / name).read_text(encoding="utf-8")

    def test_names_of_its_own(self):
        ps = self.read("Keep Pulse on.ps1")
        self.assertIn("$task = 'Pulse planner keep on'", ps)
        self.assertIn("$port = %d" % keep.PORT, ps)

    def test_start_and_stop(self):
        self.assertIn("data\\stopped", self.read("Stop Pulse.cmd"))
        start = self.read("Start Pulse.cmd")
        self.assertIn('if exist "data\\keep-on"', start)
        self.assertIn('del "data\\stopped"', start)

    @unittest.skipUnless(os.name == "nt", "PowerShell")
    def test_dry_run_only_says_what_it_would_do(self):
        before = sorted(p.name for p in HERE.iterdir())
        for more in ([], ["-Undo"]):
            r = subprocess.run(["powershell.exe", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "RemoteSigned", "-File", str(HERE / "Keep Pulse on.ps1"), "-DryRun", *more],
                               capture_output=True, text=True, timeout=60)
            self.assertEqual(r.returncode, 0, r.stderr)
            self.assertIn("Would", r.stdout)
        self.assertEqual(sorted(p.name for p in HERE.iterdir()), before)


if __name__ == "__main__":
    unittest.main()
