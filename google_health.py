"""Read-only link to the Google Health API (where Fitbit Air data lives).

The sign-in files are kept in <home>/.pulse-planner, outside the project folder, and never printed.
"""
import base64
import datetime as dt
import hashlib
import json
import os
import secrets
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

API = "https://health.googleapis.com/v4/users/me"
AUTH = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN = "https://oauth2.googleapis.com/token"
SCOPES = ["https://www.googleapis.com/auth/googlehealth.%s.readonly" % s
          for s in ("activity_and_fitness", "health_metrics_and_measurements", "sleep")]


class HealthError(Exception):
    pass


def _date(d):
    return "%04d-%02d-%02d" % (d["year"], d["month"], d["day"])


def _utc(text):
    text = text.rstrip("Z")
    head, _, frac = text.partition(".")
    return dt.datetime.fromisoformat(head).replace(tzinfo=dt.timezone.utc)


def _local(text, offset):
    """RFC 3339 UTC time plus the API's own offset ("7200s"), as a plain local time."""
    return (_utc(text) + dt.timedelta(seconds=float((offset or "0s").rstrip("s")))).replace(tzinfo=None)


def _num(v):
    return None if v is None else float(v)


# ---- turning Google's answers into our simple day records (pure functions, tested) ----

def parse_sleep(points):
    by_day = {}
    for p in points:
        s = p.get("sleep")
        if not s:
            continue
        iv = s["interval"]
        start = _local(iv["startTime"], iv.get("startUtcOffset"))
        end = _local(iv["endTime"], iv.get("endUtcOffset"))
        summ = s.get("summary") or {}
        stages = {x["type"]: int(x.get("minutes", 0)) for x in summ.get("stagesSummary", []) if x.get("type")}
        rec = {
            "start": start.isoformat(timespec="minutes"), "end": end.isoformat(timespec="minutes"),
            "asleep": int(summ["minutesAsleep"]) if "minutesAsleep" in summ else None,
            "awake": int(summ.get("minutesAwake", 0)),
            "deep": stages.get("DEEP"), "rem": stages.get("REM"), "light": stages.get("LIGHT"),
        }
        if rec["asleep"] is None:
            continue
        main = bool((s.get("metadata") or {}).get("mainSleep"))
        by_day.setdefault(end.date().isoformat(), []).append((main, rec["asleep"], rec))
    out = {}
    for day, recs in by_day.items():
        recs.sort(key=lambda r: (r[0], r[1]), reverse=True)
        out[day] = dict(recs[0][2], naps=sum(r[1] for r in recs[1:]))
    return out


def parse_daily(points, field, value):
    out = {}
    for p in points:
        d = p.get(field)
        if d and d.get(value) is not None:
            out[_date(d["date"])] = round(_num(d[value]), 1)
    return out


def parse_steps(rows):
    out = {}
    for r in rows:
        n = (r.get("steps") or {}).get("countSum")
        if n is not None:
            out[_date(r["civilStartTime"]["date"])] = int(n)
    return out


def parse_exercise(points):
    out = {}
    for p in points:
        e = p.get("exercise")
        if not e:
            continue
        iv = e["interval"]
        a = _local(iv["startTime"], iv.get("startUtcOffset"))
        b = _local(iv["endTime"], iv.get("endUtcOffset"))
        m = e.get("metricsSummary") or {}
        kind = e.get("displayName") or e.get("exerciseType", "Workout").replace("_", " ").capitalize()
        out.setdefault(a.date().isoformat(), []).append({
            "name": kind, "type": e.get("exerciseType", ""), "start": a.strftime("%H:%M"), "minutes": round((b - a).total_seconds() / 60),
            "avg_hr": int(m["averageHeartRateBeatsPerMinute"]) if m.get("averageHeartRateBeatsPerMinute") else None})
    return out


def parse_heart(points, bucket=5):
    """Average heart rate per 5 minutes: {day: [[minute of day, bpm, minutes covered], ...]}."""
    acc = {}
    for p in points:
        h = p.get("heartRate")
        if not h:
            continue
        t = _local(h["sampleTime"]["physicalTime"], h["sampleTime"].get("utcOffset"))
        m = (t.hour * 60 + t.minute) // bucket * bucket
        acc.setdefault(t.date().isoformat(), {}).setdefault(m, []).append(int(h["beatsPerMinute"]))
    return {d: [[m, round(sum(v) / len(v)), bucket] for m, v in sorted(b.items())] for d, b in acc.items()}


class Google:
    def __init__(self, folder=None):
        self.folder = Path(folder or Path.home() / ".pulse-planner")
        self.client_file = self.folder / "google-client.json"
        self.token_file = self.folder / "google-token.json"
        self.pending = {}
        self.lock = threading.Lock()

    def _write(self, path, data):
        self.folder.mkdir(mode=0o700, parents=True, exist_ok=True)
        os.chmod(self.folder, 0o700)        # keys and sign-ins: this user only (Windows keeps them private through the home folder)
        tmp = path.with_suffix(".tmp")
        tmp.unlink(missing_ok=True)
        with os.fdopen(os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w", encoding="utf-8") as f:
            f.write(json.dumps(data))
        os.replace(tmp, path)

    def _client(self):
        try:
            raw = json.loads(self.client_file.read_text(encoding="utf-8"))
        except FileNotFoundError:
            raise HealthError("The Google key file has not been added yet.")
        return raw.get("web") or raw.get("installed")

    def save_client(self, text):
        try:
            raw = json.loads(text)
            c = raw.get("web") or raw.get("installed")
            ok = c and c["client_id"].endswith(".apps.googleusercontent.com") and c["client_secret"]
        except (ValueError, KeyError, AttributeError, TypeError):
            ok = False
        if not ok:
            raise HealthError("That is not the key file Google gives for an OAuth client.")
        self._write(self.client_file, raw)

    def status(self):
        return {"has_client": self.client_file.exists(), "connected": self.token_file.exists()}

    def disconnect(self):
        self.token_file.unlink(missing_ok=True)

    def auth_url(self, redirect):
        c = self._client()
        state, verifier = secrets.token_urlsafe(24), secrets.token_urlsafe(64)
        self.pending = {state: (verifier, redirect, time.time())}
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
        return AUTH + "?" + urllib.parse.urlencode({
            "client_id": c["client_id"], "redirect_uri": redirect, "response_type": "code",
            "scope": " ".join(SCOPES), "access_type": "offline", "prompt": "consent",
            "state": state, "code_challenge": challenge, "code_challenge_method": "S256"})

    def finish(self, state, code):
        item = self.pending.pop(state, None)
        if not item or time.time() - item[2] > 900:
            raise HealthError("This sign-in has expired. Start it again from the Me page.")
        c = self._client()
        tok = self._post_token({"client_id": c["client_id"], "client_secret": c["client_secret"], "code": code,
                                "code_verifier": item[0], "redirect_uri": item[1], "grant_type": "authorization_code"})
        if "refresh_token" not in tok:
            raise HealthError("Google did not give lasting access. Start the sign-in again.")
        tok["expires_at"] = time.time() + tok.get("expires_in", 3600)
        self._write(self.token_file, tok)

    def _post_token(self, form):
        req = urllib.request.Request(TOKEN, urllib.parse.urlencode(form).encode())
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            try:
                why = json.load(e).get("error", "")
            except ValueError:
                why = ""
            if why == "invalid_grant":
                self.disconnect()
                raise HealthError("Google access has ended. Connect again from the Me page.")
            raise HealthError("Google refused the sign-in (%s)." % (why or e.code))
        except urllib.error.URLError:
            raise HealthError("No internet connection to Google.")

    def _access(self):
        with self.lock:
            try:
                tok = json.loads(self.token_file.read_text(encoding="utf-8"))
            except FileNotFoundError:
                raise HealthError("Fitbit is not connected yet.")
            if tok["expires_at"] - time.time() < 120:
                c = self._client()
                new = self._post_token({"client_id": c["client_id"], "client_secret": c["client_secret"],
                                        "refresh_token": tok["refresh_token"], "grant_type": "refresh_token"})
                tok.update(new)
                tok["expires_at"] = time.time() + new.get("expires_in", 3600)
                self._write(self.token_file, tok)
            return tok["access_token"]

    def _call(self, path, params=None, body=None):
        url = API + path + ("?" + urllib.parse.urlencode(params) if params else "")
        req = urllib.request.Request(url, json.dumps(body).encode() if body else None,
                                     {"Authorization": "Bearer " + self._access(), "Accept": "application/json",
                                      "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=40) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            try:
                msg = json.load(e)["error"]["message"]
            except (ValueError, KeyError, TypeError):
                msg = ""
            raise HealthError("Google Health answered %d. %s" % (e.code, msg[:200]))
        except urllib.error.URLError:
            raise HealthError("No internet connection to Google.")

    def _list(self, kind, flt, size=1000, pages=120):
        out, token = [], None
        for _ in range(pages):
            q = {"filter": flt, "pageSize": size}
            if token:
                q["pageToken"] = token
            r = self._call("/dataTypes/%s/dataPoints" % kind, q)
            out += r.get("dataPoints", [])
            token = r.get("nextPageToken")
            if not token:
                return out
        raise HealthError("Too much %s data came back; nothing was saved for it." % kind)

    def fetch(self, days=45, heart_days=2, today=None):
        """Returns (days, hearts, problems). One missing data type never blocks the others."""
        today = today or dt.date.today()
        since = (today - dt.timedelta(days=days - 1)).isoformat()
        out, hearts, problems = {}, {}, []

        def put(key, values):
            for d, v in values.items():
                out.setdefault(d, {})[key] = v

        def daily(kind, field, value):
            return parse_daily(self._list(kind, '%s.date >= "%s"' % (kind.replace("-", "_"), since)), field, value)

        def steps():
            c = lambda d: {"date": {"year": d.year, "month": d.month, "day": d.day}}
            got, end, first = {}, today + dt.timedelta(days=1), today - dt.timedelta(days=days - 1)
            while end > first:          # Google allows at most 90 days in one question
                start = max(first, end - dt.timedelta(days=85))
                r = self._call("/dataTypes/steps/dataPoints:dailyRollUp", body={"windowSizeDays": 1, "range": {"start": c(start), "end": c(end)}})
                got.update(parse_steps(r.get("rollupDataPoints", [])))
                end = start
            return got

        jobs = [
            ("sleep", lambda: parse_sleep(self._list("sleep", 'sleep.interval.civil_end_time >= "%s"' % since, 25))),
            ("steps", steps),
            ("rhr", lambda: daily("daily-resting-heart-rate", "dailyRestingHeartRate", "beatsPerMinute")),
            ("hrv", lambda: daily("daily-heart-rate-variability", "dailyHeartRateVariability",
                                  "averageHeartRateVariabilityMilliseconds")),
            ("spo2", lambda: daily("daily-oxygen-saturation", "dailyOxygenSaturation", "averagePercentage")),
            ("resp", lambda: daily("daily-respiratory-rate", "dailyRespiratoryRate", "breathsPerMinute")),
            ("workouts", lambda: parse_exercise(self._list(
                "exercise", 'exercise.interval.civil_start_time >= "%s"' % since, 25))),
        ]
        for key, job in jobs:
            try:
                put(key, job())
            except HealthError as e:
                if not self.token_file.exists():
                    raise
                problems.append("%s: %s" % (key, e))
        try:
            h0 = (today - dt.timedelta(days=heart_days - 1)).isoformat()
            hearts = parse_heart(self._list("heart-rate", 'heart_rate.sample_time.civil_time >= "%s"' % h0, 10000))
        except HealthError as e:
            problems.append("heart: %s" % e)
        if len(problems) == len(jobs) + 1:
            raise HealthError(problems[0])
        return out, hearts, problems
