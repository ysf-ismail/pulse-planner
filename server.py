"""Pulse: a private daily planner. Runs only on this laptop.

python server.py            the real app, on http://localhost:4870
python server.py --demo     made-up data on http://localhost:4871, saves nothing
"""
import csv
import datetime as dt
import json
import math
import os
import queue
import random
import shutil
import subprocess
import sys
import threading
import time
import urllib.parse
from collections import deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import bar
import reminders
import scores
from google_health import Google, HealthError
from merge import merge3
from money import Money

HERE = Path(__file__).resolve().parent
DEMO = "--demo" in sys.argv
PORT = 4871 if DEMO else 4870
DATA = HERE / "data"
WEB = HERE / "web"
TYPES = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
         ".svg": "image/svg+xml", ".ttf": "font/ttf", ".png": "image/png", ".webmanifest": "application/manifest+json"}
EMPTY = {"rev": 0, "tasks": [], "habits": [
    {"id": "h-sleep", "name": "Sleep enough", "source": "sleep", "days": {}},
    {"id": "h-steps", "name": "Reach my steps", "source": "steps", "days": {}},
    {"id": "h-move", "name": "Work out", "source": "workout", "days": {}},
], "goals": [], "water": {}, "notes": {}, "settings": {}, "sleep_log": {}, "step_log": {}, "reading": {},
    "week_habit": {}, "wheel": {}, "supplements": [], "counters": [], "prayers": {}, "books": [], "workouts": {}, "study": {}}


MAX_WAITING = 16    # long polls held at once; one more is simply answered at once
MAX_WAIT = 25       # seconds


class Store:
    """Small JSON files, written in one go so a crash can't leave half a file."""

    def __init__(self):
        self.lock = threading.RLock()
        self.changed, self.waiting = threading.Condition(self.lock), 0
        self.plan = self._read("planner.json", json.loads(json.dumps(EMPTY)))
        try:
            self.undos = self._read("bar-undo.json", {"list": []})["list"]      # what the bar changed last, newest at the end
        except ValueError:
            self.undos = []
        self.health = self._read("health.json", {"days": {}, "hearts": {}, "synced_at": None, "problems": []})

    def _read(self, name, default):
        f = DATA / name
        if DEMO or not f.exists():
            return default
        return dict(default, **json.loads(f.read_text(encoding="utf-8")))

    def _write(self, name, value):
        if DEMO:
            return
        DATA.mkdir(exist_ok=True)
        f = DATA / name
        if name == "planner.json" and f.exists():
            b = DATA / "backups"
            b.mkdir(exist_ok=True)
            copy = b / ("planner-%s.json" % dt.date.today().isoformat())
            if not copy.exists():
                shutil.copy2(f, copy)
        tmp = f.with_suffix(".tmp")
        tmp.write_text(json.dumps(value, ensure_ascii=False), encoding="utf-8")
        os.replace(tmp, f)

    def _set(self, plan):
        """The one place the plan is swapped: everyone waiting for a change is woken. The lock is held."""
        self.plan = plan
        self.changed.notify_all()

    def wait_rev(self, since, seconds):
        """Returns when the number is not `since` any more, or after `seconds`."""
        with self.lock:
            if seconds <= 0 or self.plan["rev"] != since or self.waiting >= MAX_WAITING:
                return
            self.waiting += 1
            try:
                self.changed.wait_for(lambda: self.plan["rev"] != since, seconds)
            finally:
                self.waiting -= 1

    def bar_edit(self, changes):
        """A request from the bar, all or nothing. Returns what to tell it."""
        with self.lock:
            new = json.loads(json.dumps(self.plan))
            part = lambda plan: json.loads(json.dumps({k: plan[k] for k in bar.KEYS}))
            if isinstance(changes, list) and changes == [{"kind": "undo"}]:
                if not self.undos:
                    raise ValueError("There is nothing from the bar to undo.")
                last, kept = self.undos[-1], []
                for k in bar.KEYS:
                    new[k] = bar.unmerge(last["before"][k], last["after"][k], new[k], kept)
                undos, out = self.undos[:-1], {"changed": ["undo"] if new != self.plan else []}
                if kept:
                    out["kept_newer"] = len(kept)     # changed elsewhere since, so left alone
            else:
                done = bar.change(new, changes)
                out = {"changed": done}
                clash = bar.overlaps(new, {i for i, c in zip(done, changes) if c["kind"] in ("block_add", "block_edit")})
                if clash:
                    out["overlaps"] = clash
                if any(c["kind"].endswith("_delete") for c in changes):
                    self._copy_before_delete()
                undos = (self.undos + [{"before": part(self.plan), "after": part(new)}])[-10:]
            self._write("bar-undo.json", {"list": undos})
            if new != self.plan:
                new["rev"] += 1
                self._write("planner.json", new)
                self._set(new)
            self.undos = undos
            return dict(out, rev=self.plan["rev"])

    def _copy_before_delete(self):
        """The plan as it was, kept in data/backups. The newest 20 stay."""
        if DEMO:
            return
        folder = DATA / "backups"
        folder.mkdir(parents=True, exist_ok=True)
        name = "before-delete-%s.json" % dt.datetime.now().strftime("%Y%m%d-%H%M%S-%f")
        (folder / name).write_text(json.dumps(self.plan, ensure_ascii=False), encoding="utf-8")
        for old in sorted(folder.glob("before-delete-*.json"))[:-20]:
            old.unlink()

    def save_plan(self, new):
        with self.lock:
            if new.get("rev") != self.plan["rev"]:
                return False
            keep = {k: new[k] for k in EMPTY if k in new}
            for k, v in EMPTY.items():
                if type(keep.get(k)) is not type(v):
                    raise ValueError("Bad planner data: " + k)
            keep["rev"] = self.plan["rev"] + 1
            self._write("planner.json", keep)
            self._set(keep)
            return True

    def merge_plan(self, base, mine):
        """What the page changed since it last read the plan, on top of anything that changed meanwhile."""
        with self.lock:
            new = merge3(*({k: v for k, v in p.items() if k in EMPTY and k != "rev"} for p in (base, mine, self.plan)))
            return self.save_plan(dict(new, rev=self.plan["rev"]))

    def edit_plan(self, change):
        """A change that did not come from the page. Raises the number, so an open page fetches it."""
        with self.lock:
            new = json.loads(json.dumps(self.plan))
            change(new)
            new["rev"] += 1
            self._write("planner.json", new)
            self._set(new)

    def merge_health(self, days, hearts, problems, history=False):
        with self.lock:
            h = json.loads(json.dumps(self.health))
            for d, v in days.items():
                h["days"].setdefault(d, {}).update(v)
            h["hearts"].update(hearts)
            h["synced_at"] = dt.datetime.now().isoformat(timespec="seconds")
            h["problems"] = problems
            h["history"] = h.get("history", False) or history
            self._write("health.json", h)
            self.health = h

    def body(self):
        with self.lock:
            days = json.loads(json.dumps(self.health["days"]))
            hearts = dict(self.health["hearts"])
            settings = self.plan["settings"]
        return {"days": scores.add_scores(days, hearts, settings), "hearts": hearts,
                "synced_at": self.health["synced_at"], "problems": self.health["problems"],
                "defaults": scores.DEFAULTS}


class Live:
    """Keeps the Bluetooth reader running while it is wanted and shares every beat."""

    def __init__(self):
        self.lock = threading.RLock()
        self.listeners = set()
        self.recent = deque(maxlen=1200)
        self.state = {"state": "off", "detail": ""}
        self.names = []
        self.wanted = False
        self.name = ""
        self.proc = None
        self.run = 0

    def publish(self, msg):
        with self.lock:
            for q in list(self.listeners):
                try:
                    q.put_nowait(msg)
                except queue.Full:
                    self.listeners.discard(q)

    def set_state(self, state, detail=""):
        self.state = {"state": state, "detail": detail}
        self.publish(dict(self.state, type="state"))

    def start(self, name=""):
        self.stop()
        with self.lock:
            self.wanted, self.name, self.names = True, name, []
            self.run += 1
            threading.Thread(target=self._demo if DEMO else self._loop, args=(self.run,), daemon=True).start()

    def stop(self):
        with self.lock:
            self.wanted = False
            self.run += 1
            p, self.proc = self.proc, None
        if p:
            try:
                p.stdin.close()
                p.wait(4)
            except (OSError, subprocess.TimeoutExpired):
                p.kill()
        self.set_state("off")

    def beat(self, bpm, rr, contact=True):
        if not contact or not 25 <= bpm <= 240:
            return
        now = dt.datetime.now()
        b = {"t": int(now.timestamp() * 1000), "bpm": bpm}
        self.recent.append(b)
        if not DEMO:
            folder = DATA / "heart"
            folder.mkdir(parents=True, exist_ok=True)
            f = folder / (now.date().isoformat() + ".csv")
            new = not f.exists()
            try:
                with f.open("a", newline="", encoding="utf-8") as out:
                    w = csv.writer(out)
                    if new:
                        w.writerow(["time", "bpm", "beat_gaps_ms"])
                    w.writerow([now.isoformat(timespec="seconds"), bpm, " ".join(map(str, rr))])
            except PermissionError:
                pass  # the file is open in Excel; the live screen keeps going
        self.publish(dict(b, type="beat"))

    def _loop(self, run):
        exe = HERE / "reader" / "PulseReader.exe"
        if os.name != "nt" or not exe.exists():
            self.set_state("no_reader", "Open the reader folder and run build.cmd once, then start again." if os.name == "nt" else "Live heart rate works on Windows only.")
            return
        while self.wanted and self.run == run:
            try:
                p = subprocess.Popen([str(exe)] + ([self.name] if self.name else []), stdin=subprocess.PIPE,
                                     stdout=subprocess.PIPE, text=True, encoding="utf-8",
                                     creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            except OSError as e:
                self.set_state("no_reader", "The heart rate reader could not start: %s" % e)
                return
            with self.lock:
                if self.run != run:
                    p.stdin.close()
                    return
                self.proc = p
            for line in p.stdout:
                if self.run != run:
                    break
                try:
                    m = json.loads(line)
                except ValueError:
                    continue
                if m["type"] == "beat":
                    self.beat(m["bpm"], m["rr"], m["contact"])
                elif m["type"] == "choose":
                    self.names = m["names"]
                    self.set_state("choose")
                else:
                    self.set_state(m["state"], m["detail"])
            p.wait()
            for _ in range(5):
                if self.run != run:
                    return
                time.sleep(1)

    def _demo(self, run):
        self.set_state("live", "Made-up band")
        t = time.time()
        if not self.recent:
            for i in range(600, 0, -1):
                self.recent.append({"t": int((t - i) * 1000), "bpm": demo_bpm(t - i)})
        while self.run == run:
            self.beat(demo_bpm(time.time()), [])
            time.sleep(1)


def demo_bpm(t):
    return round(71 + 7 * math.sin(t / 47) + 4 * math.sin(t / 13) + 2 * math.sin(t / 3.1))


def demo_fill(store):
    r = random.Random(7)
    today = dt.date.today()
    days, hearts = {}, {}
    for i in range(500, -1, -1):
        d = today - dt.timedelta(days=i)
        asleep = r.randint(350, 490)
        bed = dt.datetime.combine(d, dt.time(0, 0)) + dt.timedelta(minutes=r.randint(-40, 80))
        awake = r.randint(18, 55)
        deep, rem = int(asleep * r.uniform(.14, .22)), int(asleep * r.uniform(.18, .26))
        days[d.isoformat()] = {
            "steps": r.randint(3200, 12500) if i else 5240, "rhr": round(58 + r.gauss(0, 2)), "hrv": round(52 + r.gauss(0, 7), 1),
            "spo2": round(96.5 + r.gauss(0, .5), 1), "resp": round(14.4 + r.gauss(0, .5), 1),
            "sleep": {"start": bed.isoformat(timespec="minutes"), "naps": 0, "asleep": asleep, "awake": awake,
                      "end": (bed + dt.timedelta(minutes=asleep + awake)).isoformat(timespec="minutes"),
                      "deep": deep, "rem": rem, "light": asleep - deep - rem}}
        if d.weekday() in (0, 2, 5):
            days[d.isoformat()]["workouts"] = [{"name": ["Strength training", "Run", "Football"][i % 3], "start": "18:00", "minutes": 55, "avg_hr": 124}]
    for back in (0, 1):
        d = today - dt.timedelta(days=back)
        s = days[d.isoformat()]["sleep"]
        up = dt.datetime.fromisoformat(s["end"]).hour * 60
        end = 24 * 60 if back else dt.datetime.now().hour * 60 + dt.datetime.now().minute
        rows = []
        for m in range(0, end, 5):
            base = 54 if m < up else 76 + 9 * math.sin(m / 95)
            if 1080 <= m < 1135 and "workouts" in days[d.isoformat()]:
                base = 128
            rows.append([m, round(base + r.gauss(0, 3)), 5])
        hearts[d.isoformat()] = rows
    store.merge_health(days, hearts, [])
    iso = lambda n: (today + dt.timedelta(days=n)).isoformat()
    offset = dt.datetime.now().astimezone().utcoffset().total_seconds()      # a made-up place in your own time zone
    MONEY.apply([{"op": "settings", "settings": {"budget": 900}}] + [
        {"op": "put", "row": {"id": "d%d" % i, "date": iso(-n), "amount": a, "category": c, "method": "cash", "note": t, "createdAt": iso(-n)}}
        for i, (n, a, c, t) in enumerate([(0, 9, "eating", "Lunch"), (0, 3, "transport", "Bus"), (0, 22, "groceries", "Fruit"), (1, 14, "fun", "Cinema"), (3, 48, "groceries", "Weekly shop"), (35, 60, "groceries", "Weekly shop")])])
    store.plan.update({
        "tasks": [
            {"id": "t1", "title": "Reply to emails", "date": iso(0), "time": "11:00", "mins": 45, "repeat": [], "done": {iso(0): True}},
            {"id": "t2", "title": "Book a haircut", "date": iso(0), "time": "14:30", "mins": 20, "repeat": [], "done": {}},
            {"id": "t3", "title": "Gym", "date": iso(0), "time": "18:00", "mins": 60, "repeat": [0, 1, 3, 5], "done": {}},
            {"id": "t4", "title": "Buy a birthday card", "date": iso(0), "time": "", "mins": 30, "repeat": [], "done": {}},
            {"id": "t5", "title": "Dentist", "date": iso(2), "time": "16:00", "mins": 45, "repeat": [], "done": {}}],
        "goals": [
            {"id": "g1", "title": "Learn to cook five dinners", "area": "", "steps": [
                {"id": "a", "title": "Pick the five", "done": True}, {"id": "b", "title": "Cook the first one", "done": False},
                {"id": "c", "title": "Cook it again without the recipe", "done": False}]},
            {"id": "g2", "title": "Walk every weekend", "area": "", "steps": []}],
        "water": {iso(0): 3}, "notes": {iso(0): "A quiet morning. Try the new park on Saturday."},
        "prayers": {iso(0): {"fajr": True, "dhuhr": True}, **{iso(-i): dict.fromkeys(["fajr", "dhuhr", "asr", "maghrib", "isha"][i % 3:], True) for i in range(1, 7)}},
        "books": [{"id": "b1", "title": "Example book", "pages": 240, "read": 64, "done": ""}],
        "reading": {iso(0): 6, iso(-1): 5, iso(-8): 24, iso(-15): 21, iso(-29): 30}, "week_habit": {iso(-1): True}, "wheel": {"mind": 7, "money": 5, "love": 4, "home": 7, "work": 6, "growth": 3, "fun": 5},
        "supplements": [{"id": "s1", "name": "Example supplement", "time": "10:45", "every": 2, "days": {iso(-1): True}}],
        "counters": [{"id": "c1", "name": "late snacks", "start": iso(-4)}],
        "workouts": {iso(0): ["run", "strength"]}, "settings": {"name": "Alex", "max_hr": 190, "city": "Example city", "lat": 30, "lon": round(offset / 240)},
        "study": {"link": "", "subjects": {
            "sa": {"name": "Example subject A", "exam": iso(6), "at": "13:30", "lectures": 8, "tutorials": [1, 2, 3, 4, 5, 6], "folder": ""},
            "sb": {"name": "Example subject B", "exam": iso(11), "at": "13:30", "lectures": 10, "tutorials": [1, 2, 3, 4, 5], "folder": ""}},
            "done": {"sa:L1": True, "sa:L2": True, "sa:T1": True, "sb:L1": True},
            "blocks": [dict(dict(id="d%d" % i, x="", L=[], T=[], exam=False, done=False), **b) for i, b in enumerate([
                {"date": iso(0), "a": "09:00", "b": "11:00", "s": "sa", "h": "Lecture 3 and Tutorial 2", "x": "Do questions 1 to 9 on paper", "L": [3], "T": [2]},
                {"date": iso(0), "a": "20:00", "b": "22:00", "s": "sb", "h": "Watch the Lecture 2 video", "L": [2]},
                {"date": iso(1), "a": "12:00", "b": "14:00", "s": "sa", "h": "Lecture 4", "L": [4]},
                {"date": iso(6), "a": "13:30", "b": "15:30", "s": "sa", "h": "Final exam", "exam": True}])]}})


STORE, LIVE, GOOGLE = Store(), Live(), Google()
MONEY = Money(DATA, DEMO)
SYNC = {"running": False, "error": "", "history": False}
TRIED = {"at": 0.0}     # an incomplete history load is retried every 6 hours, not every 15 minutes
HISTORY_DAYS = 5 * 365


def days_missed():
    """The last week, plus however long Pulse was off."""
    try:
        gap = (dt.datetime.now() - dt.datetime.fromisoformat(STORE.health["synced_at"])).days
    except (KeyError, TypeError, ValueError):
        gap = 0
    return min(HISTORY_DAYS, max(0, gap) + 7)


def health_on():
    return STORE.plan["settings"].get("health") is True


def sync():
    if DEMO or SYNC["running"]:
        return
    SYNC.update(running=True, error="")
    try:
        whole = not STORE.health.get("history") and time.time() - TRIED["at"] > 6 * 3600
        STORE.merge_health(*GOOGLE.fetch(days=max(30, days_missed()) if whole else days_missed(), heart_days=14 if whole else min(14, days_missed() - 5)))
        if whole:                       # recent days show first, then everything older
            SYNC["history"] = True
            TRIED["at"] = time.time()
            LIVE.publish({"type": "health"})
            days, hearts, problems = GOOGLE.fetch(days=HISTORY_DAYS, heart_days=1)
            STORE.merge_health(days, hearts, problems, history=not problems)
    except HealthError as e:
        SYNC["error"] = str(e)
    except Exception as e:
        SYNC["error"] = "Reading Google's answer failed (%s)." % type(e).__name__
        import traceback
        traceback.print_exc()
    finally:
        SYNC.update(running=False, history=False)
        LIVE.publish({"type": "health"})


def prayer_days():
    t, s = dt.date.today(), dict(scores.DEFAULTS, **STORE.plan["settings"])
    lat, lon = s["lat"], s["lon"]
    if not s["show_prayers"] or not all(type(x) in (int, float) for x in (lat, lon)) or abs(lat) > 90 or abs(lon) > 180:
        return {}       # no city chosen yet: no times are shown, and none are guessed
    return {d.isoformat(): reminders.prayer_times(d, lat, lon, method=s["pray_method"]) for d in (t + dt.timedelta(days=i) for i in range(-2, 2))}     # -2: until 6 am the page's yesterday is two dates back


def remind_forever():
    shown = set()
    while True:
        try:
            now = dt.datetime.now()
            with STORE.lock:
                plan = json.loads(json.dumps(STORE.plan))
            days = prayer_days()
            times, before = (days.get((now.date() - dt.timedelta(days=i)).isoformat()) for i in (0, 1))
            for key, title, text in reminders.due_now(plan, now, times, before):
                if key not in shown:
                    shown.add(key)
                    problem = reminders.toast(title, text)
                    if problem:
                        print("Reminder not shown:", problem)
        except Exception as e:      # one bad minute must not end every later reminder
            print("Reminder check failed:", type(e).__name__, e)
        time.sleep(20)


def sync_forever():
    while True:
        if health_on() and GOOGLE.status()["connected"]:
            sync()
        time.sleep(15 * 60)


class Handler(BaseHTTPRequestHandler):
    # One request per connection: a refused request can never leave bytes behind to be read as a second one.
    protocol_version = "HTTP/1.0"

    def log_message(self, *a):
        pass

    def send(self, code, body=b"", kind="application/json", extra=None):
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(code)
        for k, v in dict({"Content-Type": kind, "Content-Length": str(len(body)), "Cache-Control": "no-store",
                          "X-Content-Type-Options": "nosniff", "X-Frame-Options": "SAMEORIGIN", "Referrer-Policy": "no-referrer",
                          "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'"}, **(extra or {})).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def allowed(self, writing):
        """Only pages from this app, on this laptop, may talk to it."""
        ok = {"localhost:%d" % PORT, "127.0.0.1:%d" % PORT}
        if self.headers.get("Host") not in ok:
            return False
        origin = self.headers.get("Origin")
        if writing or origin:
            return origin is not None and origin.replace("http://", "", 1) in ok
        return True

    def refuse(self):
        """403, after reading a small body: closing with it unread can drop the answer on Windows."""
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if 0 < n <= 65536:
                self.rfile.read(n)
        except (ValueError, OSError):
            pass
        self.close_connection = True
        return self.send(403, {"error": "Not allowed"})

    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        if not 0 <= n <= 5_000_000:
            raise ValueError("Too big")
        return self.rfile.read(n).decode("utf-8")

    def do_GET(self):
        if not self.allowed(False):
            return self.send(403, {"error": "Not allowed"})
        url = urllib.parse.urlparse(self.path)
        if url.path == "/api/all":
            return self.send(200, {"plan": STORE.plan, "prayers": prayer_days(), "body": STORE.body(), "demo": DEMO, "sync": SYNC,
                                   "google": GOOGLE.status() if not DEMO else {"has_client": True, "connected": True},
                                   "live": LIVE.state, "names": LIVE.names, "folder": str(DATA / "heart"), "windows": os.name == "nt"})
        if url.path == "/api/live":
            return self.stream()
        if url.path == "/api/bar":
            return self.bar_read(urllib.parse.parse_qs(url.query))
        if url.path == "/api/money":
            return self.send(200, MONEY.all())
        if url.path == "/connect":
            try:
                return self.send(302, b"", extra={"Location": GOOGLE.auth_url("http://localhost:%d/oauth" % PORT)})
            except HealthError as e:
                return self.send(302, b"", extra={"Location": "/?problem=" + urllib.parse.quote(str(e)) + "#setup"})
        if url.path == "/oauth":
            q = urllib.parse.parse_qs(url.query)
            try:
                if "code" not in q:
                    raise HealthError("Google sign-in was cancelled.")
                GOOGLE.finish(q.get("state", [""])[0], q["code"][0])
                threading.Thread(target=sync, daemon=True).start()
                return self.send(302, b"", extra={"Location": "/#body"})
            except HealthError as e:
                return self.send(302, b"", extra={"Location": "/?problem=" + urllib.parse.quote(str(e)) + "#setup"})
        name = "index.html" if url.path == "/" else url.path.lstrip("/")
        f = (WEB / name).resolve()
        if f.parent != WEB or not f.is_file() or f.suffix not in TYPES:
            return self.send(404, {"error": "Not found"})
        page = f.read_bytes()
        if name == "index.html":      # your menu from the first moment, before any data loads
            q = STORE.plan["settings"]
            hide = " ".join(k for k, on in (("body", health_on()), ("study", q.get("show_study") is not False), ("money", q.get("show_money") is not False)) if not on)
            tag = '<html lang="en" data-hide="%s">' % hide
            page = page.replace(b'<html lang="en">', tag.encode(), 1)
        extra = {"Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:"} if name == "money.html" else None
        self.send(200, page, TYPES[f.suffix], extra)

    def stream(self):
        q = queue.Queue(maxsize=500)
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Connection", "close")
        self.end_headers()
        self.close_connection = True
        with LIVE.lock:
            first = {"type": "history", "beats": list(LIVE.recent), "state": LIVE.state, "names": LIVE.names, "rev": STORE.plan["rev"]}
            LIVE.listeners.add(q)
        try:
            msg = first
            while True:
                self.wfile.write(b"data: " + json.dumps(msg).encode() + b"\n\n" if msg else b": still here\n\n")
                self.wfile.flush()
                try:
                    msg = q.get(timeout=15)
                except queue.Empty:
                    msg = None
        except OSError:
            pass
        finally:
            LIVE.listeners.discard(q)

    def bar_allowed(self):
        """A write by the bar: it says who it is, and comes from no page but our own. A web page cannot do both."""
        return self.headers.get("X-Smooth") == "1" and (self.headers.get("Origin") is None and self.allowed(False) or self.allowed(True))

    def bar_read(self, q):
        """?since=<rev>&wait=<seconds>: held until the number is not that one. Without them, answered at once."""
        try:
            since, wait = int(q["since"][0]), float(q.get("wait", ["0"])[0])
            STORE.wait_rev(since, min(wait, MAX_WAIT) if wait > 0 else 0)
        except (KeyError, ValueError):
            pass
        with STORE.lock:
            answer = json.dumps(dict(bar.day(), rev=STORE.plan["rev"], plan=bar.view(STORE.plan)), ensure_ascii=False).encode()
        try:
            self.send(200, answer)      # outside the lock: a slow reader holds up nobody
        except OSError:
            self.close_connection = True     # it gave up waiting

    def bar_write(self):
        if not self.bar_allowed():
            return self.refuse()
        try:
            asked = json.loads(self.body())
            if any(k.startswith("__") for k in asked):
                raise ValueError("That is not a change.")
            out = STORE.bar_edit(asked["changes"])
        except (ValueError, KeyError, TypeError, AttributeError, RecursionError) as e:
            self.close_connection = True
            return self.send(400, {"error": "Nothing changed. %s" % e})
        except OSError:
            return self.send(500, {"error": "Nothing changed. The plan could not be saved."})
        LIVE.publish({"type": "plan"})
        self.send(200, dict(out, **bar.day()))

    def do_POST(self):
        if self.path == "/api/bar":       # its own door: see bar_allowed
            return self.bar_write()
        if not self.allowed(True):
            return self.refuse()
        try:
            text = self.body()
            path = self.path
            if path == "/api/plan":
                q = json.loads(text)
                STORE.merge_plan(q["base"], q["mine"])
                return self.send(200, {"rev": STORE.plan["rev"], "plan": STORE.plan})
            if path == "/api/money":
                return self.send(200, {"ok": True, "applied": MONEY.apply(json.loads(text).get("ops"))})
            if path == "/api/live/start":
                LIVE.start(str(json.loads(text or "{}").get("name", ""))[:80])
                return self.send(200, {})
            if path == "/api/live/stop":
                LIVE.stop()
                return self.send(200, {})
            if DEMO:
                return self.send(400, {"error": "This is the preview. Open the real app to connect."})
            if path == "/api/remind/test":
                return self.send(200, {"problem": reminders.toast("Pulse reminders work", "This is how a reminder will look.")})
            if path == "/api/google/client":
                GOOGLE.save_client(text)
                return self.send(200, {})
            if path == "/api/google/disconnect":
                GOOGLE.disconnect()
                return self.send(200, {})
            if path == "/api/sync":
                sync()
                return self.send(200, SYNC)
            self.send(404, {"error": "Not found"})
        except (ValueError, KeyError, TypeError, AttributeError, HealthError) as e:
            self.send(400, {"error": str(e) or "Bad request"})


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = False


def main():
    if sys.stdout is None:              # started without a window: keep messages in a small file
        if not DEMO:
            DATA.mkdir(exist_ok=True)
        log = DATA / "pulse.log"       # added to, so the reason for a crash survives the restart
        mode = "a" if not DEMO and log.exists() and log.stat().st_size < 1_000_000 else "w"
        sys.stdout = sys.stderr = open(os.devnull if DEMO else log, mode, encoding="utf-8", buffering=1)
    try:
        srv = Server(("127.0.0.1", PORT), Handler)
    except OSError:
        print("Pulse is already running: http://localhost:%d" % PORT)
        return
    if DEMO:
        demo_fill(STORE)
        LIVE.start()
    else:
        threading.Thread(target=sync_forever, daemon=True).start()
    if not DEMO:
        threading.Thread(target=remind_forever, daemon=True).start()
    print("Pulse is running: http://localhost:%d" % PORT)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        LIVE.stop()


if __name__ == "__main__":
    main()
