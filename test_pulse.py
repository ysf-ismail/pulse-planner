"""python -m unittest test_pulse   (answers are shaped exactly like Google's published reference)"""
import datetime as dt
import json
import tempfile
import unittest

import google_health as g
import scores as s


def day(y, m, d):
    return {"year": y, "month": m, "day": d}


SLEEP = [{"sleep": {"interval": {"startTime": "2026-12-25T22:30:00Z", "startUtcOffset": "7200s",
                                 "endTime": "2026-12-26T06:00:00.500Z", "endUtcOffset": "7200s"},
                    "metadata": {"mainSleep": True},
                    "summary": {"minutesAsleep": "420", "minutesAwake": "30",
                                "stagesSummary": [{"type": "DEEP", "minutes": "80", "count": "4"},
                                                  {"type": "REM", "minutes": "100", "count": "5"},
                                                  {"type": "LIGHT", "minutes": "240", "count": "9"}]}}},
         {"sleep": {"interval": {"startTime": "2026-12-26T13:00:00Z", "startUtcOffset": "7200s",
                                 "endTime": "2026-12-26T13:40:00Z", "endUtcOffset": "7200s"},
                    "summary": {"minutesAsleep": "35", "minutesAwake": "5"}}}]


class Parse(unittest.TestCase):
    def test_sleep_uses_local_time_and_wake_day(self):
        r = g.parse_sleep(SLEEP)
        self.assertEqual(list(r), ["2026-12-26"])
        x = r["2026-12-26"]
        self.assertEqual((x["start"], x["end"]), ("2026-12-26T00:30", "2026-12-26T08:00"))
        self.assertEqual((x["asleep"], x["deep"], x["naps"]), (420, 80, 35))

    def test_daily_steps_exercise(self):
        self.assertEqual(g.parse_daily([{"dailyRestingHeartRate": {"date": day(2026, 12, 26), "beatsPerMinute": "58"}}],
                                       "dailyRestingHeartRate", "beatsPerMinute"), {"2026-12-26": 58})
        self.assertEqual(g.parse_steps([{"civilStartTime": {"date": day(2026, 12, 26)}, "steps": {"countSum": "8123"}},
                                        {"civilStartTime": {"date": day(2026, 12, 27)}}]), {"2026-12-26": 8123})
        e = g.parse_exercise([{"exercise": {"interval": {"startTime": "2026-12-26T16:00:00Z", "startUtcOffset": "7200s",
                                                         "endTime": "2026-12-26T16:50:00Z", "endUtcOffset": "7200s"},
                                            "exerciseType": "STRENGTH_TRAINING", "metricsSummary": {}}}])
        self.assertEqual(e["2026-12-26"][0], {"name": "Strength training", "type": "STRENGTH_TRAINING", "start": "18:00", "minutes": 50, "avg_hr": None})

    def test_heart_five_minute_average(self):
        p = lambda t, b: {"heartRate": {"sampleTime": {"physicalTime": t, "utcOffset": "7200s"}, "beatsPerMinute": b}}
        r = g.parse_heart([p("2026-12-26T22:01:00Z", "60"), p("2026-12-26T22:04:00Z", "70"), p("2026-12-26T22:05:00Z", "80")])
        self.assertEqual(r, {"2026-12-27": [[0, 65, 5], [5, 80, 5]]})


class Scores(unittest.TestCase):
    base = [{"hrv": 48 + i % 5, "rhr": 58 + i % 3} for i in range(10)]

    def test_usual_day_is_middle(self):
        v, note = s.recovery({"hrv": 50, "rhr": 59}, self.base, s.DEFAULTS)
        self.assertTrue(45 <= v <= 55, v)

    def test_better_beats_worse(self):
        good, _ = s.recovery({"hrv": 60, "rhr": 55}, self.base, s.DEFAULTS)
        bad, _ = s.recovery({"hrv": 40, "rhr": 64}, self.base, s.DEFAULTS)
        self.assertGreater(good, 70)
        self.assertLess(bad, 30)

    def test_says_so_when_it_cannot_know(self):
        v, note = s.recovery({"hrv": 50}, self.base[:3], s.DEFAULTS)
        self.assertIsNone(v)
        self.assertIn("3 of 5", note)
        self.assertIsNone(s.recovery({}, self.base, s.DEFAULTS)[0])
        self.assertIsNone(s.strain([[0, 100, 5]], None))

    def test_sleep_and_strain(self):
        self.assertEqual(s.sleep_score({"asleep": 480, "awake": 0}, 8), 100)
        self.assertEqual(s.sleep_score({"asleep": 240, "awake": 0}, 8), 65)
        self.assertEqual(s.strain([[0, 60, 600]], 200), 0)
        self.assertEqual(s.strain([[0, 100, 150]], 200), 63)
        self.assertGreater(s.strain([[0, 190, 60]], 200), s.strain([[0, 130, 60]], 200))


class Link(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.TemporaryDirectory()
        self.g = g.Google(self.d.name)
        self.addCleanup(self.d.cleanup)

    def client(self):
        self.g.save_client(json.dumps({"web": {"client_id": "test.apps.googleusercontent.com", "client_secret": "x"}}))

    def test_rejects_wrong_file_and_forged_state(self):
        for bad in ("hi", "[]", "{}", '{"web": {"client_id": "a"}}'):
            with self.assertRaises(g.HealthError):
                self.g.save_client(bad)
        self.client()
        self.g.auth_url("http://localhost:4870/oauth")
        with self.assertRaises(g.HealthError):
            self.g.finish("forged", "code")

    def test_only_asks_to_read(self):
        self.client()
        url = self.g.auth_url("http://localhost:4870/oauth")
        self.assertNotIn("writeonly", url)
        self.assertEqual(url.count("readonly"), 3)
        self.assertNotIn("client_secret", url)

    def test_fetch_survives_one_missing_type(self):
        self.g.token_file.write_text("{}")
        def call(path, params=None, body=None):
            if "oxygen" in path:
                raise g.HealthError("no permission")
            if "sleep" in path:
                return {"dataPoints": SLEEP}
            if "dailyRollUp" in path:
                self.assertEqual(body["range"]["end"]["date"], day(2026, 12, 28))
                return {"rollupDataPoints": [{"civilStartTime": {"date": day(2026, 12, 26)}, "steps": {"countSum": "10"}}]}
            return {}
        self.g._call = call
        days, hearts, problems = self.g.fetch(days=7, today=dt.date(2026, 12, 27))
        self.assertEqual(days["2026-12-26"]["steps"], 10)
        self.assertEqual(days["2026-12-26"]["sleep"]["asleep"], 420)
        self.assertEqual(len(problems), 1)


if __name__ == "__main__":
    unittest.main()
