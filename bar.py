"""What the bar on the taskbar may see of the plan, and what it may tick or change. See /api/bar in server.py."""
import datetime as dt
import json
import re
import secrets
import unicodedata

from merge import NONE, _rows
from reminders import DAY_STARTS, app_day

PRAYERS = ("fajr", "dhuhr", "asr", "maghrib", "isha")
KEYS = ("tasks", "study", "prayers")       # the only parts of the plan the bar can change, so the only parts undo looks at
MAX_PLAN = 850_000                          # a plan is never let grow past this from the bar
# kind: (must have, may have). Anything else in the change is refused.
BLOCK = ("subject", "title", "date", "start", "end", "details", "lectures", "tutorials")
EDITS = {"task_add": (("title", "date"), ("time",)), "task_edit": (("id",), ("title", "date", "time")), "task_delete": (("id",), ()),
         "block_add": (BLOCK[:5], BLOCK[5:]), "block_edit": (("id",), BLOCK), "block_delete": (("id",), ())}
FIELD = {"date": "date", "start": "a", "end": "b", "subject": "s", "title": "h", "details": "x", "lectures": "L", "tutorials": "T"}


def _prayer_dates():
    """Today and the day before it. Until 6 am also the new calendar date, for its Fajr."""
    now = dt.datetime.now()
    day = app_day(now)
    return sorted({d.isoformat() for d in (day - dt.timedelta(days=1), day, now.date())})


def day():
    """The two fields that tell the bar what Pulse calls today."""
    return {"today": app_day(dt.datetime.now()).isoformat(), "day_start": DAY_STARTS}


def view(plan):
    """Study, tasks, prayers of two days, and the place for the prayer times. Nothing about the body, notes or money."""
    ticked = plan.get("prayers") or {}
    study = plan.get("study") or {}
    settings = plan.get("settings") or {}
    keys = _prayer_dates()
    return {"tasks": plan.get("tasks") or [],
            "study": {k: study.get(k) or e for k, e in (("subjects", {}), ("blocks", []), ("done", {}))},
            "prayers": {d: ticked[d] for d in keys if d in ticked},
            "settings": {k: settings[k] for k in ("lat", "lon", "pray_method", "show_prayers") if k in settings}}


def _happens(task, iso):
    day = dt.date.fromisoformat(iso)
    repeat = task.get("repeat") or []
    if not repeat:
        return task.get("date") == iso
    return iso >= task.get("date", "") and (day.weekday() + 1) % 7 in repeat and iso not in (task.get("skip") or [])


def _parts(subject):
    return ["L%d" % n for n in range(1, int(subject.get("lectures") or 0) + 1)] + ["T%s" % n for n in subject.get("tutorials") or []]


def _flip(where, key, on):
    if on:
        where[key] = True
    else:
        where.pop(key, None)


def _one(plan, c):
    """One change, on a plan that is a copy. A wrong id is a ValueError, and then nothing at all is kept."""
    if not isinstance(c, dict) or not isinstance(c.get("on"), bool):
        raise ValueError("That is not a change.")
    kind, on = c.get("kind"), c["on"]
    study = plan.get("study") or {}
    subjects = study.get("subjects") or {}
    if kind == "prayer":
        date, key = c.get("date"), c.get("id")
        if key not in PRAYERS or date not in _prayer_dates():
            raise ValueError("No such prayer.")
        _flip(plan.setdefault("prayers", {}).setdefault(date, {}), key, on)
        return "%s %s" % (key, date)
    if kind == "block":
        found = [b for b in study.get("blocks") or [] if b.get("id") == c.get("id") and not b.get("exam")]
        if len(found) != 1:
            raise ValueError("No such block.")
        b = found[0]
        keys = ["%s:L%s" % (b.get("s"), n) for n in b.get("L") or []] + ["%s:T%s" % (b.get("s"), n) for n in b.get("T") or []]
        if keys:
            for k in keys:
                _flip(study.setdefault("done", {}), k, on)
        else:
            b["done"] = on
        return b["id"]
    if kind == "lecture":
        key, part = c.get("subject"), c.get("part")
        if not isinstance(key, str) or key not in subjects or part not in _parts(subjects[key]):
            raise ValueError("No such lecture or tutorial.")
        _flip(study.setdefault("done", {}), "%s:%s" % (key, part), on)
        return "%s:%s" % (key, part)
    if kind == "task":
        date = c.get("date")
        found = [t for t in plan.get("tasks") or [] if t.get("id") == c.get("id")]
        if len(found) != 1 or not isinstance(date, str) or not _happens(found[0], date):
            raise ValueError("No such task on that day.")
        # As the page does it: "not done" is written down too, or a tick by the watch would come back.
        found[0].setdefault("done", {})[date] = on
        return "%s %s" % (found[0]["id"], date)
    raise ValueError("That is not a change.")


def _text(v, most, name, empty=False):
    if not isinstance(v, str):
        raise ValueError("The %s must be text." % name)
    v = v.strip()
    if any(unicodedata.category(ch) in ("Cc", "Cs") and not (empty and ch in "\r\n\t") for ch in v):
        raise ValueError("The %s has characters that cannot be saved." % name)
    if len(v) > most or not (v or empty):
        raise ValueError("The %s must be %d to %d characters." % (name, 0 if empty else 1, most))
    return v


def _date(v):
    if isinstance(v, str) and re.fullmatch(r"20[0-9]{2}-[0-9]{2}-[0-9]{2}", v):
        try:
            dt.date.fromisoformat(v)
            return v
        except ValueError:
            pass
    raise ValueError("A date looks like 2026-12-28.")


def _time(v, empty=False):
    if isinstance(v, str) and (re.fullmatch(r"([01][0-9]|2[0-3]):[0-5][0-9]", v) or empty and v == ""):
        return v
    raise ValueError("A time looks like 17:00%s." % (', or "" for any time' if empty else ""))


def _numbers(v, allowed, name):
    if not isinstance(v, list) or len(v) > 60 or not all(type(n) is int and n in allowed for n in v):
        raise ValueError("That subject has no such %s." % name)
    return sorted(set(v))


def _only(where, key, what):
    found = [x for x in where if x.get("id") == key] if isinstance(key, str) else []
    if len(found) != 1:
        raise ValueError("No such %s." % what)
    return found[0]


def _new_id(where):
    taken = {x.get("id") for x in where}
    while True:
        key = secrets.token_hex(4)
        if key not in taken:
            return key


def _task(plan, kind, c):
    tasks = plan.setdefault("tasks", [])
    if kind == "task_delete":
        t = _only(tasks, c["id"], "task")
        tasks.remove(t)
        return t["id"]
    if kind == "task_add":
        t = {"id": _new_id(tasks), "title": "", "date": "", "time": "", "mins": 30, "repeat": [], "done": {}}
        tasks.append(t)
    else:
        t = _only(tasks, c["id"], "task")
    if "title" in c:
        t["title"] = _text(c["title"], 200, "title")
    if "date" in c:
        t["date"] = _date(c["date"])
    if "time" in c:
        t["time"] = _time(c["time"], True)
    return t["id"]


def _block(plan, kind, c):
    study = plan.get("study") or {}
    subjects, blocks = study.get("subjects") or {}, study.get("blocks") or []
    if kind == "block_add":
        b = {"id": _new_id(blocks), "x": "", "L": [], "T": [], "exam": False, "done": False}
    else:
        b = _only(blocks, c["id"], "block")
        if b.get("exam"):
            raise ValueError("An exam cannot be changed or deleted from the bar.")
    if kind == "block_delete":
        blocks.remove(b)
        return b["id"]
    s = c.get("subject", b.get("s"))
    if not isinstance(s, str) or s not in subjects:
        raise ValueError("No such subject.")
    if s != b.get("s"):
        b["L"], b["T"] = [], []      # the numbers were the old subject's lectures, not this one's
    for name, key in FIELD.items():
        if name not in c:
            continue
        v = c[name]
        if name == "date":
            v = _date(v)
        elif name in ("start", "end"):
            v = _time(v)
        elif name == "title":
            v = _text(v, 160, "title")
        elif name == "details":
            v = _text(v, 1000, "details", True)
        elif name == "lectures":
            v = _numbers(v, range(1, int(subjects[s].get("lectures") or 0) + 1), "lecture")
        elif name == "tutorials":
            v = _numbers(v, subjects[s].get("tutorials") or [], "tutorial")
        b[key] = v
    if ("start" in c or "end" in c) and b["b"] <= b["a"]:
        raise ValueError("A block must end after it starts, on the same day.")
    if kind == "block_add":
        study.setdefault("blocks", []).append(b)
    return b["id"]


def _edit(plan, c):
    """A change to what is planned (not a tick). Strict: every key is known and every value is checked."""
    kind = c["kind"]
    must, may = EDITS[kind]
    extra = [k for k in c if k != "kind" and k not in must + may]
    if extra:
        raise ValueError("%s does not take %s." % (kind, ", ".join(map(ascii, extra[:5]))))
    missing = [k for k in must if k not in c]
    if missing:
        raise ValueError("%s needs %s." % (kind, ", ".join(missing)))
    if kind.endswith("_edit") and not any(k in c for k in may):
        raise ValueError("%s has nothing to change." % kind)
    return (_task if kind.startswith("task") else _block)(plan, kind, c)


def overlaps(plan, ids):
    """The blocks named in `ids` that share time with another block, in words."""
    blocks = (plan.get("study") or {}).get("blocks") or []
    out, seen = [], set()
    for x in (b for b in blocks if b.get("id") in ids):
        for b in blocks:
            pair = frozenset((x["id"], b.get("id")))
            if b is not x and pair not in seen and b.get("date") == x["date"] and b["a"] < x["b"] and x["a"] < b["b"]:
                seen.add(pair)
                out.append('"%s" overlaps "%s" on %s, %s to %s' % (x["h"], b["h"], b["date"], b["a"], b["b"]))
    return out


def change(plan, changes):
    """All of them, on a copy of the plan. Returns the ids. One bad change is a ValueError and nothing is kept."""
    if not isinstance(changes, list) or not 0 < len(changes) <= 10:
        raise ValueError("Nothing to change.")
    done, grows = [], False
    for c in changes:
        if isinstance(c, dict) and any(k.startswith("__") for k in c):
            raise ValueError("That is not a change.")
        kind = c.get("kind") if isinstance(c, dict) else None
        if isinstance(kind, str) and kind in EDITS:
            done.append(_edit(plan, c))
            grows = grows or not kind.endswith("_delete")
        elif kind == "undo":
            raise ValueError("Undo goes on its own, with nothing else.")
        else:
            done.append(_one(plan, c))
    if grows and len(json.dumps(plan, ensure_ascii=False)) > MAX_PLAN:
        raise ValueError("The planner is full.")
    return done


def unmerge(before, after, now, kept):
    """Takes back the step from `before` to `after`, but only where `now` still is what that step left.
    Whatever was changed elsewhere since stays, and is counted in `kept`."""
    if before == after:
        return now
    if now == after:
        return before
    if isinstance(now, dict) and isinstance(after, dict) and (before is NONE or isinstance(before, dict)):
        b, out = {} if before is NONE else before, {}
        for k in dict.fromkeys([*now, *b]):
            v = unmerge(b.get(k, NONE), after.get(k, NONE), now.get(k, NONE), kept)
            if v is not NONE:
                out[k] = v
        return out
    if _rows(now) and _rows(after):
        b, a, n = ({q["id"]: q for q in L} if _rows(L) else {} for L in (before, after, now))
        out = []
        for i in dict.fromkeys([*n, *b]):
            old, left, new = b.get(i, NONE), a.get(i, NONE), n.get(i, NONE)
            if old == left:
                v = new
            elif new == left:
                v = old
            elif old is NONE or left is NONE or new is NONE:    # added or deleted by the bar, then touched elsewhere
                kept.append(i)
                v = new
            else:
                v = unmerge(old, left, new, kept)
            if v is not NONE:
                out.append(v)
        return out
    kept.append(True)
    return now
