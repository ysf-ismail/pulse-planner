"""The formulas. Everything the app calls a score is worked out here, from your own numbers.

These are home-made fitness estimates, not medical measurements.
"""
from math import exp
from statistics import mean, pstdev

DEFAULTS = {
    "name": "",              # set on the Me page; the greeting works without one
    "health": False,         # "Fitbit and health" on the Me page: off until you turn it on
    "show_prayers": True, "show_reading": True, "show_study": True, "show_money": True,
    "city": "", "lat": None, "lon": None,   # for prayer times; no times are shown until these are set
    "pray_method": "mwl",    # see METHODS in reminders.py
    "week_start": 6,         # 6 Saturday, 0 Sunday, 1 Monday
    "sleep_goal_h": 8.0,
    "steps_goal": 8000,
    "water_goal": 8,
    "wake_time": "08:00",
    "max_hr": None,          # strain stays empty until this is set
    "baseline_days": 30,
    "baseline_min": 5,
    "w_hrv": 50, "w_rhr": 25, "w_sleep": 25,   # recovery weights
}


def clamp(x, lo=0.0, hi=100.0):
    return max(lo, min(hi, x))


def sleep_score(sleep, goal_h):
    """70% = how much of your goal you slept, 30% = share of the time in bed spent asleep."""
    if not sleep or not sleep.get("asleep"):
        return None
    amount = clamp(sleep["asleep"] / (goal_h * 60) * 100)
    bed = sleep["asleep"] + (sleep.get("awake") or 0)
    return round(0.7 * amount + 0.3 * clamp(sleep["asleep"] / bed * 100))


def _versus_usual(value, history, higher_is_better, floor):
    """50 = your usual. One normal step better or worse moves it by 20."""
    spread = max(pstdev(history), floor)
    z = (value - mean(history)) / spread
    return clamp(50 + 20 * (z if higher_is_better else -z))


def recovery(day, previous, s):
    """Returns (score, reason). Needs a few earlier days to know what is usual for you."""
    parts = []
    for key, up, floor, w in (("hrv", True, 3.0, s["w_hrv"]), ("rhr", False, 1.5, s["w_rhr"])):
        hist = [d[key] for d in previous[-s["baseline_days"]:] if d.get(key) is not None]
        if day.get(key) is None:
            continue
        if len(hist) < s["baseline_min"]:
            return None, "Learning your usual: %d of %d days" % (len(hist), s["baseline_min"])
        parts.append((_versus_usual(day[key], hist, up, floor), w))
    if not parts:
        return None, "No overnight heart data yet"
    sl = sleep_score(day.get("sleep"), s["sleep_goal_h"])
    if sl is not None:
        parts.append((sl, s["w_sleep"]))
    total = sum(w for _, w in parts)
    if total <= 0:
        return None, "Recovery weights are all zero"
    return round(sum(v * w for v, w in parts) / total), ""


def strain(minutes, max_hr):
    """minutes: list of (minute of day, bpm, how many minutes it covers).
    Each minute counts 1 to 5 points by zone (50, 60, 70, 80, 90% of max heart rate), then squeezed to 0-100."""
    if not max_hr or not minutes:
        return None
    load = 0.0
    for _, bpm, cover in minutes:
        share = bpm / max_hr
        if share >= 0.5:
            load += cover * min(5, int(share * 10 + 1e-9) - 4)
    return round(100 * (1 - exp(-load / 150)))


def add_scores(days, hearts, settings):
    s = dict(DEFAULTS, **settings)
    out, previous = {}, []
    for date in sorted(days):
        d = dict(days[date])
        d["sleep_score"] = sleep_score(d.get("sleep"), s["sleep_goal_h"])
        d["recovery"], d["recovery_note"] = recovery(d, previous, s)
        d["strain"] = strain(hearts.get(date), s["max_hr"])
        out[date] = d
        previous.append(d)
    return out
