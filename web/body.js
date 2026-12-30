'use strict';
// The Body page: today in plain words, trends, and live heart rate.
let bodyTab = 'today', span = 30, CH = [];
const upTo = (n, u) => `${n} ${u}${n === 1 ? '' : 's'}`;

// Sentences worked out from your own days. Each one says how many days it stands on, and stays away when there are too few.
function insights() {
  const s = set(), d = today(), out = [], all = Object.keys(S.body.days).sort().slice(-120), nights = (L) => L.map((k) => sleepOf(k)).filter((x) => x != null);
  const wk = nights(lastDays(7)), old = nights(lastDays(30, addDays(d, -7)));
  if (wk.length >= 4 && old.length >= 10) { const g = Math.round(mean(wk) - mean(old)); out.push([`You slept ${hm(mean(wk))} a night this week`, Math.abs(g) < 10 ? 'Right at your usual.' : `${Math.abs(g)} min ${g > 0 ? 'more' : 'less'} than your usual ${hm(mean(old))}.`, `${wk.length} nights against the ${old.length} before them`]); }
  const beds = lastDays(14).map((k) => dayBody(k).sleep).filter(Boolean).map((k) => (minuteOf(k.start.slice(11)) + 720) % 1440);
  if (beds.length >= 7) { const m = mean(beds), sd = Math.sqrt(mean(beds.map((x) => (x - m) ** 2))); out.push([`You fall asleep around ${clock(Math.round(m) + 720)}`, sd > 60 ? `It moves by about ${hm(sd)} from night to night.` : `It moves by only ${Math.round(sd)} min. That is steady.`, `Last ${beds.length} nights`]); }
  const pair = all.map((k) => dayBody(k)).filter((b) => b.sleep && b.hrv != null), sh = pair.filter((b) => b.sleep.asleep < 360).map((b) => b.hrv), lo = pair.filter((b) => b.sleep.asleep >= 450).map((b) => b.hrv);
  if (sh.length >= 5 && lo.length >= 5) { const g = Math.round(mean(lo) - mean(sh)); out.push([Math.abs(g) < 3 ? 'Short nights do not show in your heart rate variability' : `Heart rate variability is ${Math.abs(g)} ms ${g > 0 ? 'higher' : 'lower'} after long nights`, `${Math.round(mean(lo))} ms on nights over 7h 30m, ${Math.round(mean(sh))} ms on nights under 6h.`, `${lo.length} long nights, ${sh.length} short ones`]); }
  const played = [], rest = []; for (const k of all) { const n = sleepOf(addDays(k, 1)); if (n != null && k < d) (trained(k).includes('football') ? played : rest).push(n); }
  if (played.length >= 6 && rest.length >= 10) { const g = Math.round(mean(played) - mean(rest)); out.push([Math.abs(g) < 10 ? 'Football days do not change your sleep' : `You sleep ${Math.abs(g)} min ${g > 0 ? 'more' : 'less'} after football`, `${hm(mean(played))} after a match, ${hm(mean(rest))} after other days.`, `${played.length} football days, ${rest.length} other days`]); }
  const m30 = lastDays(30), n = Object.fromEntries(KINDS.map(([k]) => [k, m30.filter((x) => trained(x).includes(k)).length])), tot = n.run + n.football + n.strength, per = Math.round(tot / 30 * 70) / 10;
  if (tot) out.push([`${tot} workouts in 30 days`, `Football ${n.football}, gym ${n.strength}, runs ${n.run}. About ${per} a week, and your goal is ${s.workouts_week || S.plan.settings.workouts_week || 3}.`, 'Each kind counts once a day']);
  return out;
}

const STAGE = [['Deep', 'deep', '#bda4f7'], ['REM', 'rem', '#62d2e2'], ['Light', 'light', '#a3b6ad'], ['Awake', 'awake', '#f2b766']];
function bodyNow() {
  const d = today(), b = dayBody(d), s = set(), k = b.sleep, says = insights(), usual = (f) => mean(lastDays(s.baseline_days, addDays(d, -1)).map((x) => dayBody(x)[f]).filter((x) => x != null)), fact = (t, v, u) => h('div', {}, h('b', {}, v == null ? '–' : `${v}${u || ''}`), h('span', {}, t)), r1 = (x) => x == null ? null : Math.round(x);
  return [h('div', { class: 'cols two same' },
    card('moon', 'Last night', k && h('span', { class: 'go quiet' }, `${k.start.slice(11)} to ${k.end.slice(11)}`), k ? [h('p', { class: 'big' }, hm(k.asleep), h('small', {}, k.asleep >= s.sleep_goal_h * 60 ? `goal of ${s.sleep_goal_h}h reached` : `${hm(s.sleep_goal_h * 60 - k.asleep)} under your goal`)), h('div', { class: 'stages', 'aria-hidden': 'true' }, STAGE.map(([, f, c]) => k[f] > 0 && h('i', { style: `--c:${c};flex:${k[f]}` }))), h('div', { class: 'facts', style: 'margin-top:14px;grid-template-columns:repeat(4,1fr)' }, STAGE.map(([t, f, c]) => h('div', {}, h('b', {}, hm(k[f])), h('span', {}, h('i', { class: 'dot', style: `--c:${c}` }), t))))] : h('p', { class: 'empty' }, 'Last night has not arrived yet.')),
    card('heart', 'Recovery', h('span', { class: 'go quiet' }, '50 is your usual'), h('p', { class: 'big' }, b.recovery ?? '–', h('small', {}, b.recovery == null ? b.recovery_note : recWord(b.recovery).toLowerCase())), h('div', { class: 'track' }, h('i', { style: `width:${b.recovery || 0}%` })), h('div', { class: 'facts', style: 'grid-template-columns:repeat(3,1fr)' }, fact(`HRV, usual ${r1(usual('hrv')) ?? '–'}`, r1(b.hrv), ' ms'), fact(`Resting heart, usual ${r1(usual('rhr')) ?? '–'}`, r1(b.rhr), ' bpm'), fact('Sleep score', b.sleep_score), fact('Strain today', b.strain), fact('Breaths a minute', b.resp), b.spo2 != null && fact('Blood oxygen', b.spo2, '%')))),
  h('section', { class: 'ribbon', style: 'margin-top:16px' }, h('div', { class: 'head', style: 'margin-bottom:16px' }, h('h2', {}, 'Your 24 hours'), h('span', { class: 'quiet' }, `${(stepsOf(d) || 0).toLocaleString('en')} steps so far`)), h('div', { id: 'ribbon' })),
  says.length > 0 && h('div', { style: 'margin-top:16px' }, card('star', 'What your data says', null, h('div', { class: 'says' }, says.map(([a, t, n]) => h('div', {}, h('strong', {}, a), t, h('small', {}, n)))))),
  h('details', { style: 'margin-top:8px' }, h('summary', {}, 'How the scores are made'), h('p', {}, `Recovery compares today with your own last ${s.baseline_days} days. It is ${s.w_hrv}% heart rate variability, ${s.w_rhr}% resting heart rate and ${s.w_sleep}% sleep.`), h('p', {}, `Sleep score is 70% how much of ${s.sleep_goal_h} hours you slept and 30% how little you were awake in bed.`), h('p', {}, s.max_hr ? `Strain gives each minute 1 to 5 points, starting at half of your maximum heart rate (${s.max_hr}), then fits the day on a 0 to 100 scale.` : 'Strain needs your maximum heart rate. Add it on the Me page.'), h('p', { class: 'quiet' }, 'Home-made fitness estimates, not medical advice. You can change them on the Me page.'))];
}

// ---- trends ----
function series(key) {
  const big = span > 90 ? 7 : span > 30 ? 3 : 1, N = Math.ceil(span / big), days = [...Array(N).keys()].map((i) => addDays(today(), (i - N + 1) * big));
  return { big, days, vals: days.map((d) => { const v = [...Array(big).keys()].map((k) => key(addDays(d, -k))).filter((x) => x != null); return v.length ? mean(v) : null; }) };
}
function chart(title, note, spec) {
  const q = { ...spec, ...(spec.weeks ? {} : series(spec.key)) }, real = lastDays(span).map((d) => spec.key?.(d)).filter((x) => x != null), i = CH.push(q) - 1;
  return h('figure', { class: 'chart', style: spec.full && 'grid-column:1/-1' }, h('div', { class: 'head' }, h('h2', {}, title), spec.key && h('b', { class: 'num' }, real.length ? `${spec.fmt(mean(real))} average` : '–')), h('p', { class: 'quiet' }, note), spec.legend, h('div', { class: 'plot', 'data-chart': i }));
}
function drawCharts() {
  for (const box of main.querySelectorAll('[data-chart]')) {
    const q = CH[box.dataset.chart], W = box.clientWidth, H = 190, L = 44, B = 164, g = [], tip = h('div', { class: 'tip', hidden: true }), n = q.vals.length, real = q.vals.flatMap((v) => v == null ? [] : Array.isArray(v) ? v.reduce((a, b) => a + b, 0) : v);
    if (real.length < 2 || !W) { box.replaceChildren(h('p', { class: 'empty' }, 'Not enough days yet.')); continue; }
    const bar = q.kind === 'bar'; let lo = bar ? 0 : Math.min(...real), hi = Math.max(...real, q.goal || 0); const step = [1, 2, 5, 10, 20, 50, 60, 120, 240, 500, 1000, 2000, 5000, 10000].find((x) => (hi - lo) / x <= 4 && (!q.mins || x >= 60)) || 20000; lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step; if (hi === lo) hi += step;
    const y = (v) => B - (v - lo) / (hi - lo) * (B - 8), w = (W - L) / n, x = (i) => L + w * (i + .5), bw = Math.min(24, Math.max(2, w - 2));
    for (let v = lo; v <= hi; v += step) g.push(h('line', { x1: L, x2: W, y1: y(v), y2: y(v), stroke: '#fff', 'stroke-opacity': v === lo ? .25 : .07 }), h('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, q.mins ? `${v / 60}h` : v >= 1000 ? `${v / 1000}k` : String(v)));
    if (bar) q.vals.forEach((v, i) => { let base = 0; (Array.isArray(v) ? v : [v]).forEach((k, j) => { if (!k) return; const hh = Math.max(1, y(base) - y(base + k) - (base ? 2 : 0)); g.push(h('rect', { x: x(i) - bw / 2, y: y(base + k), width: bw, height: hh, rx: Math.min(4, bw / 3), fill: q.colours ? q.colours[j] : 'var(--mark)', 'fill-opacity': q.goal && !q.colours && k < q.goal ? .45 : 1 })); base += k; }); });
    else { let p = '', gap = true; q.vals.forEach((v, i) => { if (v == null) { gap = true; return; } p += `${gap ? 'M' : 'L'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; if (gap && q.vals[i + 1] == null) g.push(h('circle', { cx: x(i), cy: y(v), r: 2.5, fill: 'var(--mark)' })); gap = false; }); g.push(h('path', { d: p, fill: 'none', stroke: 'var(--mark)', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' })); const i = q.vals.findLastIndex((v) => v != null); g.push(h('circle', { cx: x(i), cy: y(q.vals[i]), r: 5, fill: 'var(--mark)', stroke: 'var(--panel)', 'stroke-width': 2 })); }
    if (q.goal) g.push(h('line', { x1: L, x2: W, y1: y(q.goal), y2: y(q.goal), stroke: '#fff', 'stroke-opacity': .7, 'stroke-dasharray': '4 4' }));
    const day = (d) => niceDate(d, { day: 'numeric', month: 'short', ...(span > 365 && { year: 'numeric' }) }); g.push(h('text', { x: L, y: 184 }, day(q.days[0])), h('text', { x: W, y: 184, 'text-anchor': 'end' }, q.weeks ? 'This week' : 'Today'));
    const cross = h('line', { y1: 4, y2: B, stroke: '#fff', 'stroke-opacity': 0 }); g.push(cross);
    const svg = h('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' }, g); box.replaceChildren(svg, tip);
    box.onpointermove = (e) => { const i = Math.max(0, Math.min(n - 1, Math.floor((e.clientX - box.getBoundingClientRect().left - L) / w))), v = q.vals[i]; cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('stroke-opacity', .35); tip.hidden = false; tip.style.left = `${Math.max(90, Math.min(W - 90, x(i)))}px`; tip.textContent = `${q.weeks ? 'Week of ' : q.big > 1 ? `${q.big} days to ` : ''}${day(q.days[i])}: ${v == null ? 'no data' : q.say ? q.say(v) : q.fmt(v)}`; };
    box.onpointerleave = () => { tip.hidden = true; cross.setAttribute('stroke-opacity', 0); };
  }
}
function trends() {
  const s = set(), n0 = (u) => (v) => `${Math.round(v)}${u}`, steps = (v) => Math.round(v).toLocaleString('en'), W = Math.min(52, Math.max(8, Math.ceil(span / 7))), weeks = [...Array(W).keys()].map((i) => weekOf(addDays(today(), (i - W + 1) * 7))), cl = HUE.slice(0, 3), say = (v) => KINDS.map(([, t], i) => v[i] && `${t} ${v[i]}`).filter(Boolean).join(', ') || 'none';
  const big = span > 30 ? ` Each point is ${span > 90 ? 7 : 3} days.` : '', rows = lastDays(span).reverse().filter((d) => S.body.days[d]);
  return [h('div', { class: 'pair', style: 'margin-top:16px' }, [[30, '30 days'], [90, '3 months'], [365, '1 year'], [1095, '3 years']].map(([v, t]) => pill(t, () => { span = v; render(); }, { 'aria-pressed': String(span === v) })), h('span', { class: 'quiet' }, `${upTo(Object.keys(S.body.days).length, 'day')} saved`)),
    h('div', { class: 'cols two' }, chart('Workouts', 'Per week, each kind once a day. The dashed line is your goal.', { full: true, kind: 'bar', weeks: true, goal: S.plan.settings.workouts_week || 3, days: weeks.map((w) => w[0]), vals: weeks.map((w) => KINDS.map(([k]) => w.filter((d) => trained(d).includes(k)).length)), colours: cl, say, legend: h('div', { class: 'legend', style: 'margin-top:8px' }, KINDS.map(([, t], i) => h('span', {}, h('i', { style: `background:${cl[i]}` }), t))) }),
      chart('Sleep', `Bright bars reached your goal, the dashed line.${big}`, { kind: 'bar', mins: true, key: sleepOf, goal: s.sleep_goal_h * 60, fmt: hm }), chart('Steps', `Bright bars reached your goal, the dashed line.${big}`, { kind: 'bar', key: stepsOf, goal: s.steps_goal, fmt: steps }),
      chart('Recovery', `50 is your usual.${big}`, { key: (d) => dayBody(d).recovery, fmt: n0('') }), chart('Resting heart rate', `Lower is usually fitter.${big}`, { key: (d) => dayBody(d).rhr, fmt: n0(' bpm') }), chart('Heart rate variability', `Compare it only with yourself.${big}`, { key: (d) => dayBody(d).hrv, fmt: n0(' ms') }), chart('Strain', `Needs detailed heart rate, so older days are empty.${big}`, { kind: 'bar', key: (d) => dayBody(d).strain, fmt: n0('') })),
    h('details', {}, h('summary', {}, 'Show the numbers'), h('div', { class: 'scroll card', style: 'padding:0 8px' }, h('table', {}, h('thead', {}, h('tr', {}, ['Day', 'Sleep', 'Steps', 'Recovery', 'Resting', 'HRV', 'Workouts'].map((t) => h('th', {}, t)))), h('tbody', {}, rows.map((d) => { const b = dayBody(d), v = (x) => x == null ? '–' : String(x); return h('tr', {}, h('td', {}, niceDate(d)), h('td', {}, hm(sleepOf(d))), h('td', {}, v(b.steps?.toLocaleString('en'))), h('td', {}, v(b.recovery)), h('td', {}, v(b.rhr)), h('td', {}, v(b.hrv)), h('td', {}, trained(d).map((k) => KINDS.find((q) => q[0] === k)[1]).join(', ') || '–')); })))))];
}

function Body() {
  CH = [];
  const tab = (v, t) => h('button', { 'aria-pressed': String(bodyTab === v), onclick: () => { bodyTab = v; render(); } }, t), none = !S.google.connected && !Object.keys(S.body.days).length;
  return h('div', { class: 'page' }, h('header', { style: 'margin-bottom:12px' }, h('div', {}, h('h1', {}, 'Body'), h('p', {}, S.sync.running ? (S.sync.history ? 'Loading your whole Fitbit history. This can take a few minutes…' : 'Getting the latest from Google…') : S.sync.error || (S.body.synced_at ? `From your Fitbit, updated ${new Date(S.body.synced_at).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}` : 'From your Fitbit'))), none ? h('a', { class: 'btn', href: '#setup' }, 'Connect your Fitbit') : h('button', { class: 'btn soft', disabled: S.demo || S.sync.running, onclick: syncNow }, 'Update now')),
    S.body.problems.length > 0 && h('div', { class: 'note bad' }, `Some data did not arrive. ${S.body.problems.join(' ')}`),
    h('div', { class: 'tabs', role: 'group', 'aria-label': 'Body pages' }, tab('today', 'Today'), tab('trends', 'Trends'), tab('live', 'Live')), bodyTab === 'live' ? Live() : none ? h('p', { class: 'empty' }, 'Sleep, recovery and strain show here once your Fitbit is connected.') : bodyTab === 'trends' ? trends() : bodyNow());
}
