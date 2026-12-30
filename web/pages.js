'use strict';
function drawRibbon() {
  const box = $('ribbon'); if (!box) return;
  const W = Math.max(280, box.clientWidth - (0)), H = 130, d = today(), b = dayBody(d), x = (m) => m / 1440 * W;
  const now = d < iso(new Date()) ? 1440 : nowMin(), g = [], every = W < 560 ? 6 : 3;   // after midnight that day's 24 hours are full
  for (let i = 0; i <= 24; i += every) g.push(h('line', { x1: x(i * 60), x2: x(i * 60), y1: 0, y2: 104, stroke: '#fff', 'stroke-opacity': .1 }), h('text', { x: x(i * 60), y: 124, 'text-anchor': i === 0 ? 'start' : i === 24 ? 'end' : 'middle' }, clock(i * 60).replace(/^00:00$/, i ? '24:00' : '00:00')));
  if (b.sleep) {
    const a = b.sleep.start.slice(0, 10) < d ? 0 : minuteOf(b.sleep.start.slice(11)), e = minuteOf(b.sleep.end.slice(11));
    g.push(h('rect', { x: x(a), y: 0, width: x(e - a), height: 94, rx: 10, fill: '#5f786e', 'fill-opacity': .35 }, h('title', {}, `Asleep ${b.sleep.start.slice(11)} to ${b.sleep.end.slice(11)}`)));
    if (x(e - a) > 60) g.push(h('text', { x: x(a) + 10, y: 20, class: 'lbl' }, hm(b.sleep.asleep)));
  }
  const mine = {};
  for (const [m, v] of S.body.hearts[d] || []) mine[m] = v;
  const acc = {};
  for (const k of beats) { const t = new Date(k.t); if (iso(t) === d) (acc[Math.floor((t.getHours() * 60 + t.getMinutes()) / 5) * 5] ||= []).push(k.bpm); }
  for (const m in acc) mine[m] = acc[m].reduce((p, c) => p + c) / acc[m].length;
  const pts = Object.entries(mine).map(([m, v]) => [+m, v]).sort((p, q) => p[0] - q[0]);
  if (pts.length) {
    const lo = Math.min(45, ...pts.map((p) => p[1])), hi = Math.max(120, ...pts.map((p) => p[1])), y = (v) => 90 - (v - lo) / (hi - lo) * 82;
    let path = '', last = -99;
    for (const [m, v] of pts) { path += `${m - last > 15 ? 'M' : 'L'}${x(m + 2.5).toFixed(1)} ${y(v).toFixed(1)}`; last = m; }
    g.push(h('path', { d: path, fill: 'none', stroke: '#4ade80', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
  } else g.push(h('text', { x: W / 2, y: 52, 'text-anchor': 'middle' }, S.google.connected ? 'No heart rate for today yet' : 'Your heart rate and sleep will show here'));
  g.push(h('line', { x1: x(now), x2: x(now), y1: -4, y2: 106, stroke: '#fff', 'stroke-width': 2 }), h('circle', { cx: x(now), cy: -4, r: 4, fill: '#fff' }));
  const key = (c, t) => h('span', {}, h('i', { style: `background:${c}` }), t);
  box.replaceChildren(h('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' }, g), h('div', { class: 'legend' }, key('#5f786e', 'Asleep'), key('#4ade80', 'Heart rate')));
}

async function syncNow() {
  S.sync.running = true; render();
  try { await api('/api/sync', {}); } catch (e) { toast(e.message); }
  await load(); render(); if (healthOn()) toast(S.sync.error || 'Up to date');
}

const SAYS = {
  off: 'Not listening.', searching: 'Looking for your band. In the Google Health app open Connections, then Share heart rate, and keep the band close.',
  connecting: 'Found it. Connecting…', lost: 'Lost the band. Trying again…', bluetooth_off: 'Bluetooth is off on this laptop. Turn it on and this will continue by itself.',
  no_bluetooth: 'This laptop has no Bluetooth adapter.', needs_pairing: 'Windows needs to pair with the band first. Open Windows Settings, Bluetooth and devices, Add device, then pick your band.',
  choose: 'More than one heart rate band is near. Pick yours.', error: 'The reader stopped. Trying again…',
};
function Live() {
  const on = live.state !== 'off';
  return h('div', {}, h('header', { class: 'head', style: 'margin:16px 0;align-items:center' }, h('div', {}, h('h2', {}, 'Live heart rate'), h('p', { class: 'quiet' }, 'Straight from your band to this laptop, over Bluetooth.')),
    on ? h('button', { class: 'btn soft', onclick: () => api('/api/live/stop', {}) }, 'Stop') : h('button', { class: 'btn', onclick: () => api('/api/live/start', {}) }, 'Start listening')),
  h('section', { class: 'live' }, h('div', { class: 'top' }, h('div', { class: 'bpm' }, h('span', { id: 'bpm' }, '–'), h('small', {}, 'bpm')),
    h('div', {}, h('p', { class: 'state', role: 'status' }, live.state === 'live' ? `Live from ${live.detail || 'your band'}` : SAYS[live.state] || live.detail),
      live.state === 'choose' && h('div', { class: 'pair' }, names.map((n) => h('button', { class: 'btn light', onclick: () => api('/api/live/start', { name: n }) }, n || 'Unnamed band'))),
      h('div', { class: 'stats' }, [['lo', 'Lowest'], ['avg', 'Average'], ['hi', 'Highest']].map(([i, l]) => h('div', { class: 'stat' }, h('b', { id: i }, '–'), h('span', {}, l)))))),
  h('div', { id: 'trace' })),
  h('p', { class: 'after' }, S.demo ? 'In the real app every beat is saved to a file on this laptop.' : `Every reading is saved here, one file a day you can open in Excel: ${S.folder}`));
}
function drawLive() {
  if (!$('trace')) return;
  const now = Date.now(), win = 10 * 60e3, list = beats.filter((b) => b.t > now - win), last = beats.at(-1), fresh = last && now - last.t < 15e3 && live.state === 'live';
  $('bpm').textContent = fresh ? last.bpm : '–';
  const v = list.map((b) => b.bpm);
  $('lo').textContent = v.length ? Math.min(...v) : '–'; $('hi').textContent = v.length ? Math.max(...v) : '–';
  $('avg').textContent = v.length ? Math.round(v.reduce((a, b) => a + b) / v.length) : '–';
  const W = Math.max(280, $('trace').clientWidth), lo = Math.floor(Math.min(60, ...v) / 10) * 10, hi = Math.ceil(Math.max(90, ...v) / 10) * 10, x = (t) => 30 + (t - now + win) / win * (W - 34), y = (b) => 210 - (b - lo) / (hi - lo) * 200, g = [];
  for (let b = lo; b <= hi; b += hi - lo > 60 ? 20 : 10) g.push(h('line', { x1: 30, x2: W, y1: y(b), y2: y(b), stroke: '#fff', 'stroke-opacity': .1 }), h('text', { x: 0, y: y(b) + 4 }, String(b)));
  for (const m of [10, 5, 0]) g.push(h('text', { x: x(now - m * 60e3), y: 234, 'text-anchor': m === 0 ? 'end' : m === 10 ? 'start' : 'middle' }, m ? `${m} min ago` : 'Now'));
  let path = '', prev = 0;
  for (const b of list) { path += `${b.t - prev > 10e3 ? 'M' : 'L'}${x(b.t).toFixed(1)} ${y(b.bpm).toFixed(1)}`; prev = b.t; }
  g.push(h('path', { d: path, fill: 'none', stroke: '#4ade80', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
  if (fresh) g.push(h('circle', { cx: x(last.t), cy: y(last.bpm), r: 5, fill: '#fff' }));
  $('trace').replaceChildren(h('svg', { viewBox: `0 0 ${W} 240`, role: 'img', 'aria-label': 'Heart rate, last 10 minutes' }, g));
}

// Each switch only hides, so turning it on brings all of it back.
function settingsBox() {
  const on = healthOn(), sw = (name, is, fn, id) => h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(is), 'aria-label': name, 'aria-describedby': id, onclick: () => { fn(); save(); } }, h('strong', {}, name), h('span', { class: 'state' }, is ? 'On' : 'Off'), h('i'));
  const flip = () => { S.plan.settings.health = !on; if (on && live.state !== 'off') api('/api/live/stop', {}).catch(() => {}); };   // no band is listened to behind a hidden page
  return h('section', { id: 'settings' }, h('h2', {}, 'What to show'), sw('Fitbit and health', on, flip, 'health-say'),
    h('p', { class: 'quiet', id: 'health-say', style: 'margin-bottom:10px' }, on ? 'Shows sleep, recovery, strain, heart rate, steps and the Body page. No Fitbit? Turn it off. You can still log your workouts yourself.' : `Sleep, heart rate, steps and the Body page are hidden. You can still log your workouts on Today. Turn it on if you have a Fitbit.${S.google.connected && !S.demo ? ' New Fitbit data stops arriving while this is off.' : ''}`),
    [['prayers', 'Prayers'], ['reading', 'Reading'], ['study', 'Study'], ['money', 'Money']].map(([k, t]) => sw(t, shows(k), () => { S.plan.settings[`show_${k}`] = !shows(k); })));
}
const saveSettings = (q) => { document.activeElement.blur(); S.plan.settings = { ...S.plan.settings, ...q }; save(); saving.then(load).then(render); toast('Saved'); };
const HOW = [['mwl', 'Muslim World League'], ['egypt', 'Egyptian Authority'], ['isna', 'North America (ISNA)'], ['karachi', 'Karachi']];
// Prayer times are worked out on this laptop from the place, so it needs the two numbers and never looks them up.
function placeBox() {
  const s = set(), how = h('select', { name: 'pray_method' }, HOW.map(([k, t]) => h('option', { value: k }, t))); how.value = s.pray_method;
  const n = (key, label, max) => h('label', {}, label, h('input', { name: key, type: 'number', min: -max, max, step: 'any', value: s[key] ?? '', required: true }));
  return h('section', {}, h('h2', {}, 'City for prayer times'), h('p', { class: 'quiet' }, s.lat == null ? 'No times show until you fill this in.' : 'Compare the times with your mosque. They can differ by a minute or two.'),
    h('form', { onsubmit: (e) => { e.preventDefault(); const q = Object.fromEntries(new FormData(e.target)); saveSettings({ city: q.city.trim(), lat: +q.lat, lon: +q.lon, pray_method: q.pray_method }); } },
      h('div', { class: 'form' }, h('label', {}, 'City', h('input', { name: 'city', value: s.city, maxlength: 60 })), h('label', {}, 'Method', how), n('lat', 'Latitude', 90), n('lon', 'Longitude', 180)),
      h('p', { class: 'quiet', style: 'margin-bottom:12px' }, 'To find the two numbers, right-click your city in an online map. South and west are minus.'), h('button', { class: 'btn' }, 'Save')));
}

function Setup() {
  const s = set(), g = S.google, on = healthOn(), problem = on && new URLSearchParams(location.search).get('problem');
  const file = h('input', { type: 'file', accept: '.json,application/json', 'aria-label': 'Google key file', onchange: async (e) => {
    try { await api('/api/google/client', await e.target.files[0].text()); await load(); render(); toast('Key file saved on this laptop'); } catch (x) { toast(x.message); }
  } });
  const a = (href, t) => h('a', { href, target: '_blank', rel: 'noopener' }, t);
  const fitbit = g.connected ? [
    h('div', { class: 'note' }, S.sync.error ? `Connected, but the last update failed. ${S.sync.error}` : 'Your Fitbit is connected. New data arrives every 15 minutes while Pulse is open.'),
    h('div', { class: 'pair' }, h('button', { class: 'btn', disabled: S.demo, onclick: syncNow }, 'Update now'), h('button', { class: 'btn bad', disabled: S.demo, onclick: () => ask('Disconnect your Fitbit?', 'What is already saved stays. New data stops arriving.', 'Disconnect', async () => { await api('/api/google/disconnect', {}); await load(); render(); }) }, 'Disconnect')),
  ] : g.has_client ? [h('div', { class: 'note' }, 'Key file added. One step left: sign in and allow Pulse to read your data.'), h('a', { class: 'btn', href: '/connect' }, 'Sign in with Google')] : [
    h('p', { class: 'quiet' }, 'Google asks every app to have its own key. You make it once, it is free, and it only lets this laptop read your data.'),
    h('ol', { class: 'steps' },
      h('li', {}, a('https://console.cloud.google.com/projectcreate', 'Make a project'), '. Name it Pulse. Use the same Google account as your Google Health phone app.'),
      h('li', {}, a('https://console.cloud.google.com/apis/library/health.googleapis.com', 'Open Google Health API'), ' and press Enable.'),
      h('li', {}, a('https://console.cloud.google.com/auth/overview', 'Press Get started'), '. App name Pulse, your e-mail, audience External.'),
      h('li', {}, a('https://console.cloud.google.com/auth/scopes', 'Open Data Access'), ', press Add or remove scopes, search Google Health API and tick the three that end in: ', h('code', {}, 'activity_and_fitness.readonly'), ' ', h('code', {}, 'health_metrics_and_measurements.readonly'), ' ', h('code', {}, 'sleep.readonly'), '. Update, then Save.'),
      h('li', {}, a('https://console.cloud.google.com/auth/audience', 'Open Audience'), ', add your own e-mail under Test users, then press Publish app. If you leave it in Testing, Google signs you out every 7 days.'),
      h('li', {}, a('https://console.cloud.google.com/auth/clients', 'Open Clients'), ', create one, type Web application. Under Authorized redirect URIs paste ', h('code', {}, 'http://localhost:4870/oauth')),
      h('li', {}, 'Press Download JSON, then choose that file here:')), file];
  const week = h('select', { name: 'week_start' }, [[6, 'Saturday'], [0, 'Sunday'], [1, 'Monday']].map(([v, t]) => h('option', { value: v }, t))); week.value = String(s.week_start);
  const f = (key, label, type = 'number', extra = {}) => h('label', {}, label, h('input', { name: key, type, value: s[key] ?? '', ...extra }));
  const form = h('form', { onsubmit: (e) => {
    e.preventDefault(); const q = {};
    for (const [k, v] of new FormData(e.target)) q[k] = ['name', 'wake_time'].includes(k) ? v.trim() : v === '' ? null : +v;
    if (on && q.w_hrv + q.w_rhr + q.w_sleep !== 100) return toast('The three recovery weights must add up to 100.');
    purse.removeAttribute('src'); saveSettings(q);
  } }, h('div', { class: 'form' }, f('name', 'Name (optional)', 'text', { maxlength: 40 }), h('label', {}, 'Week starts on', week), on && h('label', {}, 'Wake time (optional)', h('input', { name: 'wake_time', type: 'time', value: S.plan.settings.wake_time || '' })), on && [f('sleep_goal_h', 'Sleep goal (hours)', 'number', { min: 4, max: 12, step: .25, required: true }), f('steps_goal', 'Steps goal', 'number', { min: 500, max: 100000, step: 500, required: true })], f('water_goal', 'Glasses of water', 'number', { min: 1, max: 20, required: true }), on && f('max_hr', 'Maximum heart rate', 'number', { min: 120, max: 230 })),
  on && [h('p', { class: 'quiet' }, 'Maximum heart rate: use the highest you have seen in a hard workout. A rough guess is 220 minus your age.'),
  h('h3', { style: 'margin-top:20px' }, 'What recovery is made of (adds up to 100)'), h('div', { class: 'form three' }, f('w_hrv', 'Heart rate variability', 'number', { min: 0, max: 100, required: true }), f('w_rhr', 'Resting heart rate', 'number', { min: 0, max: 100, required: true }), f('w_sleep', 'Sleep', 'number', { min: 0, max: 100, required: true }))], h('button', { class: 'btn' }, 'Save'));
  return h('div', { class: 'page' }, h('header', {}, h('div', {}, h('h1', {}, 'Me'), h('p', {}, 'Your settings, goals and reminders.'))), problem && h('div', { class: 'note bad' }, problem),
    h('div', { class: 'setup' }, settingsBox(), h('section', {}, h('h2', {}, 'You and your goals'), form), on && h('section', {}, h('h2', {}, 'Fitbit'), fitbit), shows('prayers') && placeBox(), reminderBox()));
}

