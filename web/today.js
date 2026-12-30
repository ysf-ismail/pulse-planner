'use strict';
// The Today page: what is on now and next, the rest of the day, the daily things (prayers, water, reading, training), then six numbers.
const median = (v) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
const mean = (v) => v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
const lastDays = (n, from = today()) => [...Array(n).keys()].map((i) => addDays(from, i - n + 1));
const inTime = (m) => m < 60 ? `in ${m} min` : `in ${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;

// When to be in bed: your real wake time from the Fitbit, or earlier when tomorrow's study starts earlier.
function bedtime(d) {
  const s = set(), own = S.plan.settings.wake_time, real = median(lastDays(21, d).map((k) => dayBody(k).sleep).filter(Boolean).map((k) => minuteOf(k.end.slice(11))));
  let wake = own ? minuteOf(own) : real ?? minuteOf(s.wake_time), why = own ? '' : real != null ? 'your usual wake time' : '';
  const first = blocksOn(addDays(d, 1))[0];
  if (first && dayOrder(first.a) - 60 < wake) { wake = dayOrder(first.a) - 60; why = `tomorrow's ${first.a} start`; }
  return { at: clock(Math.round((wake - s.sleep_goal_h * 60 - 15) / 5) * 5), why };
}

// Everything you have to do on a day, in one shape.
function agenda(d) {
  const isToday = d === today();
  const L = tasksOn(d).map((t) => { const st = doneState(t, d); return { t: t.time || '', mins: t.time ? t.mins : 0, title: t.title, sub: st.auto ? 'Ticked by your Fitbit' : t.time ? `Until ${clock(minuteOf(t.time) + t.mins)}` : 'No set time', on: st.on, flip: () => { t.done[d] = !st.on; save(); }, open: () => editTask(t, d), later: !t.time && !st.on && isToday ? () => { if (t.repeat.length) (t.skip ||= []).push(d); else t.date = addDays(d, 1); save(); toast('Moved to tomorrow'); } : null }; });
  for (const b of blocksOn(d)) L.push({ t: b.a, mins: minuteOf(b.b) - minuteOf(b.a), c: subColour(b.s), subject: subName(b.s), title: b.h, sub: `${subName(b.s)}, until ${b.b}`, more: b.x, on: blockOn(b), exam: b.exam, block: true, flip: () => flipBlock(b), open: () => editBlock(b) });
  for (const x of S.plan.supplements) { const on = !!x.days[d]; if (on || suppDue(x, d)) L.push({ t: x.time, mins: 0, title: x.name, sub: x.dose ? `Supplement, ${x.dose}` : 'Supplement', on, flip: () => { x.days[d] = !on; save(); }, open: () => editSupp(x) }); }
  if (isToday) for (const x of L) x.isToday = x.due = true;
  return L.sort((a, b) => dayOrder(a.t) - dayOrder(b.t));
}

// ---- the top of the page ----
// Look at, and fill in, any earlier day.
function goDay(d) { viewDay = logDay = d && d < today() ? d : null; prayBack = 0; render(); }
// A square button with the calendar inside it.
function dayField(d, now) {
  const go = (e) => { const v = e.target.value; if (v && v >= '2020' && v !== d) { e.target.blur(); goDay(v); } };
  return h('span', { class: 'round pick' }, line('week'), h('input', { type: 'date', value: d, max: now, title: 'Pick a day', 'aria-label': 'Day shown', onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.target.showPicker(); } }, onchange: go }));
}
function dayBar(d) {
  const now = today(), past = d < now;
  return h('div', { class: 'daybar' }, dayField(d, now), round(line('left'), 'Day before', () => goDay(addDays(d, -1))),
    past ? pill('Back to today', () => goDay(null)) : pill('Yesterday', () => goDay(addDays(now, -1))),
    h('button', { type: 'button', class: 'round', 'aria-label': 'Day after', disabled: !past, onclick: () => goDay(addDays(d, 1)) }, line('right')));
}
function hero(d) {
  const past = d < today(), long = niceDate(d, { weekday: 'long', day: 'numeric', month: 'long' }), name = set().name, n = new Date().getHours();
  return h('header', { class: 'hero' }, h('div', {}, h('h1', {}, past && d === addDays(today(), -1) ? `Yesterday, ${long}` : long), past ? h('p', {}, 'Tick and add what you did. It saves to this day.') : name && h('p', {}, `Good ${n < DAY_STARTS ? 'night' : n < 12 ? 'morning' : n < 18 ? 'afternoon' : 'evening'}, ${name}`)), dayBar(d));
}

// ---- now and next ----
const endOf = (x) => dayOrder(x.t) + x.mins;
const isLive = (x, n) => !!x.isToday && !x.on && !!x.t && dayOrder(x.t) <= n && n < endOf(x);
// What is on now (or else comes first), and the one after it. Both leave the list below: they are up here.
function upNow(L) {
  const n = dayMin(nowMin()), open = L.filter((x) => x.t && !x.on), live = open.find((x) => isLive(x, n)), coming = open.filter((x) => dayOrder(x.t) > n);
  return { n, live, first: live || coming[0], next: live ? coming[0] : coming[1] };
}
const howLong = (x) => !x.mins ? '' : x.mins % 60 ? hm(x.mins) : `${x.mins / 60} ${x.mins === 60 ? 'hour' : 'hours'}`;
function nowCard(L, { n, live, first, next }) {
  const dot = (x) => h('i', { class: 'dot', style: x.c && `--c:${x.c}` });
  if (!first) {
    const left = L.filter((x) => !x.on).length;
    return h('section', { class: 'card nowbox quietday', 'aria-label': 'Now' }, h('div', { class: 'what' }, h('h2', {}, left ? 'Nothing else at a set time' : L.length ? 'All done' : 'A clear day'), h('p', { class: 'soft' }, left ? `${left} still open below.` : L.length ? 'Everything on the list is done.' : 'Nothing planned. Add something below.')));
  }
  const gap = live ? endOf(first) - n : dayOrder(first.t) - n, done = live ? Math.round((n - dayOrder(first.t)) / first.mins * 100) : 0;
  const num = gap < 100 ? String(gap) : hm(gap), unit = `${gap < 100 ? (gap === 1 ? 'minute ' : 'minutes ') : ''}${live ? 'left' : 'to go'}`;
  return h('section', { class: `card nowbox ${next ? '' : 'alone'}`, 'aria-label': 'Now and next' },
    h('div', { class: 'what', style: first.c && `--c:${first.c}` },
      h('p', { class: 'kicker' }, dot(first), [live ? 'Now' : 'Next', first.subject].filter(Boolean).join(' · ')),
      h('h2', {}, first.title),
      h('p', { class: 'soft' }, `${first.mins ? `${first.t} to ${clock(minuteOf(first.t) + first.mins)}. ` : `At ${first.t}. `}${first.block ? first.more || '' : first.sub.startsWith('Until') ? '' : first.sub}`),
      h('div', { class: 'acts' }, !first.exam && h('button', { type: 'button', class: 'btn done', 'aria-label': `${first.title}: done`, onclick: first.flip }, 'Done'), h('button', { type: 'button', class: 'btn soft', 'aria-label': `Open ${first.title}`, onclick: first.open }, first.block ? 'Open block' : 'Open'))),
    h('div', { class: 'left' }, h('p', {}, h('strong', { class: gap < 100 ? '' : 'long' }, num), h('span', { class: 'soft' }, unit)),
      live && h('div', { class: 'bar', role: 'img', 'aria-label': `${done} percent of this is over` }, h('i', { style: `width:${done}%` }))),
    next && h('div', { class: 'next', style: next.c && `--c:${next.c}` },
      h('button', { type: 'button', class: 'open', onclick: next.open }, h('span', { class: 'soft in' }, `${live ? 'Next' : 'Then'}, ${inTime(dayOrder(next.t) - n)}`), h('time', {}, next.t), h('strong', {}, next.title), h('span', { class: 'soft of' }, dot(next), [next.subject || next.sub, next.subject ? howLong(next) : ''].filter(Boolean).join(', ')))));
}

// ---- the list ----
let showDone = null;     // null: what is done stays in view while the list is short
function row(x) {
  const n = dayMin(nowMin()), live = isLive(x, n), late = x.due && !x.on && !x.exam && !live && x.t && dayOrder(x.t) <= n;
  const about = late ? x.subject || (x.sub.startsWith('Until ') ? '' : x.sub) : x.sub;
  const sub = [live ? 'Now' : '', about, late ? `Late, was due ${x.t}` : ''].filter(Boolean).join(' · ');
  return h('li', { class: `${x.on ? 'is-done' : ''} ${live ? 'is-now' : ''} ${late ? 'is-late' : ''}`, style: x.c && `--c:${x.c}` }, x.exam ? h('span', { class: 'tick', 'aria-hidden': 'true' }, h('b', { class: 'dot' })) : tick(x.on, `${x.title}: done`, x.flip),
    h('button', { class: 'open', onclick: x.open }, h('strong', {}, x.title), sub && h('span', { class: 'quiet sub' }, x.c && h('i', { class: 'dot' }), sub), x.more && !x.on && h('span', { class: 'quiet more' }, x.more)), x.later && h('button', { class: 'move', 'aria-label': `Move ${x.title} to tomorrow`, onclick: x.later }, 'To tomorrow'), h('span', { class: 'when' }, late ? '' : x.t || ''));
}
function dayScore(d) {
  const L = agenda(d).filter((x) => !x.exam), s = set(), rows = [[prayedOn(d), shows('prayers') && 5], [L.filter((x) => x.on).length, L.length], [S.plan.water[d] || 0, s.water_goal], [stepsOf(d) || 0, healthOn() && s.steps_goal]].filter((r) => r[1]);
  return Math.round(rows.reduce((a, r) => a + pct(r[0], r[1]), 0) / rows.length);
}
function todo(d, L, up) {
  const past = d < today(), rest = L.filter((x) => x !== up.first && x !== up.next), left = rest.filter((x) => !x.on), done = rest.filter((x) => x.on), open = showDone ?? L.length <= 6, still = L.filter((x) => !x.on).length, parts = `${shows('prayers') ? 'prayers, ' : ''}list${healthOn() ? ', water and steps' : ' and water'}`;
  return h('section', { class: 'card todo', 'aria-label': past ? 'To do that day' : 'To do today' },
    h('div', { class: 'head' }, h('h2', {}, past ? 'To do that day' : 'Later today'), h('p', { class: 'quiet', title: `Together: ${parts}` }, `${still ? `${still} left · ` : ''}${dayScore(d)}% of ${past ? 'that' : 'your'} day done`)),
    past ? adder('Something else you did that day', 'Add to this day', (v) => { const n = S.plan.tasks.length; addTask(v, d); const t = S.plan.tasks[n]; if (t) { t.date = d; t.repeat = []; t.done[d] = true; save(); } })
      : adder('Add anything, like “dentist tue 4pm”', 'Add to your day', (v) => addTask(v)),
    left.length + (open ? done.length : 0) > 0 ? h('ul', { class: 'list agenda' }, left.map(row), open && done.map(row))
      : !done.length && h('p', { class: 'empty' }, past ? 'Nothing was planned. Add what you did above.' : L.length ? 'Nothing else after this.' : 'Nothing planned. Add something above.'),
    done.length > 0 && h('button', { class: 'link fold', 'aria-expanded': String(open), onclick: () => { showDone = !open; render(); } }, open ? 'Hide what is done' : `${done.length} done ${past ? 'that day' : 'today'}, show`, line(open ? 'up' : 'down')));
}
// A number you can press to change its goal.
const goalLink = (text, title, label, value, bad, ok, fn, more) => h('button', { type: 'button', class: 'goal', 'aria-label': `${text}. Press to change`, onclick: () => askText(title, label, value, 'Save', (v) => { if (ok(+v)) { fn(+v); save(); } else toast(bad); }, more) }, text);

// ---- sleep ----
// The Fitbit measures it. On a night it has nothing for, you set it or type it here.
function sleepRow(d) {
  const s = set(), goal = s.sleep_goal_h * 60, max = Math.max(600, goal + 120), m = sleepOf(d);
  const keep = (v) => { if (v) S.plan.sleep_log[d] = v; else delete S.plan.sleep_log[d]; save(); }, step = (k) => keep(Math.max(15, Math.min(max, m + k)));
  const said = !m ? (d === today() ? 'Last night is not in yet.' : 'Nothing saved for this night.') : m >= goal ? `You reached your ${s.sleep_goal_h} hours` : `${hm(goal - m)} short`;
  return h('section', { class: 'sleeprow' }, h('div', { class: 'line2' }, h('div', {}, h('h2', {}, d === today() ? 'Last night' : 'That night'), h('p', { class: 'n' }, m ? hm(m) : '–', h('small', {}, said))),
    h('div', { class: 'acts' }, m ? [pill('−15 min', () => step(-15), { 'aria-label': '15 minutes less sleep' }), pill('+15 min', () => step(15), { 'aria-label': '15 minutes more sleep' })] : null,
      pill('Type the hours', () => askText(d === today() ? 'Last night' : 'That night', m ? 'Hours slept, like 7.5. Write 0 to clear it' : 'Hours slept, like 7.5', m ? Math.round(m / 6) / 10 : '', 'Save', (v) => { if (+v >= 0 && +v <= 16) keep(Math.round(+v * 60)); else toast('Write hours as a number, like 7.5'); }), { class: 'pill in' }))));
}

// ---- water ----
function water(d) {
  const n = S.plan.water[d] || 0, goal = set().water_goal, add = (k) => { S.plan.water[d] = Math.max(0, n + k); save(); if (n < goal && n + k >= goal) { party(); toast('Water goal reached'); } };
  return h('section', { class: 'water' }, h('div', { class: 'line2' }, h('div', {}, h('h2', {}, 'Water'),
    h('p', { class: 'n' }, String(n), goalLink(`of ${goal} glasses`, 'Water goal', 'Glasses a day, 0.25 L each', goal, 'Write a number from 1 to 20', (v) => v >= 1 && v <= 20, (v) => { S.plan.settings.water_goal = Math.round(v); }), h('small', {}, `${n * .25} of ${goal * .25} L`)),
    h('div', { class: 'segs', 'aria-hidden': 'true' }, [...Array(goal).keys()].map((i) => h('i', { class: i < n ? 'on' : '' })))),
    h('div', { class: 'acts' }, pill('Undo', () => add(-1), { 'aria-label': 'Undo one glass', disabled: !n }), pill('+ glass', () => add(1), { class: 'pill in' }), pill('+ bottle', () => add(2), { class: 'pill in', 'aria-label': '+ bottle, half a litre' }))));
}

// ---- workouts ----
// Runs, football and strength count. Your Fitbit and your own taps are merged, never counted twice.
const KINDS = [['run', 'Run', 'bolt', /\brun|jog|treadmill/i], ['football', 'Football', 'ball', /football|soccer/i], ['strength', 'Gym', 'dumb', /strength|weight|lift|gym|crossfit|functional|bodybuild/i]];
const kindOf = (w) => KINDS.find((k) => k[3].test(`${w.name} ${w.type || ''}`));
const fitKinds = (d) => [...new Set((dayBody(d).workouts || []).map((w) => kindOf(w)?.[0]).filter(Boolean))];
const trained = (d) => [...new Set([...fitKinds(d), ...(S.plan.workouts[d] || [])])];
const trainedIn = (w) => w.flatMap(trained);
let logDay = null;      // the day being looked at; null means today
let trainOpen = false;  // "Another day" shows the week and the date box
function training() {
  const p = S.plan, d = today(), at = logDay && logDay < d ? logDay : d, w = weekOf(at), n = trainedIn(w).length, goal = p.settings.workouts_week || 3, own = p.workouts[at] || [], fit = fitKinds(at), dayName = at === d ? 'today' : at === addDays(d, -1) ? 'yesterday' : `on ${niceDate(at)}`, icon = (k) => h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('path', { d: FILL[KINDS.find((x) => x[0] === k)[2]], fill: 'currentColor', 'fill-rule': 'evenodd' }));
  const names = (k) => trained(k).map((x) => KINDS.find((q) => q[0] === x)[1]).join(' and '), real = (dayBody(at).workouts || []).map((k) => `${kindOf(k)?.[1] || k.name} ${k.start}, ${k.minutes} min${k.avg_hr ? `, average ${k.avg_hr} bpm` : ''}`), typed = own.filter((k) => !fit.includes(k)).map((k) => `${KINDS.find((q) => q[0] === k)[1]} added by you`);
  const more = trainOpen && h('div', { class: 'earlier' },
    h('div', { class: 'wk' }, w.map((k) => h('button', { type: 'button', class: trained(k).length ? 'on' : '', 'aria-pressed': String(k === at), 'aria-label': `${niceDate(k)}: ${names(k) || 'no workout'}`, disabled: k > d, onclick: () => { logDay = k; render(); } }, niceDate(k, { weekday: 'short' }), trained(k).map(icon)))),
    h('label', { class: 'past' }, 'Any other day', h('input', { type: 'date', value: at, max: d, onchange: (e) => { if (e.target.value && e.target.value <= d) { logDay = e.target.value; e.target.blur(); render(); } } })));
  const box = h('section', { class: 'train' },
    h('div', { class: 'head' }, h('h2', {}, 'Training', goalLink(`${n} of ${goal} ${w.includes(d) ? 'this week' : `in the week of ${niceDate(w[0], { day: 'numeric', month: 'short' })}`}`, 'Workout goal', 'Times a week', goal, 'Write a number from 1 to 14', (v) => v >= 1 && v <= 14, (v) => { p.settings.workouts_week = Math.round(v); })),
      h('button', { type: 'button', class: 'move', 'aria-expanded': String(trainOpen), 'aria-label': 'Another day', onclick: () => { trainOpen = !trainOpen; if (!trainOpen) logDay = viewDay; render(); } }, trainOpen ? 'Close' : 'Another day')),
    more,
    (trainOpen || at !== d) && h('p', { class: 'quiet' }, `What did you do ${dayName}? Pick more than one if you did.`),
    h('div', { class: 'kinds' }, KINDS.map(([k, name]) => { const auto = fit.includes(k), on = auto || own.includes(k); return h('button', { type: 'button', class: 'log', 'aria-pressed': String(on), 'aria-label': `${name} ${dayName}`, disabled: auto, onclick: () => { p.workouts[at] = on ? own.filter((x) => x !== k) : [...own, k]; save(); if (!on && n + 1 === goal) { toast('Workout goal reached'); party(); } } }, on && line('tick'), name); })),
    healthOn() && real.length + typed.length > 0 && h('p', { class: 'quiet did' }, [...real, ...typed].join(' · ')));
  box.id = 'workouts'; return box;
}

// ---- body ----
const recWord = (r) => r == null ? 'No reading yet' : r < 40 ? 'Below your usual' : r >= 65 ? 'Above your usual' : 'About your usual';
const strainWord = (v) => v == null ? (set().max_hr ? 'No heart rate yet' : 'Add your maximum heart rate') : v < 25 ? 'A light day so far' : v < 50 ? 'A moderate day' : v < 75 ? 'A hard day' : 'A very hard day';
// ---- six numbers. Each one opens where it comes from ----
function stats(d) {
  const b = dayBody(d), s = set(), n = (v) => Math.round(v).toLocaleString('en'), steps = stepsOf(d), isToday = d === today(), m = sleepOf(d), goal = s.sleep_goal_h * 60;
  const rh = median(lastDays(30, addDays(d, -1)).map((k) => dayBody(k).rhr).filter((x) => x != null)), gap = b.rhr != null && rh != null ? Math.round(b.rhr - rh) : null;
  const inside = (a, v, ...t) => [a && h('span', {}, a), h('b', {}, v), t.filter(Boolean).map((x) => h('em', {}, x))];
  const link = (href, a, v, ...t) => h('a', { href }, inside(a, v, ...t));
  const askSteps = () => askText('Steps', 'Steps', steps ?? '', 'Save', (v) => { if (v !== '' && +v >= 0 && +v < 200000) { S.plan.step_log[d] = Math.round(+v); save(); } else toast('Write a number'); });
  const short = !m ? 'No reading yet' : m >= goal ? `You reached your ${s.sleep_goal_h} hours` : `${hm(goal - m)} under your goal`, bed = isToday ? bedtime(d) : null;
  const about = h('p', { class: 'quiet' }, [short, bed && `In bed by ${bed.at} tonight${bed.why ? `, from ${bed.why}` : ''}`].filter(Boolean).join('. '));
  const on = healthOn(), money = shows('money');      // Fitbit off leaves only the money, both off leaves no card
  if (!on && !money) return null;
  return h('section', { class: `card stats ${!on ? 'n1' : money ? '' : 'n5'}`, 'aria-label': 'Numbers' }, on && [
    h('div', {}, goalLink(`Sleep, goal ${s.sleep_goal_h} h`, 'Sleep goal', 'Hours a night', s.sleep_goal_h, 'Write a number from 4 to 12', (v) => v >= 4 && v <= 12, (v) => { S.plan.settings.sleep_goal_h = Math.round(v * 4) / 4; }, about),
      link('#body', null, m ? hm(m) : '–', short, ...(bed ? [`In bed by ${bed.at}`, bed.why && `from ${bed.why.replace('your ', '')}`] : [b.sleep && `Asleep ${b.sleep.start.slice(11)} to ${b.sleep.end.slice(11)}`]))),
    link('#body', 'Recovery', b.recovery ?? '–', b.recovery != null && b.recovery < 40 ? 'Below your usual, so go easy' : recWord(b.recovery)),
    b.steps != null ? link('#body', 'Steps', n(steps), `of ${n(s.steps_goal)}`) : h('button', { type: 'button', onclick: askSteps }, inside('Steps', steps == null ? '–' : n(steps), steps == null ? 'Press to add them' : `of ${n(s.steps_goal)}, added by you`)),
    link('#body', 'Strain', b.strain ?? '–', strainWord(b.strain)),
    link('#body', 'Resting heart rate', b.rhr != null ? Math.round(b.rhr) : '–', gap == null ? 'No reading yet' : gap === 0 ? 'bpm, same as usual' : `bpm, ${Math.abs(gap)} ${gap > 0 ? 'above' : 'below'} usual`),
    ], money && link('#money', isToday ? 'Spent today' : 'Spent that day', spent ? `${n(spent.on(d))} ${spent.cur}` : '–', spent ? `${n(spent.in(d.slice(0, 7)))}${spent.budget ? ` of ${n(spent.budget)}` : ''} ${d.slice(0, 7) === today().slice(0, 7) ? 'this month' : 'that month'}` : 'Open Money'));
}

function Today() {
  const d = shownDay(), past = d < today(), L = agenda(d), up = past ? {} : upNow(L);
  const note = () => { const c = card('book', 'Note for this day', null, h('textarea', { 'aria-label': 'Note for this day', placeholder: 'Write anything', value: S.plan.notes[d] || '', onchange: (e) => { S.plan.notes[d] = e.target.value; save(); } })); c.classList.add('notecard'); return c; };
  const pray = shows('prayers') && prayers(), read = shows('reading') && reading(d);      // off only hides; the card closes up
  return [hero(d), !past && nowCard(L, up), h('div', { class: 'cols today' }, todo(d, L, up),
    h('div', { class: 'side' }, h('div', { class: 'card daily' }, pray, water(d), read, training(), healthOn() && !dayBody(d).sleep && sleepRow(d)), stats(d))),
    past && h('div', { class: 'extra' }, habits(d), note())].filter(Boolean);
}
