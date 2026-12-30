"""Sets your choices in the running app, so an assistant can do it for you. Start Pulse first.

python choose.py --name Sam --fitbit off --hide prayers study
python choose.py --city "New York" --lat 40.7128 --lon -74.0060 --method isna --week-start sunday --currency USD

Everything here is also on the Me page. Only what you name is changed. Add --demo to try it on the preview.
"""
import argparse
import json
import urllib.error
import urllib.request

from reminders import METHODS

PARTS = ("prayers", "reading", "study", "money")
STARTS = {"saturday": 6, "sunday": 0, "monday": 1}


def settings_from(a):
    s = {}
    if a.name is not None:
        s["name"] = a.name.strip()[:40]
    if a.fitbit:
        s["health"] = a.fitbit == "on"
    for part in a.show or []:
        s["show_" + part] = True
    for part in a.hide or []:
        s["show_" + part] = False
    if a.lat is not None:
        s.update(lat=a.lat, lon=a.lon, city=(a.city or "").strip()[:60])
    if a.method:
        s["pray_method"] = a.method
    if a.week_start:
        s["week_start"] = STARTS[a.week_start]
    return s


def options(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--name", help="what the app calls you; empty for no name")
    p.add_argument("--fitbit", choices=("on", "off"), help="sleep, heart rate, steps and the Body page")
    p.add_argument("--show", nargs="+", choices=PARTS)
    p.add_argument("--hide", nargs="+", choices=PARTS)
    p.add_argument("--city")
    p.add_argument("--lat", type=float)
    p.add_argument("--lon", type=float)
    p.add_argument("--method", choices=METHODS, help="how prayer times are worked out")
    p.add_argument("--week-start", choices=STARTS)
    p.add_argument("--currency", help="three letters, like EUR")
    p.add_argument("--demo", action="store_true")
    a = p.parse_args(argv)
    if (a.lat is None) != (a.lon is None) or (a.city and a.lat is None):
        p.error("a city needs both --lat and --lon")
    if a.lat is not None and not (-90 <= a.lat <= 90 and -180 <= a.lon <= 180):
        p.error("--lat goes from -90 to 90 and --lon from -180 to 180")
    if a.currency:
        a.currency = a.currency.upper()
        if not (len(a.currency) == 3 and a.currency.isascii() and a.currency.isalpha()):
            p.error("--currency is three letters, like EUR")
    return a


def main():
    a = options()
    home = "http://localhost:%d" % (4871 if a.demo else 4870)

    def call(path, body=None):
        r = urllib.request.Request(home + path, None if body is None else json.dumps(body).encode(), {"Origin": home, "Content-Type": "application/json"})
        with urllib.request.urlopen(r, timeout=10) as x:
            return json.load(x)

    try:
        s = settings_from(a)
        if s:
            plan = call("/api/all")["plan"]
            call("/api/plan", {"base": plan, "mine": dict(plan, settings=dict(plan["settings"], **s))})
        if a.currency:
            call("/api/money", {"ops": [{"op": "settings", "settings": {"currency": a.currency}}]})
    except urllib.error.HTTPError as e:
        raise SystemExit("Pulse refused the change (%s)." % e.code)
    except OSError:
        raise SystemExit("Pulse is not running. Start it first, then run this again.")
    print("Done. Refresh the page to see it." if s or a.currency else "Nothing to change. Run: python choose.py --help")


if __name__ == "__main__":
    main()
