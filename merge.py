"""Two windows can change the plan at once: only real differences are applied, so no change is lost."""
NONE = object()     # "not there", which is different from an empty value


def _rows(x):
    return isinstance(x, list) and all(isinstance(q, dict) and isinstance(q.get("id"), str) for q in x)


def merge3(base, mine, theirs):
    """`base` is what `mine` started from. A value only one side changed wins; if both did, `mine` wins."""
    if mine == theirs or mine == base:
        return theirs
    if theirs == base:
        return mine
    if isinstance(mine, dict) and isinstance(theirs, dict):
        b, out = base if isinstance(base, dict) else {}, {}
        for k in dict.fromkeys([*theirs, *mine]):
            v = merge3(b.get(k, NONE), mine.get(k, NONE), theirs.get(k, NONE))
            if v is not NONE:
                out[k] = v
        return out
    if _rows(mine) and _rows(theirs):
        b, m, t = ({q["id"]: q for q in L} if _rows(L) else {} for L in (base, mine, theirs))
        # A thing that was there and is gone on one side was deleted: an edit on the other side must not bring it back.
        return [v for v in (merge3(b.get(i, NONE), m.get(i, NONE), t.get(i, NONE)) for i in dict.fromkeys([*t, *m])
                            if i not in b or (i in m and i in t)) if v is not NONE]
    return mine
