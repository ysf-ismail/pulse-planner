import datetime as dt
import unittest

from reminders import app_day, day_minute, due_now, is_due, prayer_times

NEW_YORK = (40.7128, -74.0060)
# Reference: api.aladhan.com, method 3 (Muslim World League), time zone America/New_York
REF = {dt.date(2030, 12, 15): (-5, "05:34 07:13 11:51 14:12 16:29 18:03"), dt.date(2030, 6, 15): (-4, "03:18 05:24 12:57 16:57 20:29 22:26")}


def plan(**k):
    return dict({"settings": {}, "prayers": {}, "supplements": []}, **k)


class T(unittest.TestCase):
    def test_times_match_the_published_ones(self):
        for day, (tz, want) in REF.items():
            got = prayer_times(day, *NEW_YORK, tz=tz)
            for k, w in zip("fajr sunrise dhuhr asr maghrib isha".split(), want.split()):
                gap = abs((int(got[k][:2]) * 60 + int(got[k][3:])) - (int(w[:2]) * 60 + int(w[3:])))
                self.assertLessEqual(gap, 1, (day, k, got[k], w))

    def test_prayer_reminder_then_nudge_then_quiet(self):
        d = dt.date(2030, 12, 15); t = prayer_times(d, *NEW_YORK, tz=-5)
        at = lambda h, m, p=plan(): [k[0] for k in due_now(p, dt.datetime(2030, 12, 15, h, m), t)]
        self.assertEqual(at(14, 14), ["2030-12-15asr"])
        self.assertEqual(at(15, 0), [])
        self.assertEqual(at(16, 5), ["2030-12-15asr-late"])
        self.assertEqual(at(14, 14, plan(prayers={"2030-12-15": {"asr": True}})), [])
        self.assertEqual(at(14, 14, plan(settings={"remind_prayers": False})), [])
        self.assertEqual(at(22, 45), ["2030-12-15isha-late"])

    def test_isha_after_midnight_belongs_to_the_evening_before(self):
        t = {"fajr": "02:30", "sunrise": "05:00", "dhuhr": "13:00", "asr": "17:30", "maghrib": "21:00", "isha": "00:04", "midnight": "23:45"}
        at = lambda day, h, m, p=plan(), before=t: [k[0] for k in due_now(p, dt.datetime(2030, 6, day, h, m), t, before)]
        self.assertEqual(at(15, 22, 50), [])                              # it has not come in yet: nothing to nag about
        self.assertEqual(at(15, 23, 40), ["2030-06-15maghrib-late"])      # Maghrib lasts until Isha, past midnight
        self.assertEqual(at(16, 0, 5), ["2030-06-15isha"])
        self.assertEqual(at(16, 0, 5, plan(prayers={"2030-06-15": {"isha": True}})), [])
        self.assertEqual(at(16, 0, 5, before=dict(t, isha="23:58")), [])  # yesterday's came before midnight
        sunset_late = dict(t, maghrib="00:02", isha="00:40")
        self.assertEqual([k[0] for k in due_now(plan(), dt.datetime(2030, 6, 16, 0, 3), sunset_late)], ["2030-06-15maghrib"])

    def test_every_two_days_counts_from_last_taken(self):
        x = {"every": 2, "days": {"2030-12-14": True}}
        self.assertFalse(is_due(x, dt.date(2030, 12, 15)))
        self.assertTrue(is_due(x, dt.date(2030, 12, 16)))
        self.assertTrue(is_due(x, dt.date(2030, 12, 18)))      # a missed day stays due
        self.assertTrue(is_due({"every": 1, "days": {"2030-12-14": True}}, dt.date(2030, 12, 15)))

    def test_supplements_grouped_and_names_hidden(self):
        t = prayer_times(dt.date(2030, 12, 15), *NEW_YORK, tz=-5)
        p = plan(settings={"remind_prayers": False}, supplements=[{"name": "SecretA", "time": "14:00", "days": {}}, {"name": "SecretB", "time": "14:00", "days": {}}])
        self.assertEqual(due_now(p, dt.datetime(2030, 12, 15, 13, 59), t), [])
        r = due_now(p, dt.datetime(2030, 12, 15, 14, 5), t)
        self.assertEqual(len(r), 1)
        self.assertIn("2 to take", r[0][2])
        self.assertNotIn("Secret", str(r))
        self.assertTrue(due_now(p, dt.datetime(2030, 12, 15, 16, 5), t)[0][0].endswith("+120"))

    def test_the_day_starts_at_six_in_the_morning(self):
        self.assertEqual(app_day(dt.datetime(2031, 1, 1, 5, 59)), dt.date(2030, 12, 31))
        self.assertEqual(app_day(dt.datetime(2031, 1, 1, 6, 0)), dt.date(2031, 1, 1))
        self.assertGreater(day_minute(60), day_minute(23 * 60))


if __name__ == "__main__":
    unittest.main()
