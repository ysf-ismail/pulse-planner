'use strict';
let S = null;                       // everything the server knows
let beats = [], live = { state: 'off', detail: '' }, names = [];
let weekShift = 0, waiting = false;
let viewDay = null;                 // the day the Today page shows; null means today
const main = document.getElementById('main'), dialog = document.getElementById('dialog');
const $ = (id) => document.getElementById(id);
const today = () => dayOf(new Date());
const shownDay = () => viewDay && viewDay < today() ? viewDay : today();
const uid = () => crypto.randomUUID().slice(0, 8);
const set = () => ({ ...S.body.defaults, ...S.plan.settings });
// The switches on the Me page. Off only hides: nothing is deleted. Fitbit and health is off until it is turned on.
const healthOn = () => S.plan.settings.health === true;
const shows = (part) => S.plan.settings[`show_${part}`] !== false;     // prayers, reading, study, money
const dayBody = (d) => healthOn() && S.body.days[d] || {};

function h(tag, props, ...kids) {
  const svg = ['svg', 'path', 'rect', 'line', 'text', 'g', 'circle', 'ellipse', 'title', 'clipPath', 'defs', 'linearGradient', 'radialGradient', 'stop', 'use'].includes(tag);
  const e = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(Infinity).filter((x) => x != null && x !== false));
  return e;
}
const hm = (min) => { if (min == null) return '–'; const m = Math.round(min); return m && m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`; };
const niceDate = (d, o = { weekday: 'short', day: 'numeric', month: 'short' }) => new Date(`${d}T12:00`).toLocaleDateString('en-GB', o);
const minuteOf = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const dayOrder = (t) => t ? dayMin(minuteOf(t)) : 9999;   // a time's place in the day, for order and "is it past"; no time goes last
const clock = (m) => `${String(Math.floor(((m + 1440) % 1440) / 60)).padStart(2, '0')}:${String((m + 1440) % 60).padStart(2, '0')}`;

let toastTimer;
function toast(t) {
  $('toast').textContent = t; $('toast').classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 3500);
}
async function api(path, body) {
  const r = await fetch(path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Something went wrong.');
  return { status: r.status, ...j };
}
const copy = (x) => JSON.parse(JSON.stringify(x));
let base = null;                    // the plan as the server last had it; a save sends only what differs from it
function take(x) { S = x; base = copy(S.plan); live = S.live; names = S.names; $('demo').hidden = !S.demo; for (const k of ['subjects', 'done']) S.plan.study[k] ||= {}; S.plan.study.blocks ||= []; }
async function load() { take(await api('/api/all')); }
// Something changed elsewhere. Never swap the plan under an open form, a drag, or a change that is not saved yet.
let stale = false;
const busy = () => dialog.open || down || typing(), dirty = () => S && JSON.stringify(S.plan) !== JSON.stringify(base);
async function refresh() {
  await saving;
  if (busy() || dirty()) { stale = true; return; }
  const x = await api('/api/all');
  if (busy() || dirty()) { stale = true; return; }
  take(x); render();
}

let saving = Promise.resolve();
function save() {
  render();
  saving = saving.then(send).catch((e) => { keep(); toast(`Not saved yet. ${e instanceof TypeError ? 'Pulse is not running.' : e.message} It will try again.`); });
}
async function send() {
  if (!dirty()) return;
  const sent = copy(S.plan), flipped = JSON.stringify(sent.settings) !== JSON.stringify(base.settings), r = await api('/api/plan', { base, mine: sent });
  base = sent; keep(); if (flipped) tellTabs();
  base.rev = S.plan.rev = r.rev;
  if (JSON.stringify(r.plan) !== JSON.stringify(base)) { stale = true; }
}
// A setting was saved: other open tabs of this browser follow it too.
const tellTabs = () => { try { localStorage.setItem('pulse-switched', String(Date.now())); } catch { /* storage is blocked */ } };
addEventListener('storage', (e) => { if (e.key === 'pulse-switched') stale = true; });
// A change that could not be sent waits on this device, even if the page closes.
function keep() { try { if (dirty()) localStorage.setItem('pulse-unsent', JSON.stringify({ base, mine: S.plan })); else localStorage.removeItem('pulse-unsent'); } catch { /* storage is blocked */ } }
async function sendKept() {
  let q = null; try { q = JSON.parse(localStorage.getItem('pulse-unsent')); } catch { /* nothing usable */ }
  if (!q || S.demo) return;
  await api('/api/plan', q); localStorage.removeItem('pulse-unsent'); await load();
}

// ---- where the planner and the Fitbit meet ----
const SPORT = /\b(gym|workout|work out|run|running|training|football|padel|swim|swimming|cycling|walk)\b/i;
function doneState(t, d) {
  if (t.done[d] !== undefined) return { on: t.done[d], auto: false };
  const auto = SPORT.test(t.title) && (dayBody(d).workouts || []).length > 0;
  return { on: auto, auto };
}
// The Fitbit always wins. What you typed in by hand is only used where it has nothing.
function sleepOf(d) { if (!healthOn()) return null; const k = dayBody(d).sleep; return k ? k.asleep + (k.naps || 0) : S.plan.sleep_log[d] ?? null; }
function stepsOf(d) { return healthOn() ? dayBody(d).steps ?? S.plan.step_log[d] ?? null : null; }
const habitsShown = () => S.plan.habits.filter((x) => healthOn() || !['sleep', 'steps'].includes(x.source));
function habitState(x, d) {
  const b = dayBody(d), s = set();
  if (x.source === 'sleep') { const m = sleepOf(d); return m != null ? { on: m >= s.sleep_goal_h * 60, note: `${hm(m)} of ${s.sleep_goal_h}h` } : { on: false, note: 'Waiting for last night' }; }
  if (x.source === 'steps') { const n = stepsOf(d); return n != null ? { on: n >= s.steps_goal, note: `${n.toLocaleString('en')} of ${s.steps_goal.toLocaleString('en')}` } : { on: false, note: 'Waiting for your steps' }; }
  if (x.source === 'workout') { const w = trained(d); return { on: w.length > 0, note: w.length ? w.map((k) => KINDS.find((q) => q[0] === k)[1]).join(', ') : 'Run, football or strength' }; }
  return { on: !!x.days[d], note: '' };
}
const tasksOn = (d) => S.plan.tasks.filter((t) => happensOn(t, d)).sort((a, b) => dayOrder(a.time) - dayOrder(b.time));

// ---- pages ----
function tick(on, label, fn, off) {
  return h('button', { class: 'tick', type: 'button', 'aria-pressed': String(on), 'aria-label': label, onclick: fn, disabled: off }, h('i'));
}
function taskRow(t, d) {
  const st = doneState(t, d);
  return h('li', { class: st.on ? 'is-done' : '' },
    tick(st.on, `${t.title}: done`, () => { t.done[d] = !st.on; save(); }),
    h('button', { class: 'open', onclick: () => editTask(t, d) }, h('strong', {}, t.title),
      (st.auto || t.repeat.length > 0) && h('span', { class: 'quiet' }, st.auto ? 'Ticked by your Fitbit' : 'Repeats')),
    h('span', { class: 'when' }, t.time || 'Any time'));
}
function adder(placeholder, label, fn) {
  const i = h('input', { placeholder, 'aria-label': label, maxlength: 200, autocomplete: 'off' });
  return h('form', { class: 'add', onsubmit: (e) => { e.preventDefault(); if (i.value.trim()) { const v = i.value; i.value = ''; i.blur(); fn(v); } } }, i, h('button', { class: 'btn' }, 'Add'));
}
function addTask(text, base) {
  const t = parseTask(text, base || today());
  if (!t.title) return toast('Write what it is, not only when.');
  t.id = uid(); S.plan.tasks.push(t); save();
  toast(`Added for ${niceDate(t.date)}${t.time ? ` at ${t.time}` : ''}`);
}

// ---- dialogs ----
function show(title, ...kids) { dialog.replaceChildren(h('h2', { id: 'dialog-title' }, title), ...kids); dialog.showModal(); }
function ask(title, text, yes, fn) {
  show(title, h('p', { style: 'margin:8px 0 18px' }, text), h('div', { class: 'actions' }, h('button', { class: 'btn soft', onclick: () => dialog.close() }, 'Keep it'), h('button', { class: 'btn', onclick: () => { dialog.close(); fn(); } }, yes)));
}
function editHabit(x) {
  const auto = x.source !== 'manual', i = h('input', { value: x.name, required: true, maxlength: 80 });
  show('Habit', h('form', { onsubmit: (e) => { e.preventDefault(); x.name = i.value.trim() || x.name; dialog.close(); save(); } }, h('label', {}, 'Name', i), auto && h('p', { class: 'quiet' }, healthOn() ? 'Your Fitbit ticks this one by itself. The goal is on the Me page.' : 'This one ticks itself when you log a workout on Today.'),
    h('div', { class: 'actions' }, h('button', { class: 'btn bad', type: 'button', onclick: () => { dialog.close(); ask(`Delete “${x.name}”?`, 'Its history goes too.', 'Delete habit', () => { S.plan.habits = S.plan.habits.filter((q) => q !== x); save(); }); } }, 'Delete'), h('button', { class: 'btn' }, 'Save'))));
}
function editTask(t, d, at = '') {
  const fresh = !t, k = t || { title: '', date: d, time: at, mins: 30, repeat: [], done: {} };
  const title = h('input', { value: k.title, required: true, maxlength: 200 }), date = h('input', { type: 'date', value: k.date, required: true }), time = h('input', { type: 'time', value: k.time }), mins = h('input', { type: 'number', min: 5, max: 1440, step: 5, value: k.mins });
  let rep = [...k.repeat];
  const days = h('div', { class: 'days', role: 'group', 'aria-label': 'Repeat on' }, [0, 1, 2, 3, 4, 5, 6].map((i) => (i + set().week_start) % 7).map((n) => h('button', { type: 'button', 'aria-pressed': String(rep.includes(n)), 'aria-label': DAYS[n], onclick: (e) => { rep = rep.includes(n) ? rep.filter((q) => q !== n) : [...rep, n]; e.currentTarget.setAttribute('aria-pressed', String(rep.includes(n))); } }, DAYS[n].slice(0, 2).replace(/^./, (c) => c.toUpperCase()))));
  const drop = () => { dialog.close(); S.plan.tasks = S.plan.tasks.filter((q) => q !== t); save(); toast('Deleted'); };
  show(fresh ? `Add on ${niceDate(d)}` : 'Change this', h('form', { onsubmit: (e) => {
    e.preventDefault(); if (!title.value.trim()) return;
    Object.assign(k, { title: title.value.trim(), date: date.value, time: time.value, mins: +mins.value || 30, repeat: rep.sort() });
    if (fresh) { k.id = uid(); S.plan.tasks.push(k); }
    dialog.close(); save();
  } }, h('label', {}, 'What', title), h('div', { class: 'form', style: 'margin:0' }, h('label', {}, k.repeat.length ? 'Starts' : 'Day', date), h('label', {}, 'Time (optional)', time)), h('label', {}, 'Minutes', mins), h('div', {}, h('label', {}, 'Repeat every'), days),
  h('div', { class: 'actions' }, fresh ? h('button', { class: 'btn soft', type: 'button', onclick: () => dialog.close() }, 'Cancel')
    : h('div', { class: 'pair' }, t.repeat.length > 0 && h('button', { class: 'btn bad', type: 'button', onclick: () => { dialog.close(); (t.skip ||= []).push(d); save(); toast('Skipped that day'); } }, 'Skip this day'), h('button', { class: 'btn bad', type: 'button', onclick: drop }, t.repeat.length ? 'Delete all' : 'Delete')), h('button', { class: 'btn' }, 'Save'))));
}

