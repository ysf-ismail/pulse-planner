"""Loading years of Fitbit history: no gaps, no overlap, never more than Google allows per question."""
import datetime as dt
import tempfile
import unittest

import server
from google_health import Google, HealthError

TODAY = dt.date(2026, 12, 27)


class FakeGoogle(Google):
    def __init__(self, fail=None):
        super().__init__(tempfile.mkdtemp())
        self.asked, self.fail = [], fail
        self.token_file.write_text("{}")

    def _call(self, path, params=None, body=None):
        if self.fail and self.fail in path:
            raise HealthError("busy")
        if not body:
            return {"dataPoints": []}
        d = lambda x: dt.date(x["date"]["year"], x["date"]["month"], x["date"]["day"])
        a, b = d(body["range"]["start"]), d(body["range"]["end"])
        self.asked.append((a, b))
        days = [a + dt.timedelta(days=i) for i in range((b - a).days)]
        return {"rollupDataPoints": [{"civilStartTime": {"date": {"year": x.year, "month": x.month, "day": x.day}},
                                      "steps": {"countSum": "100"}} for x in days]}


class History(unittest.TestCase):
    def test_five_years_of_steps_without_gaps(self):
        g = FakeGoogle()
        days, _, problems = g.fetch(days=1825, heart_days=1, today=TODAY)
        self.assertEqual(problems, [])
        self.assertTrue(all((b - a).days <= 90 for a, b in g.asked))
        self.assertEqual(sum((b - a).days for a, b in g.asked), 1825)
        want = {(TODAY - dt.timedelta(days=i)).isoformat() for i in range(1825)}
        self.assertTrue(want <= set(days))

    def test_history_is_loaded_once_and_retried_after_a_failure(self):
        class Store:
            health = {"days": {}}
            calls = []

            def merge_health(self, days, hearts, problems, history=False):
                self.health["history"] = self.health.get("history", False) or history

        class Counting(FakeGoogle):
            spans = []

            def fetch(self, days=45, heart_days=2, today=None):
                self.spans.append(days)
                return super().fetch(days, heart_days, today)

        old = server.STORE, server.GOOGLE
        try:
            server.STORE = Store()
            server.GOOGLE = Counting(fail="exercise")
            server.sync()
            self.assertFalse(server.STORE.health["history"])
            server.sync()                      # too soon: only the recent days
            server.TRIED["at"] = 0
            server.GOOGLE.fail = None
            server.sync()
            self.assertTrue(server.STORE.health["history"])
            server.sync()
            self.assertEqual(server.GOOGLE.spans, [30, 1825, 7, 30, 1825, 7])
        finally:
            server.STORE, server.GOOGLE = old


    def test_days_while_pulse_was_off_are_fetched(self):
        class Store:
            health = {"synced_at": (dt.datetime.now() - dt.timedelta(days=20)).isoformat()}
        old = server.STORE
        try:
            server.STORE = Store()
            self.assertEqual(server.days_missed(), 27)
            Store.health = {"synced_at": None}
            self.assertEqual(server.days_missed(), 7)
        finally:
            server.STORE = old


if __name__ == "__main__":
    unittest.main()
