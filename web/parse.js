// Turns "dentist tue 4pm for 45m" into a task. No AI, just rules.
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const DAY_WORD = '(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sunday|monday|tuesday|wednesday|thursday|friday|saturday)';

function iso(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
// A new day starts at 6 am, not at midnight. The one definition of it for the page.
const DAY_STARTS = 6;
const dayOf = (t) => iso(new Date(t.getFullYear(), t.getMonth(), t.getDate() - (t.getHours() < DAY_STARTS)));
// Where a clock minute falls inside such a day: 01:00 is at its late end, after 23:00.
const dayMin = (m) => m < DAY_STARTS * 60 ? m + 1440 : m;
function addDays(date, n) {
  const [y, m, d] = date.split('-').map(Number);
  return iso(new Date(y, m - 1, d + n));
}
function dow(date) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}
function dayIndex(word) {
  return DAYS.findIndex((d) => d.startsWith(word.toLowerCase().slice(0, 3)));
}

function parseTask(text, today) {
  let s = ` ${text.trim()} `;
  const task = { title: '', date: today, time: '', mins: 30, repeat: [], done: {} };
  const take = (re, fn) => {
    const m = s.match(re);
    if (m && fn(m) !== false) s = s.replace(m[0], ' ');
    return m;
  };
  take(/\sfor\s+(\d+(?:\.\d+)?)\s*(minutes|minute|mins|min|m|hours|hour|hrs|hr|h)(?=\s)/i, (m) => {
    task.mins = Math.min(1440, Math.max(5, Math.round(+m[1] * (/^h/i.test(m[2]) ? 60 : 1))));
  });
  take(/\s(?:at\s+)?(\d{1,2})(?::([0-5]\d))?\s*(am|pm)(?=\s)/i, (m) => {
    const h = +m[1];
    if (h < 1 || h > 12) return false;
    task.time = `${String((h % 12) + (/pm/i.test(m[3]) ? 12 : 0)).padStart(2, '0')}:${m[2] || '00'}`;
  });
  if (!task.time) take(/\s(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)(?=\s)/, (m) => { task.time = `${m[1].padStart(2, '0')}:${m[2]}`; });
  take(/\severy\s+day(?=\s)/i, () => { task.repeat = [0, 1, 2, 3, 4, 5, 6]; });
  take(new RegExp(`\\severy((?:[\\s,]+(?:and\\s+)?${DAY_WORD})+)(?=\\s)`, 'i'), (m) => {
    task.repeat = [...new Set(m[1].match(new RegExp(`\\b${DAY_WORD}\\b`, 'gi')).map(dayIndex))].sort();
  });
  if (task.repeat.length) {
    while (!task.repeat.includes(dow(task.date))) task.date = addDays(task.date, 1);
  } else if (!take(/\s(?:tomorrow|tmrw)(?=\s)/i, () => { task.date = addDays(today, 1); })
    && !take(/\stoday(?=\s)/i, () => {})) {
    take(new RegExp(`\\s(?:on\\s+)?${DAY_WORD}(?=\\s)`, 'i'), (m) => {
      task.date = addDays(today, (dayIndex(m[1]) - dow(today) + 7) % 7);
    });
  }
  task.title = s.replace(/\s+/g, ' ').trim();
  if (task.title) task.title = task.title[0].toUpperCase() + task.title.slice(1);
  return task;
}

function happensOn(task, date) {
  if (!task.repeat.length) return task.date === date;
  return date >= task.date && task.repeat.includes(dow(date)) && !(task.skip || []).includes(date);
}

if (typeof module !== 'undefined') module.exports = { parseTask, happensOn, addDays, dow, iso, dayOf, dayMin };
