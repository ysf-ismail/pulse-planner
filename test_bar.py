"""python -B -m unittest test_bar      /api/bar, the link a taskbar bar uses, on a port of its own.

The reading tests use the preview's made-up data, the writing tests a temporary folder. Your own data is never changed.
"""
import datetime as dt
import json
import os
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path

# Before anything is imported: a home with no keys in it.
HOME = tempfile.TemporaryDirectory()
os.environ["USERPROFILE"] = os.environ["HOME"] = HOME.name

import server  # noqa: E402

BAR = {"X-Smooth": "1"}


class Door(unittest.TestCase):
    """A real server on a free port, with the store each class asks for."""

    @classmethod
    def setUpClass(cls):
        cls.was = server.STORE, server.MONEY, server.PORT, server.DATA, server.DEMO
        cls.fill()
        cls.srv = server.Server(("127.0.0.1", 0), server.Handler)
        server.PORT = cls.srv.server_address[1]      # the door looks at the port it is told to have
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()
        cls.url = "http://127.0.0.1:%d/api/bar" % server.PORT

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()
        cls.srv.server_close()
        server.STORE, server.MONEY, server.PORT, server.DATA, server.DEMO = cls.was

    def call(self, changes=None, query="", body=None, **head):
        data = body if body is not None else None if changes is None else json.dumps({"changes": changes}).encode()
        try:
            with urllib.request.urlopen(urllib.request.Request(self.url + query, data=data, headers=head), timeout=10) as r:
                return r.status, json.loads(r.read())
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read() or b"{}")

    def bar(self, *changes):
        return self.call(list(changes), **BAR)


class Reading(Door):
    @classmethod
    def fill(cls):
        server.DEMO = True      # the preview: saves nothing
        cls.tmp = tempfile.TemporaryDirectory()
        server.DATA = Path(cls.tmp.name) / "data"
        server.STORE = server.Store()
        server.MONEY = server.Money(server.DATA, True)      # demo_fill adds made-up spending: never to your own file
        server.demo_fill(server.STORE)

    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        cls.tmp.cleanup()

    def test_it_shows_the_plan_and_nothing_else(self):
        code, got = self.call()
        self.assertEqual((code, sorted(got["plan"])), (200, ["prayers", "settings", "study", "tasks"]))
        self.assertEqual(sorted(got), ["day_start", "plan", "rev", "today"])
        self.assertEqual(sorted(got["plan"]["settings"]), ["lat", "lon"])
        for private in ("Example supplement", "A quiet morning", "late snacks", "Example book"):
            self.assertNotIn(private, json.dumps(got))

    def test_it_says_how_prayer_times_are_worked_out(self):
        kept = dict(server.STORE.plan["settings"])
        self.addCleanup(server.STORE.plan.__setitem__, "settings", kept)
        server.STORE.plan["settings"] = dict(kept, pray_method="isna", show_prayers=False, name="Sam")
        got = self.call()[1]["plan"]["settings"]
        self.assertEqual((got["pray_method"], got["show_prayers"]), ("isna", False))
        self.assertNotIn("name", got)

    def test_only_the_bar_may_write(self):
        today = dt.date.today().isoformat()
        one = [{"kind": "prayer", "id": "asr", "date": today, "on": True}]
        for head in ({}, {"Origin": "http://localhost:%d" % server.PORT}, {"X-Smooth": "1", "Origin": "https://evil.example"},
                     {"X-Smooth": "1", "Origin": "null"}, {"X-Smooth": "1", "Host": "evil.example"}):
            self.assertEqual(self.call(one, **head)[0], 403, head)
        self.assertNotIn("asr", server.STORE.plan["prayers"][today])
        for head in ({"Origin": "https://evil.example"}, {"Host": "evil.example"}):
            self.assertEqual(self.call(**head)[0], 403, head)
        self.assertEqual(self.call(one, **{"X-Smooth": "1", "Host": "localhost:%d" % server.PORT})[0], 200)
        self.assertTrue(server.STORE.plan["prayers"][today]["asr"])

    def test_exact_ids_only_and_all_or_nothing(self):
        today = dt.date.today().isoformat()
        good = {"kind": "block", "id": "d1", "on": True}
        for bad in ({"kind": "block", "id": "d", "on": True}, {"kind": "block", "id": "d3", "on": True},
                    {"kind": "lecture", "subject": "sa", "part": "L99", "on": True}, {"kind": "task", "id": "t5", "date": today, "on": True},
                    {"kind": "prayer", "id": "asr", "date": "2020-01-01", "on": True}, {"kind": "note", "on": True}):
            rev = server.STORE.plan["rev"]
            self.assertEqual(self.bar(good, bad)[0], 400, bad)
            self.assertEqual(server.STORE.plan["rev"], rev)
        self.assertNotIn("sb:L2", server.STORE.plan["study"]["done"])
        code, got = self.bar(good, {"kind": "task", "id": "t2", "date": today, "on": True}, {"kind": "lecture", "subject": "sa", "part": "T6", "on": True})
        self.assertEqual((code, got["changed"]), (200, ["d1", "t2 " + today, "sa:T6"]))
        self.assertTrue(server.STORE.plan["study"]["done"]["sb:L2"])
        self.assertFalse(server.DATA.exists(), "the preview saves nothing")


class Writing(Door):
    """Adding, changing, deleting and undo, saved to a folder that is thrown away."""

    @classmethod
    def fill(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        server.DEMO, server.DATA = False, Path(cls.tmp.name) / "data"
        server.STORE = server.Store()

    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        cls.tmp.cleanup()

    def setUp(self):
        plan = json.loads(json.dumps(server.EMPTY))
        plan["rev"] = server.STORE.plan["rev"]
        plan["tasks"] = [{"id": "keep", "title": "Water the plants", "date": "2030-01-05", "time": "", "mins": 30, "repeat": [], "done": {}}]
        plan["study"] = {"link": "", "subjects": {"sa": {"name": "Example subject", "exam": "2030-02-01", "at": "09:00", "lectures": 4, "tutorials": [1, 2], "folder": ""}},
                         "done": {}, "blocks": [{"id": "ex", "date": "2030-02-01", "a": "09:00", "b": "11:00", "s": "sa", "h": "Final exam", "x": "", "L": [], "T": [], "exam": True, "done": False}]}
        with server.STORE.lock:
            server.STORE.undos = []
            server.STORE.save_plan(plan)

    def tasks(self):
        return {t["id"]: t for t in server.STORE.plan["tasks"]}

    def saved(self):
        return json.loads((server.DATA / "planner.json").read_text(encoding="utf-8"))

    def test_add_edit_delete_and_undo(self):
        rev = server.STORE.plan["rev"]
        code, got = self.bar({"kind": "task_add", "title": "Post the parcel", "date": "2030-01-05", "time": "17:00"})
        new = got["changed"][0]
        self.assertEqual((code, got["rev"], self.tasks()[new]["title"]), (200, rev + 1, "Post the parcel"))
        self.assertEqual(self.bar({"kind": "task_edit", "id": new, "title": "Post two parcels", "time": ""})[0], 200)
        self.assertEqual((self.saved()["tasks"][-1]["title"], self.saved()["tasks"][-1]["time"]), ("Post two parcels", ""))
        self.assertEqual(self.bar({"kind": "task_delete", "id": new})[0], 200)
        self.assertNotIn(new, self.tasks())
        copies = sorted((server.DATA / "backups").glob("before-delete-*.json"))
        self.assertIn(new, [t["id"] for t in json.loads(copies[-1].read_text(encoding="utf-8"))["tasks"]], "a copy is kept before a delete")
        code, got = self.bar({"kind": "undo"})
        self.assertEqual((code, self.tasks()[new]["title"]), (200, "Post two parcels"))
        self.bar({"kind": "undo"})
        self.bar({"kind": "undo"})
        self.assertEqual(list(self.tasks()), ["keep"])
        self.assertEqual(self.saved()["tasks"], server.STORE.plan["tasks"])
        self.assertEqual(self.bar({"kind": "undo"})[0], 400, "nothing left to undo")
        self.assertEqual(self.bar({"kind": "undo"}, {"kind": "task_delete", "id": "keep"})[0], 400)
        self.assertIn("keep", self.tasks())

    def test_study_blocks(self):
        code, got = self.bar({"kind": "block_add", "subject": "sa", "title": "Lecture 2", "date": "2030-02-01", "start": "10:00", "end": "12:00", "lectures": [2]})
        new = got["changed"][0]
        self.assertEqual(code, 200)
        self.assertEqual(len(got["overlaps"]), 1)
        self.assertEqual(self.bar({"kind": "block_edit", "id": new, "start": "13:00", "end": "14:00"})[0], 200)
        for bad in ({"kind": "block_edit", "id": new, "end": "09:00"}, {"kind": "block_edit", "id": "ex", "title": "x"},
                    {"kind": "block_delete", "id": "ex"}, {"kind": "block_add", "subject": "nope", "title": "x", "date": "2030-02-01", "start": "10:00", "end": "11:00"},
                    {"kind": "block_edit", "id": new, "lectures": [9]}, {"kind": "block_edit", "id": new, "colour": "red"}):
            self.assertEqual(self.bar(bad)[0], 400, bad)
        self.assertEqual(self.bar({"kind": "block_delete", "id": new})[0], 200)
        self.assertEqual([b["id"] for b in server.STORE.plan["study"]["blocks"]], ["ex"])

    def test_undo_keeps_what_was_changed_since(self):
        self.bar({"kind": "task_add", "title": "Post the parcel", "date": "2030-01-05"})
        server.STORE.edit_plan(lambda p: p["tasks"][-1].update(title="Changed on the page"))
        code, got = self.bar({"kind": "undo"})
        self.assertEqual((code, got["kept_newer"]), (200, 1))
        self.assertEqual(server.STORE.plan["tasks"][-1]["title"], "Changed on the page")

    def test_bad_requests_change_nothing(self):
        rev = server.STORE.plan["rev"]
        for body in (b"", b"no", b"[]", b"{}", b'{"changes": []}', b'{"changes": "all"}', b'{"__x": 1, "changes": []}',
                     json.dumps({"changes": [{"kind": "task_add", "title": "a", "date": "2030-01-05"}] * 11}).encode()):
            self.assertEqual(self.call(body=body, **BAR)[0], 400, body[:60])
        self.assertEqual(server.STORE.plan["rev"], rev)

    def test_waiting_for_a_change(self):
        rev = self.call()[1]["rev"]
        start = time.monotonic()
        self.assertEqual(self.call(query="?since=%d&wait=10" % (rev - 1))[1]["rev"], rev, "already changed: at once")
        self.assertLess(time.monotonic() - start, 5)
        start = time.monotonic()
        self.assertEqual(self.call(query="?since=%d&wait=0.5" % rev)[1]["rev"], rev, "nothing changed: after the wait")
        self.assertGreaterEqual(time.monotonic() - start, 0.45)
        later = threading.Timer(0.4, lambda: self.bar({"kind": "task_add", "title": "Ring back", "date": "2030-01-05"}))
        later.start()
        start = time.monotonic()
        got = self.call(query="?since=%d&wait=8" % rev)[1]
        later.join()
        self.assertEqual(got["rev"], rev + 1)
        self.assertLess(time.monotonic() - start, 6, "the change woke it")
        self.assertEqual(self.call(query="?since=x&wait=y")[0], 200)


class Local(unittest.TestCase):
    def test_it_listens_on_this_laptop_only(self):
        here = Path(__file__).resolve().parent
        self.assertIn('Server(("127.0.0.1", PORT), Handler)', (here / "server.py").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
