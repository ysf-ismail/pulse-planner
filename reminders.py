"""Prayer times (worked out here, no internet) and pop-up reminders.

The method decides how far below the horizon the sun is at Fajr and Isha. Asr is standard (shadow x1).
Very far north or south the sun may never get that low; then Fajr and Isha are one seventh of the night from sunrise and sunset.
"""
import datetime as dt
import os
import subprocess
import sys
from math import acos, asin, atan2, cos, degrees, floor, radians, sin, tan

NAMES = [("fajr", "Fajr"), ("dhuhr", "Dhuhr"), ("asr", "Asr"), ("maghrib", "Maghrib"), ("isha", "Isha")]

METHODS = {"mwl": (18, 17), "egypt": (19.5, 17.5), "isna": (15, 15), "karachi": (18, 18)}      # Fajr and Isha, in degrees


def _sun(jd):
    d = jd - 2451545.0
    g, q = radians((357.529 + .98560028 * d) % 360), (280.459 + .98564736 * d) % 360
    lon = radians((q + 1.915 * sin(g) + .020 * sin(2 * g)) % 360)
    e = radians(23.439 - .00000036 * d)
    ra = (degrees(atan2(cos(e) * sin(lon), cos(lon))) / 15) % 24
    eqt = q / 15 - ra
    return asin(sin(e) * sin(lon)), (eqt + 12) % 24 - 12


def prayer_times(day, lat, lon, tz=None, method="mwl"):
    """{'fajr': 'HH:MM', ... , 'sunrise': ..., 'midnight': ...} in local time."""
    if tz is None:
        tz = dt.datetime(day.year, day.month, day.day, 12).astimezone().utcoffset().total_seconds() / 3600
    jd = day.toordinal() + 1721424.5 - lon / 360
    la = radians(max(-89.9, min(89.9, lat)))
    fajr, isha = METHODS.get(method, METHODS["mwl"])

    def noon(t):
        return 12 - _sun(jd + t / 24)[1]

    def at(alt, t, sign):
        dec = _sun(jd + t / 24)[0]
        x = (sin(radians(alt)) - sin(la) * sin(dec)) / (cos(la) * cos(dec))
        return noon(t) + sign * degrees(acos(x)) / 15 if -1 <= x <= 1 else None

    dec = _sun(jd + 13 / 24)[0]
    asr = degrees(atan2(1, 1 + tan(abs(la - dec))))
    raw = {"fajr": at(-fajr, 5, -1), "sunrise": at(-.833, 6, -1), "dhuhr": noon(12), "asr": at(asr, 13, 1),
           "maghrib": at(-.833, 18, 1), "isha": at(-isha, 18, 1)}
    if raw["sunrise"] is None or raw["maghrib"] is None:        # the sun does not rise or does not set today
        raw["sunrise"], raw["maghrib"] = raw["dhuhr"] - 6, raw["dhuhr"] + 6
    part = (raw["sunrise"] + 24 - raw["maghrib"]) / 7
    for k, other in (("fajr", raw["sunrise"] - part), ("isha", raw["maghrib"] + part), ("asr", raw["dhuhr"] + 3)):
        if raw[k] is None:
            raw[k] = other
    raw["midnight"] = raw["maghrib"] + (raw["fajr"] + 24 - raw["maghrib"]) / 2
    out = {}
    for k, v in raw.items():
        m = floor((v + tz - lon / 15) * 60 + .5) % 1440
        out[k] = "%02d:%02d" % divmod(m, 60)
    return out


def _min(t):
    return int(t[:2]) * 60 + int(t[3:5])


DAY_STARTS = 6      # a new day starts at 6 am, not at midnight (the page has the same in web/parse.js)


def app_day(now):
    """The day Pulse calls today. Prayer times and ticks stay on the real calendar date."""
    return (now - dt.timedelta(hours=DAY_STARTS)).date()


def day_minute(m):
    """Where a clock minute falls inside such a day: 01:00 is at its late end, after 23:00."""
    return m if m >= DAY_STARTS * 60 else m + 1440


def is_due(x, day):
    """Every n days, counted from the last day it was really taken."""
    if x["days"].get(day.isoformat()):
        return False
    n = int(x.get("every") or 1)
    return not any(x["days"].get((day - dt.timedelta(days=i)).isoformat()) for i in range(1, n))


def _in_day(times, k):
    """Minutes from that day's own midnight. Far north in summer, Maghrib or Isha only comes after the next midnight."""
    m = _min(times[k])
    return m + 1440 if k in ("maghrib", "isha") and m < _min(times["dhuhr"]) else m


def due_now(plan, now, times, before=None):
    """[(key, title, text)] that should be on screen at this minute. The caller shows each key once.
    `times` are today's prayer times and `before` yesterday's, for an Isha that comes after midnight."""
    day, m, out = now.date(), now.hour * 60 + now.minute, []
    iso, s = day.isoformat(), plan["settings"]
    if times and s.get("show_prayers", True) and s.get("remind_prayers", True):
        done = plan["prayers"].get(iso, {})
        ends = [_min(times["sunrise"]), _min(times["asr"]), _in_day(times, "maghrib"), _in_day(times, "isha"), 23 * 60 + 55]
        late = _min(times["midnight"])
        if late > 12 * 60:
            ends[4] = late
        for (k, name), end in zip(NAMES, ends):
            if k == "dhuhr" and day.weekday() == 4:
                name = "Jumu'ah"
            start = _in_day(times, k)
            if done.get(k):
                continue
            if start <= m < start + 10:
                out.append((iso + k, "%s, %s" % (name, times[k]), "It's time to pray. Tick it in Pulse when you're done."))
            elif end - 30 <= m < end and m >= start + 10:
                out.append((iso + k + "-late", "%s is not ticked yet" % name, "About %d minutes left." % (end - m)))
        # What belongs to yesterday evening but only comes now, after midnight.
        last, evening = before or times, (day - dt.timedelta(days=1)).isoformat()
        for k, name in NAMES:
            start = _in_day(last, k) - 1440
            if 0 <= start <= m < start + 10 and not plan["prayers"].get(evening, {}).get(k):
                out.append((evening + k, "%s, %s" % (name, last[k]), "It's time to pray. Tick it in Pulse when you're done."))
    if s.get("remind_supplements", True):
        day, m, slots = app_day(now), day_minute(m), {}
        iso = day.isoformat()
        for x in plan["supplements"]:
            if x.get("time") and is_due(x, day):      # no time means any time, so no pop-up
                slots.setdefault(x["time"], []).append(x)
        for t, xs in slots.items():
            for after in (120, 0):          # once on time, once two hours later if still not ticked
                if m >= day_minute(_min(t)) + after:
                    # names stay off the pop-up: anyone near the screen can read it
                    out.append(("%s%s+%d" % (iso, t, after), "Time for your supplements", "%d to take. Open Pulse to tick %s." % (len(xs), "it" if len(xs) == 1 else "them")))
                    break
    return out


TOAST = """$ErrorActionPreference='Stop'
[void][Windows.UI.Notifications.ToastNotificationManager,Windows.UI.Notifications,ContentType=WindowsRuntime]
$x=[Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent('ToastText02')
$n=$x.GetElementsByTagName('text')
[void]$n.Item(0).AppendChild($x.CreateTextNode($env:PULSE_TITLE))
[void]$n.Item(1).AppendChild($x.CreateTextNode($env:PULSE_TEXT))
$x.DocumentElement.SetAttribute('scenario','reminder')
$a=$x.CreateElement('actions');$b=$x.CreateElement('action')
$b.SetAttribute('content','OK');$b.SetAttribute('arguments','dismiss');$b.SetAttribute('activationType','system')
[void]$a.AppendChild($b);[void]$x.DocumentElement.AppendChild($a)
$t=[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe')
$t.Show([Windows.UI.Notifications.ToastNotification]::new($x))
'setting=' + $t.Setting"""


def toast(title, text):
    """Show a pop-up. Returns '' when the computer accepted it, or the reason it did not."""
    if sys.platform != "win32":
        cmd = ["osascript", "-e", "on run argv", "-e", "display notification (item 2 of argv) with title (item 1 of argv)", "-e", "end run", title, text] if sys.platform == "darwin" else ["notify-send", title, text]
        try:
            r = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        except (OSError, subprocess.SubprocessError) as e:
            return "This computer cannot show pop-ups (%s)" % type(e).__name__
        return (r.stderr or "The pop-up was refused").strip()[:300] if r.returncode else ""
    try:
        r = subprocess.run(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", TOAST], capture_output=True, text=True,
                           timeout=30, creationflags=0x08000000, env=dict(os.environ, PULSE_TITLE=title, PULSE_TEXT=text))
    except (OSError, subprocess.SubprocessError) as e:
        return type(e).__name__
    if r.returncode:
        return (r.stderr or "Windows refused the pop-up").strip()[:300]
    return "" if "setting=Enabled" in r.stdout else "Notifications are off in Windows (%s)" % r.stdout.strip()
