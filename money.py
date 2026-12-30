"""Your expenses, in one small file on this laptop: data/money.json.

The Money page sends a list of changes; each one is checked here before it is kept.
"""
import datetime as dt
import json
import math
import os
import re
import shutil
import threading
from pathlib import Path

CATS = ("groceries", "eating", "transport", "bills", "shopping", "health", "fun", "other")
KINDS = {"income": ("work", "gift", "other"), "saving": ("other",)}      # a row without a kind is an expense
METHODS = ("cash", "card", "transfer", "wallet")
ID = re.compile(r"[A-Za-z0-9_\-:.]{1,80}")
DAY = re.compile(r"\d{4}-\d{2}-\d{2}")
MONTH = re.compile(r"\d{4}-(0[1-9]|1[0-2])")


def _amount(v):
    try:
        n = float(v)
    except (TypeError, ValueError, OverflowError):
        return 0
    if not math.isfinite(n) or not 0 < n <= 1e9:
        return 0
    n = round(n, 2)
    return int(n) if n == int(n) else n


def _text(v, n):
    return v.strip()[:n] if isinstance(v, str) else ""


def _match(rule, v):
    return isinstance(v, str) and rule.fullmatch(v) is not None


def _one_of(v, allowed, otherwise):
    return v if isinstance(v, str) and v in allowed else otherwise


def clean_row(d):
    """One row, or None when something in it is not usable."""
    if not isinstance(d, dict) or not _match(ID, d.get("id")) or not _match(DAY, d.get("date")):
        return None
    amount = _amount(d.get("amount"))
    if not amount:
        return None
    kind = _one_of(d.get("kind"), KINDS, "")
    row = {"id": d["id"], "date": d["date"], "amount": amount, "category": _one_of(d.get("category"), KINDS.get(kind, CATS), "other"),
            "method": _one_of(d.get("method"), METHODS, "cash"), "note": _text(d.get("note"), 140),
            "example": d.get("example") is True, "createdAt": _text(d.get("createdAt"), 40)}
    return dict(row, kind=kind) if kind else row


def _list(rows, fn):
    out = {}
    for x in rows if isinstance(rows, list) else []:
        if isinstance(x, dict) and _match(ID, x.get("id")) and x["id"] not in out and len(out) < 50:
            v = fn(x)
            if v:
                out[x["id"]] = v
    return list(out.values())


def _favourite(f):
    a, n = _amount(f.get("amount")), _text(f.get("note"), 60)
    return a and n and {"id": f["id"], "note": n, "amount": a, "category": _one_of(f.get("category"), CATS, "other"), "method": _one_of(f.get("method"), METHODS, "cash")}


def _bill(r):
    a, day = _amount(r.get("amount")), int(_amount(r.get("day")))
    if not a or not 1 <= day <= 31:
        return None
    out = {"id": r["id"], "name": _text(r.get("name"), 60) or "Bill", "amount": a, "category": _one_of(r.get("category"), CATS, "other"), "method": _one_of(r.get("method"), METHODS, "cash"), "day": day}
    return dict(out, last=r["last"]) if _match(MONTH, r.get("last")) else out


def clean_settings(d):
    d = d if isinstance(d, dict) else {}
    limits = d.get("limits") if isinstance(d.get("limits"), dict) else {}
    cur = d.get("currency")
    return {"budget": _amount(d.get("budget")), "currency": cur if isinstance(cur, str) and re.fullmatch("[A-Z]{3}", cur) else "USD",
            "favourites": _list(d.get("favourites"), _favourite), "recurring": _list(d.get("recurring"), _bill),
            "limits": {c: _amount(limits.get(c)) for c in CATS if _amount(limits.get(c))}}


class Money:
    def __init__(self, folder, demo=False):
        self.file, self.demo, self.lock = Path(folder) / "money.json", demo, threading.Lock()
        saved = json.loads(self.file.read_text(encoding="utf-8")) if not demo and self.file.exists() else {}
        self.rows = {r["id"]: r for r in map(clean_row, saved.get("expenses", [])) if r}
        self.settings = clean_settings(saved.get("settings"))

    def all(self):
        with self.lock:
            return {"expenses": list(self.rows.values()), "settings": self.settings}

    def apply(self, ops):
        """The page's changes, in order. All of them are saved together, or none."""
        if not isinstance(ops, list) or len(ops) > 500:
            raise ValueError("Bad list of changes")
        with self.lock:
            rows, settings, n = dict(self.rows), self.settings, 0
            for op in ops:
                kind = op.get("op") if isinstance(op, dict) else None
                if kind == "put":
                    row = clean_row(op.get("row"))
                    if row:
                        rows[row["id"]] = row
                        n += 1
                elif kind == "del" and _match(ID, op.get("id")):
                    rows.pop(op["id"], None)
                    n += 1
                elif kind == "settings" and isinstance(op.get("settings"), dict):
                    settings = clean_settings(dict(settings, **op["settings"]))
                    n += 1
            self._write({"expenses": list(rows.values()), "settings": settings})
            self.rows, self.settings = rows, settings
        return n

    def _write(self, value):
        if self.demo:
            return
        self.file.parent.mkdir(exist_ok=True)
        if self.file.exists():
            b = self.file.parent / "backups"
            b.mkdir(exist_ok=True)
            copy = b / ("money-%s.json" % dt.date.today().isoformat())
            if not copy.exists():
                shutil.copy2(self.file, copy)
        tmp = self.file.with_suffix(".tmp")
        tmp.write_text(json.dumps(value, ensure_ascii=False), encoding="utf-8")
        os.replace(tmp, self.file)
