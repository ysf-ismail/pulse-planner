"""Saving, money, the switches, and prayer times in any place."""
import datetime as dt
import json
import os
import re
import socket
import tempfile
import threading
import unittest
from pathlib import Path

import choose
import google_health
import reminders
import scores
import server
from merge import merge3
from money import Money


class Share(unittest.TestCase):
    def setUp(self):
        self.real, self.store, self.tmp = server.DATA, server.STORE, tempfile.TemporaryDirectory()
        server.DATA = Path(self.tmp.name) / "data"        # does not exist yet, like a fresh copy

    def tearDown(self):
        server.DATA, server.STORE = self.real, self.store
        self.tmp.cleanup()

    def test_first_start_has_no_file_and_the_first_save_makes_it(self):
        store = server.Store()
        self.assertFalse(server.DATA.exists())
        self.assertEqual((store.plan["study"], store.plan["tasks"], store.plan["settings"]), ({}, [], {}))
        store.edit_plan(lambda p: p["water"].update({"2030-01-01": 2}))
        self.assertEqual(server.Store().plan["water"], {"2030-01-01": 2})

    def test_two_windows_merge(self):
        store = server.Store()
        old = json.loads(json.dumps(store.plan))
        store.edit_plan(lambda p: p["notes"].update(a="1"))
        store.merge_plan(old, dict(old, water={"d": 1}))
        self.assertEqual((store.plan["notes"], store.plan["water"]), ({"a": "1"}, {"d": 1}))

    def test_delete_and_edit(self):
        b = {"l": [{"id": "1", "v": 1}, {"id": "2", "v": 1}]}
        self.assertEqual(merge3(b, {"l": [{"id": "2", "v": 1}]}, {"l": [{"id": "1", "v": 1}, {"id": "2", "v": 5}]}), {"l": [{"id": "2", "v": 5}]})

    def test_a_deleted_row_stays_deleted(self):
        store = server.Store()
        task = {"id": "a", "title": "Old name", "done": {}}
        store.edit_plan(lambda p: p["tasks"].append(dict(task)))
        old = json.loads(json.dumps(store.plan))
        store.edit_plan(lambda p: p["tasks"].clear())                           # the bar deletes it
        for edit in ({"done": {"2030-01-01": True}}, {"title": "New name"}):    # the page, from before: a tick, a saved form
            store.merge_plan(old, dict(old, tasks=[dict(task, **edit)]))
            self.assertEqual(store.plan["tasks"], [])
        both = merge3({"l": []}, {"l": [{"id": "mine"}]}, {"l": [{"id": "theirs"}]})    # new on either side is kept
        self.assertEqual(both, {"l": [{"id": "theirs"}, {"id": "mine"}]})

    def test_defaults_are_neutral_and_health_is_off(self):
        d = scores.DEFAULTS
        self.assertEqual((d["name"], d["city"], d["lat"], d["lon"]), ("", "", None, None))
        self.assertIs(d["health"], False)
        server.STORE = server.Store()
        self.assertFalse(server.health_on())
        server.STORE.plan["settings"]["health"] = True
        self.assertTrue(server.health_on())

    def test_no_city_means_no_times(self):
        server.STORE = server.Store()
        self.assertEqual(server.prayer_days(), {})
        server.STORE.plan["settings"].update(lat=40.7, lon=-74.0)
        self.assertLessEqual({"fajr", "dhuhr", "asr", "maghrib", "isha"}, set(server.prayer_days()[dt.date.today().isoformat()]))

    def test_prayer_times_work_everywhere(self):
        for lat in (-90, -55, 0, 51.5, 60, 70, 90):
            for month in range(1, 13):
                for method in reminders.METHODS:
                    t = reminders.prayer_times(dt.date(2030, month, 21), lat, 0, tz=0, method=method)
                    self.assertTrue(all(re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", v) for v in t.values()), (lat, month, t))

    def test_no_time_no_popup_and_no_city_is_fine(self):
        plan = {"settings": {}, "prayers": {}, "supplements": [{"id": "a", "time": "", "days": {}}, {"id": "b", "time": "08:00", "days": {}}]}
        self.assertEqual(len(reminders.due_now(plan, dt.datetime(2030, 1, 1, 9), None)), 1)

    def test_money_is_kept_and_checked(self):
        m = Money(server.DATA)
        self.assertEqual(m.all()["expenses"], [])
        row = {"id": "a", "date": "2030-01-01", "amount": "12.345", "category": "nonsense", "method": "card", "note": "Tea"}
        bad = [dict(row, id="b", amount=-1), dict(row, id="c", date="soon"), dict(row, id="../d"), "x", None]
        ops = [{"op": "put", "row": r} for r in [row, *bad]] + [{"op": "settings", "settings": {"currency": "EUR", "budget": 300}}]
        self.assertEqual(m.apply(ops), 2)
        again = Money(server.DATA).all()
        self.assertEqual([(r["id"], r["category"]) for r in again["expenses"]], [("a", "other")])
        self.assertAlmostEqual(again["expenses"][0]["amount"], 12.345, delta=.006)
        self.assertEqual((again["settings"]["currency"], again["settings"]["budget"]), ("EUR", 300))
        m.apply([{"op": "settings", "settings": {"currency": "GBP"}}, {"op": "del", "id": "a"}])
        again = Money(server.DATA).all()
        self.assertEqual((again["expenses"], again["settings"]["currency"], again["settings"]["budget"]), ([], "GBP", 300))
        self.assertRaises(ValueError, m.apply, "not a list")

    def test_choices(self):
        s = choose.settings_from(choose.options(["--name", " Sam ", "--fitbit", "off", "--hide", "prayers", "--show", "study", "--week-start", "monday"]))
        self.assertEqual(s, {"name": "Sam", "health": False, "show_prayers": False, "show_study": True, "week_start": 1})


class Safety(unittest.TestCase):
    def test_a_refused_request_cannot_smuggle_a_second_one(self):
        for path in ("/api/plan", "/api/bar"):
            with self.subTest(path):
                self.smuggle(path.encode())

    def smuggle(self, path):
        web = server.ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        threading.Thread(target=web.serve_forever, daemon=True).start()
        try:
            hidden = b"GET /api/all HTTP/1.1\r\nHost: localhost:%d\r\n\r\n" % server.PORT
            first = b"POST %s HTTP/1.1\r\nHost: evil.example\r\nContent-Length: %d\r\n\r\n" % (path, len(hidden))
            got = b""
            with socket.create_connection(web.server_address, timeout=5) as c:
                c.sendall(first + hidden)
                try:
                    while chunk := c.recv(65536):
                        got += chunk
                except OSError:
                    pass
            self.assertLessEqual(got.count(b"HTTP/1."), 1)
            self.assertNotIn(b" 200 ", got)
        finally:
            web.shutdown()
            web.server_close()

    @unittest.skipIf(os.name == "nt", "Windows has no owner-only file modes")
    def test_keys_are_readable_by_their_owner_only(self):
        with tempfile.TemporaryDirectory() as d:
            g = google_health.Google(Path(d) / "keys")
            g._write(g.folder / "google-client.json", {"a": 1})
            self.assertEqual((g.folder.stat().st_mode & 0o777, (g.folder / "google-client.json").stat().st_mode & 0o777), (0o700, 0o600))


if __name__ == "__main__":
    unittest.main()
