'use strict';
// Exams, study blocks, and which lectures and tutorials are done.
const HUE = ['#f2b766', '#bda4f7', '#62d2e2', '#f29bc0', '#8fb8ff', '#c8d970', '#ff9d7a', '#e3d3a8'];   // one colour a subject; all read on the dark green cards
const ST = () => ({ subjects: {}, blocks: [], done: {}, ...S.plan.study });
const subName = (k) => ST().subjects[k]?.name || k;
// A real exam is a subject with something to study for it (lectures or tutorials). A date with neither, like a certificate, is just a date.
const isCourse = (k) => { const s = ST().subjects[k]; return s.lectures > 0 || s.tutorials?.length > 0; };
// Courses take the colours first, so a date added between them never makes two courses share one.
const subColour = (k) => { const ks = Object.keys(ST().subjects); return HUE[[...ks.filter(isCourse), ...ks.filter((q) => !isCourse(q))].indexOf(k) % 8] || HUE[0]; };
const blocksOn = (d) => !shows('study') ? [] : ST().blocks.filter((b) => b.date === d).sort((a, b) => dayOrder(a.a) - dayOrder(b.a));
const keysOf = (b) => [...b.L.map((n) => `${b.s}:L${n}`), ...b.T.map((n) => `${b.s}:T${n}`)];
const blockOn = (b) => { const k = keysOf(b); return b.exam ? b.date < today() : k.length ? k.every((x) => ST().done[x]) : !!b.done; };
const flipKey = (k, on) => { if (on) S.plan.study.done[k] = true; else delete S.plan.study.done[k]; };
function flipBlock(b) { const on = !blockOn(b), k = keysOf(b); if (k.length) k.forEach((x) => flipKey(x, on)); else b.done = on; save(); }
const daysTo = (d) => Math.round((new Date(`${d}T12:00`) - new Date(`${today()}T12:00`)) / 864e5);
const partsOf = (k) => { const s = ST().subjects[k]; return [...[...Array(s.lectures).keys()].map((i) => `${k}:L${i + 1}`), ...s.tutorials.map((n) => `${k}:T${n}`)]; };
const doneIn = (k) => partsOf(k).filter((x) => ST().done[x]).length;

// Add a subject, or change one. Its key never changes, so what is ticked stays ticked.
function editSubject(k) {
  const x = k && ST().subjects[k], num = (v) => h('input', { type: 'number', min: 0, max: 60, value: v, required: true });
  const name = h('input', { value: x?.name || '', required: true, maxlength: 60 }), exam = h('input', { type: 'date', value: x?.exam || '', required: true }), at = h('input', { type: 'time', value: x?.at || '09:00', required: true }), L = num(x?.lectures ?? 10), T = num(x?.tutorials.length ?? 0);
  show(x ? 'Change this subject' : 'Add a subject', h('form', { onsubmit: (e) => {
    e.preventDefault(); if (!name.value.trim()) return;
    S.plan.study.subjects[k || `s${uid()}`] = { folder: '', ...x, name: name.value.trim(), exam: exam.value, at: at.value, lectures: +L.value, tutorials: x && x.tutorials.length === +T.value ? x.tutorials : [...Array(+T.value).keys()].map((i) => i + 1) };
    dialog.close(); save();
  } }, h('label', {}, 'Name', name), h('div', { class: 'form', style: 'margin:0' }, h('label', {}, 'Exam day', exam), h('label', {}, 'Exam time', at), h('label', {}, 'Lectures', L), h('label', {}, 'Tutorials', T)),
  h('div', { class: 'actions' }, x ? h('button', { class: 'btn bad', type: 'button', onclick: () => { dialog.close(); ask(`Delete “${x.name}”?`, 'Its study blocks and ticks go too.', 'Delete subject', () => {
    const st = S.plan.study; delete st.subjects[k]; st.blocks = st.blocks.filter((b) => b.s !== k); for (const q of Object.keys(st.done)) if (q.startsWith(`${k}:`)) delete st.done[q]; save();
  }); } }, 'Delete') : h('button', { class: 'btn soft', type: 'button', onclick: () => dialog.close() }, 'Cancel'), h('button', { class: 'btn' }, x ? 'Save' : 'Add'))));
}
function editBlock(b) {
  const title = h('input', { value: b.h, required: true, maxlength: 120 }), date = h('input', { type: 'date', value: b.date, required: true }), a = h('input', { type: 'time', value: b.a, required: true }), z = h('input', { type: 'time', value: b.b, required: true }), x = h('textarea', { value: b.x, maxlength: 600 });
  show(subName(b.s), h('form', { onsubmit: (e) => {
    e.preventDefault(); if (z.value <= a.value) return toast('The end has to be after the start.');
    const clash = ST().blocks.find((q) => q !== b && q.date === date.value && q.a < z.value && a.value < q.b);
    Object.assign(b, { h: title.value.trim() || b.h, date: date.value, a: a.value, b: z.value, x: x.value.trim() }); dialog.close(); save(); toast(clash ? `Saved. It overlaps “${clash.h}” at ${clash.a}.` : 'Saved');
  } }, h('label', {}, 'What', title), h('label', {}, 'Day', date), h('div', { class: 'form', style: 'margin:0' }, h('label', {}, 'From', a), h('label', {}, 'To', z)), h('label', {}, 'Details', x),
  h('div', { class: 'actions' }, h('button', { class: 'btn bad', type: 'button', onclick: () => { dialog.close(); ask(`Delete “${b.h}”?`, 'Only this block goes. Ticks on lectures and tutorials stay.', 'Delete block', () => { S.plan.study.blocks = S.plan.study.blocks.filter((q) => q !== b); save(); }); } }, 'Delete'), h('button', { class: 'btn' }, 'Save'))));
}
function addBlock() {
  const ks = Object.keys(ST().subjects), sel = h('select', {}, ks.map((k) => h('option', { value: k }, subName(k)))), title = h('input', { required: true, maxlength: 120, placeholder: 'Like: redo Tutorial 6' }), date = h('input', { type: 'date', value: today(), required: true }), a = h('input', { type: 'time', value: '20:00', required: true }), z = h('input', { type: 'time', value: '21:00', required: true });
  sel.value = ks.find((k) => daysTo(ST().subjects[k].exam) >= 0) || ks[0];
  show('Add a study block', h('form', { onsubmit: (e) => { e.preventDefault(); if (z.value <= a.value) return toast('The end has to be after the start.'); S.plan.study.blocks.push({ id: uid(), date: date.value, a: a.value, b: z.value, s: sel.value, h: title.value.trim(), x: '', L: [], T: [], exam: false, done: false }); dialog.close(); save(); } }, h('label', {}, 'Subject', sel), h('label', {}, 'What', title), h('label', {}, 'Day', date), h('div', { class: 'form', style: 'margin:0' }, h('label', {}, 'From', a), h('label', {}, 'To', z)), h('div', { class: 'actions' }, h('button', { class: 'btn soft', type: 'button', onclick: () => dialog.close() }, 'Cancel'), h('button', { class: 'btn' }, 'Add'))));
}

const blockRow = (b) => row({ t: b.a, mins: minuteOf(b.b) - minuteOf(b.a), c: subColour(b.s), title: b.h, sub: `${subName(b.s)}, ${b.exam ? `${b.a} to ${b.b}` : `until ${b.b}`}`, more: b.x, on: blockOn(b), exam: b.exam, flip: () => flipBlock(b), open: () => editBlock(b), isToday: b.date === today() });
let allDays = false, otherDates = false;
function allExams(ks) {
  const byDate = (a, b) => ST().subjects[a].exam.localeCompare(ST().subjects[b].exam), real = ks.filter(isCourse).sort(byDate), other = ks.filter((k) => !isCourse(k)).sort(byDate);
  const rows = (list) => h('ul', { class: 'list exams' }, list.map((k) => { const x = ST().subjects[k], n = daysTo(x.exam); return h('li', { class: n < 0 ? 'quiet' : '', style: `--c:${subColour(k)}` }, h('span', { style: 'flex:1;min-width:0;overflow-wrap:anywhere' }, h('i', { class: 'dot' }), x.name), h('span', { class: 'when' }, niceDate(x.exam)), h('b', { style: 'width:70px;text-align:right' }, n < 0 ? 'Past' : n ? `${n} days` : 'Today')); }));
  if (!real.length || !other.length) return card(null, 'All exams', null, rows([...real, ...other]));
  return card(null, 'All exams', null, rows(real), h('details', { class: 'later', open: otherDates, ontoggle: (e) => { otherDates = e.target.open; } }, h('summary', {}, `Other dates (${other.length})`), rows(other)));
}
function Study() {
  const st = ST(), ks = Object.keys(st.subjects), d = today();
  if (!ks.length) return h('div', { class: 'page' }, h('header', {}, h('h1', {}, 'Study')), h('section', { class: 'card' }, h('h2', {}, 'No subjects yet'), h('p', { class: 'quiet', style: 'margin:6px 0 16px' }, 'Add a subject with its exam day. Then you can plan study blocks and tick off lectures.'), h('button', { class: 'btn', onclick: () => editSubject() }, 'Add a subject')));
  const left = ks.filter((k) => st.subjects[k].exam >= d).sort((a, b) => st.subjects[a].exam.localeCompare(st.subjects[b].exam)), nx = left[0], s = nx && st.subjects[nx], parts = ks.flatMap(partsOf), done = parts.filter((k) => st.done[k]).length;
  const missed = st.blocks.filter((b) => b.date < d && !b.exam && !blockOn(b)), next = [...new Set(st.blocks.filter((b) => b.date > d).map((b) => b.date))].sort(), T = blocksOn(d);
  const group = (k) => h('section', { class: 'daygroup' }, h('header', {}, h('h2', {}, niceDate(k, { weekday: 'long', day: 'numeric', month: 'long' })), h('span', { class: 'quiet' }, k === addDays(d, 1) ? 'Tomorrow' : `In ${daysTo(k)} days`)), h('ul', { class: 'list agenda' }, blocksOn(k).map(blockRow)));
  return h('div', { class: 'page' }, h('header', {}, h('div', {}, h('h1', {}, 'Study'), h('p', {}, `${done} of ${parts.length} lectures and tutorials done.`)), h('div', { class: 'pair' }, h('button', { class: 'btn soft', onclick: () => editSubject() }, 'Add a subject'), h('button', { class: 'btn', onclick: addBlock }, 'Add a block'))),
    h('div', { class: 'cols wide' }, h('div', { class: 'stack' },
      nx ? h('section', { class: 'card exam', style: `--c:${subColour(nx)}` }, h('span', { class: 'days' }, dots(String(daysTo(s.exam)), 11)), h('div', {}, h('p', { class: 'quiet' }, `${daysTo(s.exam) === 1 ? 'day' : 'days'} to your next exam`), h('h2', {}, s.name), h('p', {}, `${niceDate(s.exam, { weekday: 'long', day: 'numeric', month: 'long' })}, ${s.at}. Check the time and room with your school.`), h('p', { class: 'quiet' }, `${doneIn(nx)} of ${partsOf(nx).length} lectures and tutorials done`)), h('div', { class: 'track' }, h('i', { style: `width:${pct(doneIn(nx), partsOf(nx).length)}%` }))) : h('section', { class: 'card' }, h('h2', {}, 'No exams left')),
      missed.length > 0 && card('flame', 'Missed', h('button', { class: 'link go', onclick: () => { missed.forEach((b) => { b.date = d; }); save(); toast('Moved. Tap each one to set its time.'); } }, 'Move all to today'), h('ul', { class: 'list agenda' }, missed.map(blockRow))),
      card('check', 'Today', h('span', { class: 'tag go' }, T.length ? `${T.filter(blockOn).length} of ${T.length} done` : 'Free'), T.length ? h('ul', { class: 'list agenda' }, T.map(blockRow)) : h('p', { class: 'empty' }, 'No study block today.')),
      next.length > 0 && h('section', { class: 'card' }, (allDays ? next : next.slice(0, 3)).map(group), next.length > 3 && h('button', { class: 'link fold', onclick: () => { allDays = !allDays; render(); } }, allDays ? 'Show only the next 3 days' : `Show all ${next.length} days`))),
      h('div', { class: 'stack' }, allExams(ks),
      card('book', 'Subjects', h('p', { class: 'go' }, 'Tap a number to tick it'), ks.map((k) => { const x = st.subjects[k], cell = (t, n) => { const id = `${k}:${t}${n}`, on = !!st.done[id]; return h('button', { 'aria-pressed': String(on), 'aria-label': `${x.name} ${t === 'L' ? 'lecture' : 'tutorial'} ${n}`, onclick: () => { flipKey(id, !on); save(); } }, String(n)); };
        return h('div', { class: 'subj', style: `--c:${subColour(k)}` }, h('div', {}, h('i', { class: 'dot' }), h('b', {}, x.name), h('span', { class: 'quiet go' }, `${doneIn(k)} of ${partsOf(k).length}`), h('button', { class: 'link', style: 'margin-left:12px', 'aria-label': `Change ${x.name}`, onclick: () => editSubject(k) }, 'Change'), x.folder && h('a', { class: 'link', style: 'margin-left:12px', href: x.folder, target: '_blank', rel: 'noopener', 'aria-label': `${x.name} files` }, 'Files')), h('div', { class: 'cells' }, x.lectures > 0 && [h('span', {}, 'Lectures'), h('div', {}, [...Array(x.lectures).keys()].map((i) => cell('L', i + 1)))], x.tutorials.length > 0 && [h('span', {}, 'Tutorials'), h('div', {}, x.tutorials.map((n) => cell('T', n)))])); })))));
}
