'use strict';
// Prayers, supplements, weekly reading, reminders.
const PRAY = [['fajr', 'Fajr'], ['dhuhr', 'Dhuhr'], ['asr', 'Asr'], ['maghrib', 'Maghrib'], ['isha', 'Isha']];
const prayedOn = (d) => PRAY.filter(([k]) => S.plan.prayers[d]?.[k]).length;
const nowMin = () => new Date().getHours() * 60 + new Date().getMinutes();
let prayBack = 0;                    // 1 = looking at yesterday (for Isha after midnight)
// The card turns to the new date as soon as its Fajr comes in, even before 6 am: that Fajr belongs to the new date.
function prayerDay() { const d = iso(new Date()), t = S.prayers[d]; return t && nowMin() >= minuteOf(t.fajr) ? d : today(); }
// Minutes from that day's own midnight. Far north in summer, Maghrib or Isha only comes after the next midnight.
const inDay = (t, k) => minuteOf(t[k]) + ((k === 'maghrib' || k === 'isha') && minuteOf(t[k]) < minuteOf(t.dhuhr) ? 1440 : 0);
function nextPrayer() {
  const n = nowMin(), date = iso(new Date()), t = S.prayers[date], y = S.prayers[addDays(date, -1)];
  if (!t) return '';                          // no city chosen yet
  const late = y && PRAY.find(([p]) => inDay(y, p) - 1440 > n);      // yesterday evening's, still to come
  const k = late || PRAY.find(([p]) => inDay(t, p) > n);
  const left = late ? inDay(y, k[0]) - 1440 - n : k ? inDay(t, k[0]) - n : 1440 - n + minuteOf(S.prayers[addDays(date, 1)].fajr);
  return `${k ? k[1] : 'Fajr'} in ${left >= 60 ? `${Math.floor(left / 60)}h ` : ''}${left % 60}m`;
}
function prayers() {
  const now = prayerDay(), ahead = now !== today(), weekday = (x) => niceDate(x, { weekday: 'long' });
  const d = viewDay ? shownDay() : addDays(now, -prayBack), t = S.prayers[d] || {}, past = d < now, P = S.plan.prayers, n = prayedOn(d), week = [6, 5, 4, 3, 2, 1, 0].map((i) => addDays(now, -i)), go = (v) => { prayBack = v; render(); };
  const run = streak((k) => prayedOn(k) === 5);
  const date = iso(new Date());      // after midnight, the minutes of yesterday evening go on counting past 1440
  const came = (k) => !t[k] || d < addDays(date, -1) || inDay(t, k) <= nowMin() + (d < date ? 1440 : 0);
  const open = !past && t.fajr && PRAY.filter(([k]) => came(k) && !P[d]?.[k]).at(-1);
  const status = viewDay ? niceDate(d) : prayBack ? (ahead ? weekday(d) : 'Yesterday') : `${ahead ? `${weekday(d)}: ` : ''}${open ? `${open[1]} is open` : nextPrayer()}`;
  return h('section', { class: 'pray' },
    h('div', { class: 'head' }, h('h2', {}, 'Prayers', h('span', { class: 'quiet' }, [status, run > 0 ? `${run} full ${run === 1 ? 'day' : 'days'} in a row` : `${n} of 5`].filter(Boolean).join(' · '))),
      h('span', { class: 'weekp', role: 'img', 'aria-label': `Last 7 days: ${week.reduce((a, k) => a + prayedOn(k), 0)} of 35` }, week.map((k) => h('i', { style: `--p:${prayedOn(k) * 20}%`, title: `${niceDate(k)}: ${prayedOn(k)} of 5` }))),
      !viewDay && h('button', { type: 'button', class: 'move', onclick: () => go(prayBack ? 0 : 1) }, prayBack ? (ahead ? `Back to ${weekday(now)}` : 'Back to today') : ahead ? weekday(addDays(now, -1)) : 'Yesterday')),
    h('div', { class: 'five' }, PRAY.map(([k, name]) => {
      const on = !!P[d]?.[k], early = !past && !came(k), label = k === 'dhuhr' && dow(d) === 5 ? "Jumu'ah" : name;
      return h('button', { type: 'button', class: `pr ${open && open[0] === k ? 'open' : ''}`, 'aria-pressed': String(on), 'aria-label': `${label}${t[k] ? ` at ${t[k]}` : ''}: ${on ? 'prayed' : early ? 'not yet' : 'not ticked'}`, disabled: early && !on, onclick: () => { (P[d] ||= {})[k] = !on; save(); if (!on && prayedOn(d) === 5) { toast('All five prayers'); party(); } } }, h('b', {}, on && line('tick'), label), h('span', {}, t[k] || ''));
    })),
    !t.fajr && h('a', { class: 'link', href: '#setup' }, 'Add your city for times'));
}

// Every n days, counted from the last day it was really taken.
function suppDue(x, d) { for (let i = 1; i < (x.every || 1); i++) if (x.days[addDays(d, -i)]) return false; return true; }
function suppNext(x, d) { let i = 1; while (!suppDue(x, addDays(d, i)) && i < 60) i++; return i === 1 ? 'Next: tomorrow' : `Next: ${niceDate(addDays(d, i), { weekday: 'long' })}`; }
function editSupp(x) {
    const L = S.plan.supplements;
    const time = h('input', { type: 'time', value: x?.time || '' }), dose = h('input', { value: x?.dose || '', maxlength: 40, placeholder: 'Like 5 g' }), every = h('input', { type: 'number', min: 1, max: 60, value: x?.every || 1, required: true });
    askText(x ? 'Change this' : 'Add a supplement', 'Name', x?.name || '', 'Save', (v) => { const q = { name: v, time: time.value, dose: dose.value.trim(), every: Math.max(1, +every.value || 1) }; if (x) Object.assign(x, q); else L.push({ id: uid(), days: {}, ...q }); save(); },
      [h('label', {}, 'How much', dose), h('div', { class: 'form', style: 'margin:0' }, h('label', {}, 'Every how many days', every), h('label', {}, 'Time (empty: any time)', time)), x && h('button', { type: 'button', class: 'btn bad', style: 'justify-self:start', onclick: () => { dialog.close(); S.plan.supplements = L.filter((q) => q !== x); save(); } }, 'Delete')]);
}
function supplements(d) {
  const L = S.plan.supplements, edit = editSupp;
  const left = L.filter((x) => suppDue(x, d) && !x.days[d]).length;
  return card('pill', 'Supplements', [L.length > 0 && h('span', { class: 'tag' }, left ? `${left} to take` : 'Done today'), h('button', { class: 'link go', onclick: () => edit() }, 'Add')], L.length ? h('ul', { class: 'list supps' }, L.map((x) => {
    const on = !!x.days[d], due = suppDue(x, d), run = [...Array(7).keys()].filter((k) => x.days[addDays(d, -k)]).length;
    return h('li', { class: on ? 'is-done' : '' }, h('button', { class: 'open', 'aria-label': `Change ${x.name}`, onclick: () => edit(x) }, h('strong', {}, x.name), h('span', { class: 'quiet' }, on || due ? [x.dose, (x.every || 1) > 1 ? `every ${x.every} days` : 'daily', x.time || 'any time'].filter(Boolean).join(', ') : `Not today. ${suppNext(x, d)}`), h('span', { class: 'quiet', style: 'display:block' }, `${run} ${run === 1 ? 'time' : 'times'} in the last 7 days`)),
      tick(on, `${x.name}: ${on ? 'taken' : 'not taken'}`, () => { x.days[d] = !on; save(); }, !due && !on));
  })) : h('p', { class: 'empty' }, 'Nothing here yet. Add what you already take, with its time.'));
}

const pagesIn = (w) => w.reduce((a, k) => a + (S.plan.reading[k] || 0), 0);
function reading(d) {
  const p = S.plan, goal = p.settings.pages_week || 10, wk = weekOf(d), n = pagesIn(wk), book = p.books.find((b) => !b.done), put = (k) => {
    const was = p.reading[d] || 0, now = Math.max(0, was + k); p.reading[d] = now;
    if (book) book.read = Math.max(0, Math.min(book.pages, book.read + now - was));
    if (book && book.read >= book.pages) { book.done = d; toast(`Finished “${book.title}”`); party(); } else if (n < goal && n + now - was >= goal) toast('Reading goal reached this week');
    save();
  };
  const addBook = () => { const pg = h('input', { type: 'number', min: 1, max: 5000, required: true, value: '' }); askText('New book', 'Title', '', 'Start reading', (v) => { p.books.push({ id: uid(), title: v, pages: Math.max(1, +pg.value || 1), read: 0, done: '' }); save(); }, h('label', {}, 'How many pages', pg)); };
  const weeks = [7, 6, 5, 4, 3, 2, 1, 0].map((i) => weekOf(addDays(d, -7 * i))), fin = p.books.filter((b) => b.done).length, left = book && book.pages - book.read;
  const more = left && Math.ceil(left / goal), met = weeks.filter((w) => pagesIn(w) >= goal).length;
  return h('section', { class: 'read' }, h('div', { class: 'line2' }, h('div', {}, h('h2', {}, 'Reading'),
    h('p', { class: 'n' }, String(n), goalLink(`of ${goal} pages ${wk.includes(today()) ? 'this' : 'that'} week${n >= goal ? ', goal reached' : ''}`, 'Reading goal', 'Pages a week', goal, 'Write a number of pages', (v) => v > 0 && v < 5000, (v) => { p.settings.pages_week = Math.max(1, Math.round(v)); }))),
    h('div', { class: 'acts' }, pill('−1', () => put(-1), { 'aria-label': 'One page less', disabled: !p.reading[d] }), pill('+1', () => put(1), { class: 'pill in', 'aria-label': 'One page more' }), pill('+5', () => put(5), { class: 'pill in', 'aria-label': '+5 pages' }), pill('+10', () => put(10), { class: 'pill in', 'aria-label': '+10 pages' }))),
    !book && h('button', { type: 'button', class: 'link', onclick: addBook }, 'Add the book I am reading'),
    h('p', { class: 'quiet' }, [book && `${book.title}, page ${book.read} of ${book.pages}, ${more} ${more === 1 ? 'week' : 'weeks'} left`, `goal met ${met} of the last 8 weeks`, fin && `${fin} ${fin === 1 ? 'book' : 'books'} finished`].filter(Boolean).join(' · ')));
}

function reminderBox() {
  const s = S.plan.settings, sw = (k, t) => h('li', {}, tick(s[k] !== false, t, () => { s[k] = s[k] === false; save(); }), h('span', { style: 'flex:1' }, t));
  return h('section', {}, h('h2', {}, 'Reminders'), h('p', { class: 'quiet' }, 'Pop-ups on this laptop, only while Pulse is running. Supplement pop-ups never show names.'), h('ul', { class: 'list' }, shows('prayers') && sw('remind_prayers', 'Prayers: on time, and again 30 minutes before the time ends'), sw('remind_supplements', 'Supplements with a time: on time, and again after 2 hours')),
    h('button', { class: 'btn soft', disabled: S.demo, style: 'margin-top:10px', onclick: async () => { try { const r = await api('/api/remind/test', {}); toast(r.problem || 'Sent. Look at the corner of your screen.'); } catch (e) { toast(e.message); } } }, 'Send a test'));
}
