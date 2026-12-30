'use strict';
// ---- drawings ----
const LINE = {
  today: 'M4 17h16M7 13a5 5 0 0 1 10 0M12 4v2M4.5 8 6 9.2M19.5 8 18 9.2M8 20.5h8', week: 'M4 6h16v14H4zM4 10.5h16M8.5 3.5V8M15.5 3.5V8', notes: 'M19 12v7H5V5h7M10 14l.6-3L18 3.6l2.4 2.4L13 13.4z',
  body: 'M12 20C5 15 3 11.500 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500c0 3-2 6.500-9 11.500z', live: 'M3 13h4l3-8 4.500 14L17 13h4', goals: 'M12 3a9 9 0 1 0 9 9M12 8a4 4 0 1 0 4 4M12 12l8-8M16.500 4v3.500H20', setup: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.500 20.500c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500',
  study: 'M3 9l9-4.500L21 9l-9 4.500zM7 11.500V16c2.800 2.400 7.200 2.400 10 0v-4.500M21 9v5.500',
  money: 'M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 7a2 2 0 0 1 2-2h11v2M16 13.5h.01', more: 'M4 6.500h16M4 12h16M4 17.500h16',
  left: 'M14.5 6l-6 6 6 6', right: 'M9.5 6l6 6-6 6', down: 'M7 10l5 5 5-5', up: 'M7 14l5-5 5 5', tick: 'M5 12.5l4.5 4.5L19 7',
};
const line = (n) => h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('path', { d: LINE[n], fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
const FILL = {
  ball: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 4.500 4 2.900-1.500 4.700h-5L8 9.400z',
  moon: 'M20.500 14.800A9 9 0 1 1 9.600 3.300a7.300 7.300 0 0 0 10.900 11.500z', drop: 'M12 2.500c4 5 6.500 8.500 6.500 12a6.500 6.500 0 0 1-13 0c0-3.500 2.500-7 6.500-12z', bolt: 'M13.500 2 5 13.500h5.500L9.500 22 19 10h-6z',
  book: 'M2.500 5c3.500-1.200 6.500-.8 9 1v14c-2.500-1.600-5.500-2-9-1zM21.500 5c-3.500-1.200-6.500-.8-9 1v14c2.500-1.600 5.500-2 9-1z', flame: 'M12.500 2c.5 4 5.500 6 5.500 12a6 6 0 0 1-12 0c0-2.500 1.200-4 2.500-5.500.2 1.600.8 2.500 2 3C10 8 10.500 5 12.500 2z',
  heart: 'M12 20.500C5 15.500 3 12 3 8.700A4.700 4.700 0 0 1 12 7a4.700 4.700 0 0 1 9 1.700c0 3.300-2 6.800-9 11.800z', check: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1.500 14.500L6 12l1.700-1.700 2.800 2.800 5.800-5.800L18 9z', star: 'M12 2l2.200 7.800L22 12l-7.800 2.200L12 22l-2.200-7.800L2 12l7.800-2.200z',
  pill: 'M4.500 19.500a5 5 0 0 1 0-7l8-8a5 5 0 0 1 7 7l-8 8a5 5 0 0 1-7 0zM9 9l6 6-1.200 1.200-6-6z', dumb: 'M2 9.500h2V7h4v4h8V7h4v2.500h2v5h-2V17h-4v-4H8v4H4v-2.500H2z', bag: 'M8 7V4h8v3h5v13H3V7zm2 0h4V6h-4z', home: 'M12 3l10 9h-3v9h-5v-6h-4v6H5v-9H2z',
  coin: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15.500v1.500h-2v-1.500c-1.700-.3-2.800-1.300-3-3h2c.2 1 .9 1.400 2 1.400s1.900-.4 1.900-1.200c0-2-5.700-.7-5.700-4.300 0-1.500 1.100-2.500 2.800-2.800V5h2v1.600c1.600.3 2.500 1.300 2.700 2.800h-2c-.1-.8-.7-1.200-1.700-1.200s-1.700.4-1.700 1.100c0 1.800 5.700.6 5.700 4.300 0 1.700-1.200 2.700-3 2.900z',
  arch: 'M12 2c.8 2.400 7.500 4.800 7.500 10.400V20a1.500 1.500 0 0 1-1.500 1.500H6A1.500 1.500 0 0 1 4.500 20v-7.600C4.500 6.800 11.200 4.400 12 2z', leaf: 'M20 3C9 3 4 8 4 15c0 1.500.3 2.800.8 4L3 21l1.500 1 2-2.200C15 22 20 16 20 3zM7.500 17C9 13 12 10 16 7.500 13 11 10.500 14 7.500 17z', people: 'M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm8.500 1a3.300 3.300 0 1 0 0-6.600 3.300 3.300 0 0 0 0 6.600zM1 20c0-5 3-7.500 7-7.500s7 2.500 7 7.500zm15.500 0H23c0-4-2.500-6.500-6.500-6.500-.7 0-1.300.1-1.900.3 1.300 1.500 1.900 3.700 1.900 6.200z',
};
const ico = (n) => h('svg', { class: 'ico', viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('path', { d: FILL[n], fill: 'currentColor', 'fill-rule': 'evenodd' }));

// ---- numbers made of dots ----
const DOTS = { 0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110', 2: '01110 10001 00001 00110 01000 10000 11111', 3: '11110 00001 00001 01110 00001 00001 11110', 4: '00010 00110 01010 10010 11111 00010 00010',
  5: '11111 10000 11110 00001 00001 10001 01110', 6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000', 8: '01110 10001 10001 01110 10001 10001 01110', 9: '01110 10001 10001 01111 00001 00010 01100', ':': '0 0 1 0 1 0 0', '-': '0000 0000 0000 1111 0000 0000 0000' };
function dots(text, s) {
  let x = 0, d = ''; const r = (s * .43).toFixed(2), two = (s * .86).toFixed(2);
  for (const c of text) { const rows = DOTS[c].split(' '); rows.forEach((row, j) => [...row].forEach((b, i) => { if (b === '1') d += `M${((x + i) * s + s / 2 - r).toFixed(2)} ${j * s + s / 2}a${r} ${r} 0 1 0 ${two} 0a${r} ${r} 0 1 0 -${two} 0`; })); x += rows[0].length + 1; }
  const w = (x - 1) * s; return h('svg', { class: 'dots', width: w, height: 7 * s, viewBox: `0 0 ${w} ${7 * s}`, role: 'img', 'aria-label': text === '-:--' ? 'nothing yet' : text }, h('path', { d }));
}

// ---- small pieces ----
const card = (icon, title, extra, ...kids) => h('section', { class: 'card' }, h('header', {}, icon && ico(icon), h('h2', {}, title), extra), ...kids);
const pill = (text, fn, props) => h('button', { type: 'button', class: 'pill', onclick: fn, ...props }, text);
const round = (text, label, fn, cls = '') => h('button', { type: 'button', class: `round ${cls}`, 'aria-label': label, onclick: fn }, text);
const pct = (a, b) => Math.max(0, Math.min(100, Math.round(a / b * 100) || 0));
const weekOf = (d) => { const s = addDays(d, -((dow(d) - set().week_start + 7) % 7)); return [...Array(7).keys()].map((i) => addDays(s, i)); }; // the first day is chosen on the Me page
function askText(title, label, value, yes, fn, more) {
  const i = h('input', { value, required: true, maxlength: 80 });
  show(title, h('form', { onsubmit: (e) => { e.preventDefault(); if (!i.value.trim()) return; dialog.close(); fn(i.value.trim()); } }, h('label', {}, label, i), more, h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn soft', onclick: () => dialog.close() }, 'Cancel'), h('button', { class: 'btn' }, yes))));
}

const streak = (ok) => { let n = 0, d = today(); if (!ok(d)) d = addDays(d, -1); while (ok(d) && n < 999) { n++; d = addDays(d, -1); } return n; };

const MILES = [1, 3, 7, 14, 30, 90];
function counters() {
  const L = S.plan.counters, age = (c) => Math.max(0, Math.round((new Date(`${today()}T12:00`) - new Date(`${c.start}T12:00`)) / 864e5)), add = (name) => { L.push({ id: uid(), name, start: today() }); save(); };
  const plus = round('+', 'Count days without something', () => askText('Days without', 'Without what?', '', 'Start counting', add), 'round go');
  if (!L.length) return card('leaf', 'Days without', plus, h('p', { class: 'empty' }, 'Pick one and the count starts today.'), h('div', { class: 'chips' }, ['late snacks', 'fizzy drinks', 'scrolling at night'].map((t) => pill(t, () => add(t), { class: 'pill try' }))));
  const c = L[0], n = age(c), next = MILES.find((m) => m > n);
  const edit = (x) => show(`Days without ${x.name}`, h('p', { style: 'margin:8px 0 18px' }, `${age(x)} so far.`), h('div', { class: 'actions' }, h('button', { class: 'btn bad', onclick: () => { dialog.close(); S.plan.counters = L.filter((q) => q !== x); save(); } }, 'Delete'), h('button', { class: 'btn soft', onclick: () => { dialog.close(); x.start = today(); save(); } }, 'I slipped, restart'), h('button', { class: 'btn', onclick: () => dialog.close() }, 'Keep going')));
  return card('leaf', 'Days without', plus, h('button', { class: 'open', onclick: () => edit(c) }, h('span', { class: 'big', style: 'display:block' }, n, h('small', {}, `${n === 1 ? 'day' : 'days'} without ${c.name}`)), h('span', { class: 'quiet' }, next ? `Next medal at ${next} ${next === 1 ? 'day' : 'days'}` : 'Every medal earned')),
    h('div', { class: 'miles' }, MILES.map((m, i) => h('div', {}, h('i', { style: `--p:${pct(n - (MILES[i - 1] || 0), m - (MILES[i - 1] || 0))}%` }), `${m}d`))), L.length > 1 && h('ul', { class: 'list' }, L.slice(1).map((x) => h('li', {}, h('button', { class: 'open', onclick: () => edit(x) }, `Without ${x.name}`), h('b', {}, String(age(x)))))));
}
function habits(d) {
  return card('check', 'My habits', null, h('ul', { class: 'list' }, habitsShown().map((x) => {
    const st = habitState(x, d), auto = x.source !== 'manual';
    return h('li', { class: st.on ? 'is-done' : '' }, tick(st.on, `${x.name}: ${st.on ? 'done' : 'not done'}`, () => { x.days[d] = !st.on; save(); }, auto), h('button', { class: 'open', onclick: () => editHabit(x) }, h('strong', {}, x.name), st.note && h('span', { class: 'quiet' }, st.note)), h('span', { class: 'week7', role: 'img', 'aria-label': 'Last 7 days' }, [6, 5, 4, 3, 2, 1, 0].map((i) => h('i', { class: habitState(x, addDays(d, -i)).on ? 'on' : '' }))));
  })), adder('New habit', 'Add a habit', (v) => { S.plan.habits.push({ id: uid(), name: v.trim(), source: 'manual', days: {} }); save(); }));
}
function streaks() {
  const s = set(), one = (n, k) => h('div', {}, h('b', {}, `${n} ${n === 1 ? 'day' : 'days'}`), h('span', {}, k));
  return card('flame', 'In a row', null, h('div', { class: `facts ${healthOn() ? 'four' : ''}` }, shows('prayers') && one(streak((k) => prayedOn(k) === 5), 'All five prayers'), healthOn() && [one(streak((k) => (sleepOf(k) || 0) >= s.sleep_goal_h * 60), 'Sleep goal'), one(streak((k) => (stepsOf(k) || 0) >= s.steps_goal), 'Steps goal')], one(streak((k) => (S.plan.water[k] || 0) >= s.water_goal), 'Water goal')));
}
function medals() {
  const w = weekOf(today()).filter((d) => d <= today()), s = set(), any = (f) => w.some(f);
  const L = [...(healthOn() ? [['moon', 'Hit your sleep goal', any((d) => (sleepOf(d) || 0) >= s.sleep_goal_h * 60)], ['bolt', 'Reach your steps', any((d) => (stepsOf(d) || 0) >= s.steps_goal)]] : []), ['dumb', `Do ${S.plan.settings.workouts_week || 3} workouts`, trainedIn(weekOf(today())).length >= (S.plan.settings.workouts_week || 3)], ['drop', 'Finish your water', any((d) => (S.plan.water[d] || 0) >= s.water_goal)], ['check', 'Finish a whole day', any((d) => tasksOn(d).length > 0 && tasksOn(d).every((t) => doneState(t, d).on))]];
  return card('star', 'Medals this week', h('span', { class: 'tag go' }, `${L.filter((m) => m[2]).length} of ${L.length}`), h('div', { class: `medals ${healthOn() ? '' : 'three'}` }, L.map(([i, t, on]) => h('span', { class: `medal ${on ? 'on' : ''}` }, h('i', {}, h('svg', { viewBox: '0 0 24 24', role: 'img', 'aria-label': on ? 'Earned' : 'Not yet' }, h('path', { d: FILL[i], fill: 'currentColor', 'fill-rule': 'evenodd' }))), t))));
}
// ---- My week ----
let calView = 'week', monthShift = 0;
let pickDay = null, gridOpen = false;      // phone only: the day shown, and whether the time grid is out
const H0 = 6, H1 = 24;
const hourPx = () => innerWidth <= 700 ? 52 : 34;
const LEAST = 40;      // the shortest a block is drawn, in minutes, so its name can be read
function Week() {
  const start = weekOf(addDays(today(), weekShift * 7))[0], list = [...Array(7).keys()].map((i) => addDays(start, i)), isWeek = calView === 'week';
  const mo = new Date(`${today()}T12:00`); mo.setDate(1); mo.setMonth(mo.getMonth() + monthShift);
  const form = adder('Add anything, like “gym mon 6pm”', 'Add to your calendar', (v) => addTask(v)), go = (n) => { if (isWeek) weekShift += n; else monthShift += n; pickDay = null; render(); };
  const tab = (v, t) => h('button', { type: 'button', 'aria-pressed': String(calView === v), onclick: () => { calView = v; render(); } }, t);
  return h('div', { class: 'page week' }, h('header', {}, h('h1', {}, isWeek ? `${niceDate(list[0], { day: 'numeric', month: 'short' })} to ${niceDate(list[6], { day: 'numeric', month: 'short' })}` : mo.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })),
    h('div', { class: 'pair' }, h('div', { class: 'tabs' }, tab('week', 'Week'), tab('month', 'Month')), round(line('left'), 'Earlier', () => go(-1)), pill(isWeek ? 'This week' : 'This month', () => { weekShift = monthShift = 0; pickDay = null; render(); }), round(line('right'), 'Later', () => go(1)))),
    h('div', { class: 'tools' }, isWeek && legend(list), form),
    isWeek ? [h('div', { class: `desk ${gridOpen ? 'out' : ''}` }, weekGrid(list), h('p', { class: 'quiet hint' }, 'Click an empty hour to add. Drag a block to move it.')), dayList(list)]
      : [monthGrid(mo), h('p', { class: 'quiet hint' }, 'Click a day to open its week.')]);
}
function legend(list) {
  const shown = !shows('study') ? [] : Object.keys(ST().subjects).filter((k) => isCourse(k) || ST().blocks.some((b) => b.s === k && list.includes(b.date)));
  return h('p', { class: 'legend calkey' }, shown.map((k) => h('span', { style: `--c:${subColour(k)}` }, h('i', { class: 'dot' }), subName(k))),
    healthOn() && [h('span', {}, h('i', { class: 'key sleep' }), 'Asleep'), h('span', {}, h('i', { class: 'key workout' }), 'Workout')], h('span', {}, h('i', { class: 'key donek' }), 'Done'), h('span', { class: 'late' }, 'Late: missed'));
}
function monthGrid(mo) {
  const first = iso(mo), s = weekOf(first)[0], m = first.slice(0, 7);
  return h('div', { class: 'card month' }, [...Array(42).keys()].map((i) => addDays(s, i)).filter((d, i) => i < 35 || d.startsWith(m) || addDays(s, 35).startsWith(m)).map((d) => { const t = [...tasksOn(d), ...blocksOn(d).map((b) => ({ title: b.exam ? `${subName(b.s)} exam` : b.h }))]; return h('button', { class: `${d.startsWith(m) ? '' : 'out'} ${d === today() ? 'now' : ''}`, 'aria-label': `${niceDate(d)}, ${t.length} planned`, onclick: () => { weekShift = Math.round((new Date(`${weekOf(d)[0]}T12:00`) - new Date(`${weekOf(today())[0]}T12:00`)) / 6048e5); calView = 'week'; pickDay = d; render(); } }, h('b', {}, String(+d.slice(8))), t.slice(0, 2).map((k) => h('span', {}, k.title)), t.length > 2 && h('span', {}, `+${t.length - 2} more`)); }));
}
// A study block, dressed as a calendar event. Moving it moves the block.
const asEvent = (b) => ({ block: b, title: b.exam ? `${subName(b.s)} exam` : b.h, time: b.a, mins: minuteOf(b.b) - minuteOf(b.a), repeat: [], c: subColour(b.s) });
const evOn = (t, d) => t.block ? blockOn(t.block) : doneState(t, d).on;
const timedOn = (d) => [...tasksOn(d).filter((t) => t.time), ...blocksOn(d).map(asEvent)];
// Over and not done. An exam is never "missed": it happened.
const evLate = (t, d) => !evOn(t, d) && !t.block?.exam && (d < today() || (d === today() && dayOrder(t.time) + t.mins <= dayMin(nowMin())));
const evWord = (t, d) => evOn(t, d) ? '✓ Done' : evLate(t, d) ? 'Late' : t.block?.exam ? 'Exam' : '';
const evClass = (t, d) => `ev ${evOn(t, d) ? 'is-done' : ''} ${evLate(t, d) ? 'is-late' : ''} ${t.block?.exam ? 'is-exam' : ''}`;
const wakeOf = (d) => { const b = dayBody(d); return b.sleep && b.sleep.end.slice(0, 10) === d ? minuteOf(b.sleep.end.slice(11)) : 0; };
const sportsOn = (d) => (dayBody(d).workouts || []).filter((w) => minuteOf(w.start) >= H0 * 60);
// Where an event sits on the grid. One after midnight belongs to the late end of the day: it rests on the bottom edge.
// A late block starts no lower than its own smallest height above the bottom edge, so its name is always inside the grid.
const gridAt = (a, mins) => a < H1 * 60 ? Math.min(a, H1 * 60 - LEAST) : H1 * 60 - Math.max(LEAST, mins);
const gridMin = (t) => gridAt(dayOrder(t.time), t.mins);
function weekGrid(list) {
  const PX = hourPx(), now = new Date(), nowM = now.getHours() * 60 + now.getMinutes(), y = (m) => (m - H0 * 60) / 60 * PX;
  const wide = [];       // a day with events side by side gets a wider column, so their names keep their room
  const lanes = list.map((d) => {
    const ev = timedOn(d).map((t) => ({ t, a: gridMin(t), b: gridMin(t) + Math.max(LEAST, t.mins) })).sort((a, b) => a.a - b.a), ends = [];
    ev.forEach((e) => { e.c = ends.findIndex((x) => x <= e.a); if (e.c < 0) e.c = ends.length; ends[e.c] = e.b; });
    const n = Math.max(1, ends.length), wake = wakeOf(d); wide.push(n);
    const lane = h('div', { class: `lane ${d === today() ? 'now' : ''}`, 'data-d': d, style: `height:${(H1 - H0) * PX}px`, onclick: (e) => { if (e.target !== lane) return; const m = Math.floor((e.clientY - lane.getBoundingClientRect().top) / PX * 2) * 30 + H0 * 60; editTask(null, d, clock(m)); } },
      wake > H0 * 60 && h('div', { class: 'band sleep', style: `top:0;height:${y(wake)}px` }, `Asleep to ${clock(wake)}`), sportsOn(d).map((w) => h('div', { class: 'band workout', style: `top:${y(minuteOf(w.start))}px;height:${w.minutes / 60 * PX}px`, title: `Workout at ${w.start}, ${w.minutes} min` }, kindOf(w)?.[1] || w.name)),
      ev.map(({ t, a, c }) => {
        // A block of an hour or less shows the name, the start time and the subject: two lines when it is a full hour, else one (the subject only if there is room).
        const tall = Math.max(LEAST, t.mins) / 60 * PX - 2, slim = tall < 38, hour = slim && tall >= 32, roomy = tall >= 72, sub = t.block && !t.block.exam ? subName(t.block.s) : '', name = sub ? `${sub}: ${t.title}` : t.title, word = evWord(t, d);
        const lead = slim && word === 'Late' ? 'Late: ' : slim && word.startsWith('✓') ? '✓ ' : '', more = (slim || tall >= 56) && sub && !t.title.startsWith(sub) ? sub : '';
        const e = h('button', { type: 'button', class: `${evClass(t, d)} ${slim ? 'slim' : ''} ${hour ? 'hour' : ''} ${roomy ? 'roomy' : ''}`, style: `${t.c ? `--c:${t.c};` : ''}top:${Math.max(0, y(a))}px;height:${tall}px;left:calc(${c / n * 100}% + 3px);width:calc(${100 / n}% - 6px)`, title: `${t.time} ${name}`, 'aria-label': `${name}, ${niceDate(d)} at ${t.time}${word ? `, ${word.replace('✓ ', '')}` : ''}. Press to change.` }, h('b', {}, `${lead}${t.title}`), h('small', {}, slim ? t.time : word || (tall < 56 && sub && !t.title.startsWith(sub) ? `${t.time} ${sub}` : t.time)), more && h('small', { class: 'of' }, more)); drag(e, t, d); return e; }), d === today() && nowM >= H0 * 60 && h('div', { class: 'nowline', style: `top:${y(nowM)}px` }));
    return lane;
  });
  const loose = list.map((d) => tasksOn(d).filter((t) => !t.time));
  // No day gets narrower than its names need; the calendar scrolls sideways before that happens. On a phone a day also fits the screen (up to three side by side).
  const least = wide.map((n) => Math.max(136, n * 120)), phone = wide.map((n) => n > 3 ? `${n * 90}px` : `min(${n * 170}px, 100vw - 80px)`);
  const hd = list.map((d) => { const b = dayBody(d); return h('div', { class: d === today() ? 'now' : '' }, niceDate(d, { weekday: 'short' }), h('b', {}, String(+d.slice(8))), healthOn() && h('small', {}, b.recovery != null ? `Recovery ${b.recovery}` : '')); });
  return h('div', { class: 'card cal', tabindex: 0, 'aria-label': 'Week calendar' }, h('div', { class: 'in', style: `--h:${PX}px;--days:${wide.map((n, i) => `minmax(${least[i]}px,${n}fr)`).join(' ')};--least:${least.reduce((x, w) => x + w)}px;--phone:${phone.join(' ')}` }, h('div', { class: 'hd' }, h('div'), hd), loose.some((l) => l.length) && h('div', { class: 'anytime' }, h('div', {}, 'Any time'), loose.map((l, i) => h('div', {}, l.map((t) => anyChip(t, list[i]))))), h('div', { class: 'grid' }, h('div', { class: 'hours' }, [...Array(H1 - H0).keys()].map((i) => h('div', {}, i ? String(H0 + i).padStart(2, '0') : ''))), lanes)));
}
const anyChip = (t, d) => h('button', { type: 'button', class: `chip ${doneState(t, d).on ? 'is-done' : ''}`, onclick: () => editTask(t, d) }, doneState(t, d).on ? `✓ ${t.title}` : t.title);
// The phone's week: seven day buttons, that day as a list, then the other days in short.
function dayList(list) {
  const now = today(), sel = list.includes(pickDay) ? pickDay : list.includes(now) ? now : list[0], mine = list.includes(now), b = dayBody(sel), wake = wakeOf(sel);
  const at = (time, what) => h('div', { class: 'ag' }, h('span', {}, time), what);
  const items = [...timedOn(sel).map((t) => ({ m: dayOrder(t.time), el: at(t.time, h('button', { type: 'button', class: evClass(t, sel), style: t.c && `--c:${t.c}`, onclick: () => { if (t.block) editBlock(t.block); else editTask(t, sel); } }, h('b', {}, t.title), h('small', {}, [t.block && !t.block.exam ? subName(t.block.s) : '', evWord(t, sel) || `until ${clock(minuteOf(t.time) + t.mins)}`].filter(Boolean).join(' · ')))) })),
    ...sportsOn(sel).map((w) => ({ m: minuteOf(w.start), el: at(w.start, h('div', { class: 'band workout' }, `${kindOf(w)?.[1] || w.name}, ${w.minutes} min`)) }))].sort((x, y) => x.m - y.m).map((x) => x.el);
  const any = tasksOn(sel).filter((t) => !t.time).map((t) => at('Any', anyChip(t, sel)));
  const short = (d) => {
    const rec = dayBody(d).recovery, lines = [...timedOn(d).sort((x, y) => dayOrder(x.time) - dayOrder(y.time)).map((t) => h('span', { style: t.c && `--c:${t.c}` }, h('i', { class: 'dot' }), `${t.time} ${t.title}${evOn(t, d) ? ' ✓' : ''}`, evLate(t, d) && h('em', { class: 'late' }, ' · Late'))),
      ...sportsOn(d).map((w) => h('span', { class: 'quiet' }, h('i', { class: 'key workout' }), `${w.start} ${kindOf(w)?.[1] || w.name}`)), ...tasksOn(d).filter((t) => !t.time).map((t) => h('span', { class: 'quiet' }, `Any time: ${t.title}${doneState(t, d).on ? ' ✓' : ''}`))];
    return h('button', { type: 'button', class: 'day', 'aria-label': `Show ${niceDate(d)}`, onclick: () => { pickDay = d; render(); scrollTo(0, 0); } }, h('span', {}, h('b', {}, niceDate(d, { weekday: 'short', day: 'numeric' }).replace(',', '')), rec != null && h('small', { class: 'quiet' }, `Recovery ${rec}`)), h('span', {}, lines.length ? lines : h('span', { class: 'quiet' }, 'Nothing planned')));
  };
  const after = list.filter((d) => d > sel), before = list.filter((d) => d < sel).reverse();
  return h('div', { class: 'phone' }, h('div', { class: 'daypick', role: 'group', 'aria-label': 'Day shown' }, list.map((d) => h('button', { type: 'button', class: d === now ? 'now' : '', 'aria-pressed': String(d === sel), 'aria-label': niceDate(d), onclick: () => { pickDay = d; render(); } }, niceDate(d, { weekday: 'short' }), h('b', {}, String(+d.slice(8)))))),
    h('section', { class: 'card day-card' }, h('div', { class: 'head' }, h('h2', {}, niceDate(sel, { weekday: 'long' })), b.recovery != null && h('span', { class: 'quiet' }, `Recovery ${b.recovery}`)),
      wake > H0 * 60 && at(clock(H0 * 60), h('div', { class: 'band sleep' }, `Asleep until ${clock(wake)}`)), items, any, !items.length && !any.length && h('p', { class: 'empty' }, 'Nothing planned.'),
      h('p', { class: 'quiet hint' }, 'Press a block to change it. To drag one, or add at an hour, use the time grid.'),
      h('button', { type: 'button', class: 'move', 'aria-expanded': String(gridOpen), onclick: () => { gridOpen = !gridOpen; render(); if (gridOpen) { showToday(); main.querySelector('.desk').scrollIntoView(); } } }, gridOpen ? 'Hide the time grid' : 'Show the time grid')),
    (after.length > 0 || before.length > 0) && h('section', { class: 'card rest' }, after.length > 0 && [h('h2', {}, mine && sel >= now ? 'Coming up' : 'Later in the week'), after.map(short)], before.length > 0 && [h('h2', {}, mine ? 'Earlier this week' : 'Earlier in the week'), before.map(short)]));
}
// When the week is wider than the screen, open it on today.
function showToday() { const cal = main.querySelector('.cal'), lane = cal?.querySelector('.lane.now'); if (lane) cal.scrollLeft = Math.max(0, lane.offsetLeft - cal.querySelector('.hours').offsetWidth); }
// Drag a block to another time or day. A plain click opens it.
function drag(el, t, d) {
  let moved = false;
  el.addEventListener('click', () => { if (!moved) { if (t.block) editBlock(t.block); else editTask(t, d); } moved = false; });
  el.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    const PX = hourPx();
    const x0 = e.clientX, y0 = e.clientY; const from = dayOrder(t.time); let day = d, m = from; moved = false;
    const mv = (q) => {
      if (!moved && Math.hypot(q.clientX - x0, q.clientY - y0) < 6) return;
      moved = true; el.classList.add('moving');
      const lane = document.elementsFromPoint(q.clientX, q.clientY).find((k) => k.classList?.contains('lane')) || el.parentElement;
      if (lane !== el.parentElement) { lane.append(el); el.style.left = '0'; el.style.width = 'calc(100% - 4px)'; }
      day = lane.dataset.d; m = Math.max(H0 * 60, Math.min(Math.max(1425, from), Math.round((from + (q.clientY - y0) / PX * 60) / 15) * 15));
      el.style.top = `${(gridAt(m, t.mins) - H0 * 60) / 60 * PX}px`; el.querySelector('small').textContent = clock(m);
    };
    const stop = (ok) => {
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', no);
      if (!moved) return; if (!ok) return render();
      if (t.block) Object.assign(t.block, { date: day, a: clock(m), b: clock(Math.min(1439, m % 1440 + t.mins)) });
      else if (t.repeat.length) { (t.skip ||= []).push(d); S.plan.tasks.push({ id: uid(), title: t.title, mins: t.mins, repeat: [], done: {}, date: day, time: clock(m) }); } else { t.date = day; t.time = clock(m); }
      save(); toast(`${t.title}: ${niceDate(day, { weekday: 'long' })} ${clock(m)}`);
    }, up = () => stop(true), no = () => stop(false);
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', no);
  });
}

// ---- Notes ----
let noteDay = null;
function Notes() {
  const p = S.plan, d = noteDay || today(), days = [...new Set([today(), d, ...Object.keys(p.notes).filter((k) => p.notes[k].trim())])].sort().reverse();
  return h('div', { class: 'page' }, h('header', {}, h('div', {}, h('h1', {}, 'Notes'), h('p', {}, 'One page a day. Saves when you click away.'))), h('div', { class: 'notes' }, h('section', { class: 'card' }, h('ul', { class: 'list' }, days.map((k) => h('li', {}, h('button', { class: 'open', 'aria-current': k === d ? 'true' : null, onclick: () => { noteDay = k; render(); } }, h('strong', {}, k === today() ? 'Today' : niceDate(k)), h('span', { class: 'quiet' }, (p.notes[k] || 'Empty').slice(0, 160))))))),
    card('book', niceDate(d, { weekday: 'long', day: 'numeric', month: 'long' }), null, h('textarea', { 'aria-label': 'Note', placeholder: 'Write anything', value: p.notes[d] || '', onchange: (e) => { p.notes[d] = e.target.value; save(); } }))));
}

// ---- Goals ----
let goalTab = 'goals';
const AREAS = [['body', 'Body', 'dumb'], ['mind', 'Mind', 'leaf'], ['money', 'Money', 'coin'], ['love', 'Love', 'heart'], ['home', 'Family & home', 'home'], ['work', 'Work', 'bag'], ['growth', 'Growth', 'book'], ['fun', 'Fun', 'star']];
const areaName = (a) => a[0] === 'body' && !healthOn() ? 'Fitness' : a[1];
function areaScore(k) {
  if (k === 'body' && S.plan.wheel.body == null) { const v = [...Array(7).keys()].map((i) => dayBody(addDays(today(), -i))).flatMap((b) => [b.sleep_score, b.recovery]).filter((x) => x != null); if (v.length) return { v: Math.round(v.reduce((a, b) => a + b) / v.length / 10), auto: true }; }
  return { v: S.plan.wheel[k] ?? null, auto: false };
}
function wheel() {
  const g = [], C = 200, sc = AREAS.map(([k]) => areaScore(k)), known = sc.filter((s) => s.v != null), low = AREAS.map((a, i) => [a, sc[i].v]).filter((x) => x[1] != null).sort((a, b) => a[1] - b[1])[0];
  const arc = (i, r0, r1) => { const a = (i / 8) * 2 * Math.PI - Math.PI / 2 + .012, b = a + Math.PI / 4 - .024, q = (t, r) => `${C + Math.cos(t) * r} ${C + Math.sin(t) * r}`; return `M${q(a, r0)}L${q(a, r1)}A${r1} ${r1} 0 0 1 ${q(b, r1)}L${q(b, r0)}A${r0} ${r0} 0 0 0 ${q(a, r0)}Z`; };
  AREAS.forEach(([, , ic], i) => { g.push(h('path', { d: arc(i, 62, 162), fill: 'rgba(255,255,255,.1)' })); if (sc[i].v) g.push(h('path', { d: arc(i, 62, 62 + sc[i].v * 10), fill: 'var(--mark)', 'fill-opacity': .92 })); const a = (i + .5) / 8 * 2 * Math.PI - Math.PI / 2; g.push(h('path', { d: FILL[ic], fill: '#fff', 'fill-rule': 'evenodd', transform: `translate(${C + Math.cos(a) * 183 - 15} ${C + Math.sin(a) * 183 - 15}) scale(1.25)` })); });
  const score = known.length ? Math.round(known.reduce((a, b) => a + b.v, 0) / known.length * 10) : null;
  g.push(h('text', { x: C, y: 208, fill: '#fff', 'text-anchor': 'middle', style: 'font-size:52px;font-weight:700' }, String(score ?? '–')), h('text', { x: C, y: 230, fill: '#fff', 'text-anchor': 'middle', style: 'font-size:13px' }, 'Life score'));
  return h('section', { class: 'card wheelbox' }, h('svg', { class: 'wheel', viewBox: '0 0 400 400', role: 'img', 'aria-label': `Life wheel, score ${score ?? 'not set'}` }, g), h('div', {}, h('div', { class: 'note' }, h('p', { class: 'quiet' }, 'Focus this week'), h('h2', { style: 'font-size:26px' }, low ? areaName(low[0]) : 'Rate each part of your life'), h('p', { class: 'quiet' }, low ? `Lowest right now, ${low[1]} of 10.` : 'Use + and − from 0 to 10.')),
    AREAS.map((a, i) => { const [k, , ic] = a, n = areaName(a), { v, auto } = sc[i], put = (x) => { S.plan.wheel[k] = Math.max(0, Math.min(10, (v ?? 5) + x)); save(); }; return h('div', { class: 'area' }, ico(ic), h('div', {}, n, auto && h('p', { class: 'quiet' }, 'From your Fitbit')), round('−', `${n}: lower`, () => put(-1)), h('b', {}, String(v ?? '–')), round('+', `${n}: higher`, () => put(1))); })));
}
function Goals() {
  const p = S.plan, tab = (v, t) => h('button', { 'aria-pressed': String(goalTab === v), onclick: () => { goalTab = v; render(); } }, t);
  const list = () => [adder('Something you want', 'Add a goal', (v) => { p.goals.push({ id: uid(), title: v.trim(), area: '', steps: [] }); save(); }), h('div', { class: 'goals' },
    card('star', 'My goals', null, p.goals.length ? h('ul', { class: 'list' }, p.goals.map((g) => { const n = g.steps.filter((x) => x.done).length; return h('li', {}, h('span', { style: 'flex:1;padding:6px 0' }, g.title, h('span', { class: 'quiet', style: 'display:block' }, g.steps.length ? `${n} of ${g.steps.length} steps done` : 'No steps yet')), h('b', {}, g.steps.length ? `${pct(n, g.steps.length)}%` : '')); })) : h('p', { class: 'empty' }, 'Write the first thing you want.')),
    p.goals.map((g) => card('check', g.title, h('button', { class: 'link go', onclick: () => ask(`Delete “${g.title}”?`, 'The goal and its steps will be gone.', 'Delete goal', () => { p.goals = p.goals.filter((x) => x !== g); save(); }) }, 'Delete'), g.steps.length ? h('ul', { class: 'list' }, g.steps.map((x) => h('li', { class: x.done ? 'is-done' : '' }, tick(x.done, `${x.title}: done`, () => { x.done = !x.done; save(); }), h('span', { class: 'open' }, h('strong', {}, x.title)), !x.done && h('button', { class: 'link', onclick: () => addTask(x.title) }, 'Do today'), h('button', { class: 'link', 'aria-label': `Remove step ${x.title}`, onclick: () => { g.steps = g.steps.filter((q) => q !== x); save(); } }, 'Remove')))) : h('p', { class: 'empty' }, 'No steps yet. Write the first one.'), adder('Next step', `Add a step to ${g.title}`, (v) => { g.steps.push({ id: uid(), title: v.trim(), done: false }); save(); }))))];
  return h('div', { class: 'page' }, h('header', { style: 'margin-bottom:12px' }, h('div', {}, h('h1', {}, 'Goals'), h('p', {}, goalTab === 'habits' ? 'What you do every day, and what you take.' : goalTab === 'wheel' ? 'How each part of your life feels, from 0 to 10.' : 'What you want, and the next step for each.'))), h('div', { class: 'tabs', role: 'group', 'aria-label': 'Goals pages' }, tab('goals', 'Goals'), tab('habits', 'Habits'), tab('wheel', 'Life wheel')),
    goalTab === 'wheel' ? wheel() : goalTab === 'habits' ? h('div', { class: 'cols two' }, h('div', { class: 'stack' }, habits(today()), supplements(today())), h('div', { class: 'stack' }, streaks(), medals(), counters())) : h('div', { style: 'margin-top:16px' }, list()));
}

// ---- running ----
const REST = [['body', 'Body', 'Sleep, recovery and strain'], ['goals', 'Goals', 'Goals, habits and supplements'], ['notes', 'Notes', 'One page a day'], ['setup', 'Me', 'Your settings, goals and reminders']];
const rest = () => REST.filter(([k]) => k !== 'body' || healthOn());
// Pages that are turned off leave the menu too.
const hiddenPages = () => [!healthOn() && 'body', !shows('study') && 'study', !shows('money') && 'money'].filter(Boolean);
function paintMenu() { document.documentElement.dataset.hide = hiddenPages().join(' '); }
const More = () => h('div', { class: 'page' }, h('header', {}, h('h1', {}, 'More')), h('section', { class: 'card' }, h('ul', { class: 'list more-list' }, rest().map(([k, n, t]) => h('li', {}, h('a', { class: 'open', href: `#${k}` }, line(k), h('span', {}, h('strong', {}, n), h('span', { class: 'quiet' }, t))))))));
// Money is a page of its own, kept open beside the others so it never reloads while you use it.
const purse = document.getElementById('money');
let spent = null;
async function loadSpent() {
  try {
    const m = await api('/api/money'), L = m.expenses.filter((x) => !x.kind && !x.example), sum = (p) => L.filter((x) => x.date.startsWith(p)).reduce((a, x) => a + x.amount, 0);
    spent = { on: sum, in: sum, budget: m.settings?.budget || 0, cur: m.settings?.currency || 'USD' };
    if (page() === 'today') renderWhenFree();
  } catch { /* the line shows a dash until the expenses can be read */ }
}
const PAGES = { today: Today, week: Week, study: Study, body: Body, goals: Goals, notes: Notes, setup: Setup, money: () => h('div'), more: More };
document.querySelectorAll('.nav a[data-i]').forEach((a) => a.prepend(h('i', {}, line(a.dataset.i))));
const page = () => { const k = location.hash.slice(1); if (hiddenPages().includes(k === 'live' ? 'body' : k)) { history.replaceState(null, '', '#today'); return 'today'; } if (k === 'live') { bodyTab = 'live'; history.replaceState(null, '', '#body'); return 'body'; } return PAGES[k] ? k : 'today'; };
const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
function render() {
  if (!S) return;
  const p = page(), held = main.contains(document.activeElement) && document.activeElement.getAttribute('aria-label'), keep = ['.cal', '.scroll'].map((q) => { const e = main.querySelector(q); return e && [q, e.scrollTop, e.scrollLeft]; });
  const y = scrollY, cash = p === 'money';
  if (cash && !purse.src) purse.src = `money.html?week=${set().week_start}`;
  if (!cash && !purse.hidden) loadSpent();
  purse.hidden = !cash; main.hidden = cash;
  main.replaceChildren(...[PAGES[p]()].flat());
  for (const k of keep) { const e = k && main.querySelector(k[0]); if (e) { e.scrollTop = k[1]; e.scrollLeft = k[2]; } }
  scrollTo(0, y);
  if (held) [...main.querySelectorAll('[aria-label]')].find((e) => e.getAttribute('aria-label') === held && e.getClientRects().length)?.focus({ preventScroll: true });
  document.querySelectorAll('.nav a[data-i]').forEach((a) => a.hash === `#${p}` || (a.hash === '#more' && REST.some((r) => r[0] === p)) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.title = `${{ setup: 'Me', week: 'Week' }[p] || p[0].toUpperCase() + p.slice(1)} | Pulse`;
  if (!keep[0]) showToday();
  paintMenu(); drawRibbon(); drawCharts(); drawLive(); glide();
}
// A direct address: #task=<id> or #block=<id> opens that item over its day. An id that is not there stays on today, quietly.
async function openLink() {
  const m = location.hash.match(/^#(task|block)=(.*)$/);
  if (!m) return;
  history.replaceState(null, '', '#today');    // so the same link works again on this tab
  const find = () => (m[1] === 'task' ? S.plan.tasks : shows('study') ? ST().blocks : []).find((x) => x.id === m[2]);
  if (!find()) { document.activeElement?.blur?.(); try { await refresh(); } catch { /* offline: what is here will do */ } }   // it may have been added a moment ago
  const x = find();
  if (!x || dialog.open) return;
  let d = x.date;
  if (x.repeat?.length) d = [...Array(60).keys()].map((i) => addDays(today(), i)).find((k) => happensOn(x, k)) || d;
  if (d < today()) viewDay = d;
  render();
  if (m[1] === 'task') editTask(x, d); else editBlock(x);
}
// Never redraw under someone who is typing or dragging.
let down = false;
addEventListener('pointerdown', () => { down = true; }, true); addEventListener('pointerup', () => { down = false; }, true); addEventListener('pointercancel', () => { down = false; }, true);
function renderWhenFree() { if (busy()) waiting = true; else render(); }
setInterval(() => { if (!S || busy()) return; if (waiting) { waiting = false; render(); } if (stale && !dirty()) { stale = false; refresh().catch(() => {}); } }, 500);
setInterval(() => { if (dirty()) saving = saving.then(send).catch(() => {}); }, 10e3); // a save that failed is tried again
addEventListener('hashchange', () => { viewDay = logDay = null; if (dialog.open) dialog.close(); if (location.search) history.replaceState(null, '', `/${location.hash}`); arrive(); render(); scrollTo(0, 0); main.focus({ preventScroll: true }); openLink(); });
let sizing; addEventListener('resize', () => { clearTimeout(sizing); sizing = setTimeout(() => { drawRibbon(); drawCharts(); drawLive(); }, 100); });
let shown = today();
setInterval(() => { if (today() !== shown) { shown = today(); prayBack = 0; stale = true; loadSpent(); } else if (['today', 'study'].includes(page())) renderWhenFree(); else drawRibbon(); }, 60e3);
setInterval(drawLive, 1000);

load().then(async () => {
  await sendKept().catch(() => {});
  arrive(); render(); loadSpent(); openLink();
  const es = new EventSource('/api/live');
  es.onmessage = async (e) => {
    const m = JSON.parse(e.data);
    if (m.type === 'beat') { beats.push({ t: m.t, bpm: m.bpm }); if (beats.length > 1200) beats.shift(); return; }
    if (m.type === 'history') { beats = m.beats; live = m.state; names = m.names; if (m.rev !== S.plan.rev) return refresh(); }   // it may have changed while this tab was not listening
    if (m.type === 'state') { live = { state: m.state, detail: m.detail }; if (m.state === 'choose') names = (await api('/api/all')).names; }
    if (m.type === 'health') { await saving; const x = await api('/api/all'); S.body = x.body; S.sync = x.sync; S.google = x.google; }
    if (m.type === 'plan') return refresh();
    if ($('trace') || m.type === 'health') renderWhenFree();
  };
}).catch((e) => { console.error(e); main.replaceChildren(h('p', { class: 'pad' }, 'Pulse is not running. Open Start Pulse again, then refresh this page.')); });
