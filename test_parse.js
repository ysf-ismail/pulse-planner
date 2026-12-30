// node test_parse.js      (27 Dec 2026 is a Sunday)
const assert = require('assert');
const { parseTask, happensOn, addDays, dayOf, dayMin } = require('./web/parse.js');
const T = '2026-12-27';
const is = (text, want) => { const t = parseTask(text, T); for (const k in want) assert.deepStrictEqual(t[k], want[k], `${text} -> ${k}: ${JSON.stringify(t[k])}`); };

is('dentist tue 4pm for 45m', { title: 'Dentist', date: '2026-12-29', time: '16:00', mins: 45 });
is('call mum', { title: 'Call mum', date: T, time: '', mins: 30 });
is('call tomorrow 9:30', { title: 'Call', date: '2026-12-28', time: '09:30' });
is('gym every mon wed and fri at 6pm for 1h', { title: 'Gym', repeat: [1, 3, 5], date: '2026-12-28', time: '18:00', mins: 60 });
is('stretching every day 8am', { title: 'Stretching', repeat: [0, 1, 2, 3, 4, 5, 6], date: T, time: '08:00' });
is('lunch sunday 12pm', { date: T, time: '12:00' });
is('flight fri 12am', { date: '2027-01-01', time: '00:00' });
is('buy 3 monitors', { title: 'Buy 3 monitors', date: T });
is('wait for delivery', { title: 'Wait for delivery', mins: 30 });
is('read chapter 13pm', { title: 'Read chapter 13pm', time: '' });
is('4pm', { title: '' });
assert.strictEqual(addDays('2026-12-31', 1), '2027-01-01');
const g = parseTask('gym every mon', T);
assert(happensOn(g, '2027-01-04') && !happensOn(g, '2027-01-05') && !happensOn(g, '2026-12-21'));
g.skip = ['2027-01-04']; assert(!happensOn(g, '2027-01-04') && happensOn(g, '2027-01-11'));
// the day starts at 6 in the morning: 1 am belongs to the evening before
assert.strictEqual(dayOf(new Date(2027, 0, 1, 5, 59)), '2026-12-31');
assert.strictEqual(dayOf(new Date(2027, 0, 1, 6, 0)), '2027-01-01');
assert(dayMin(60) > dayMin(23 * 60) && dayMin(6 * 60) === 6 * 60);

// the prayer card where Isha comes after midnight (web/daily.js, run with a made-up clock and no page)
const vm = require('vm'), fs = require('fs');
const times = { fajr: '02:30', dhuhr: '13:00', asr: '17:30', maghrib: '21:00', isha: '00:04' };
function card(day, h, m, ticked) {
  class Clock extends Date { constructor(...a) { super(...(a.length ? a : [2030, 5, day, h, m])); } }
  const page = {
    Date: Clock, viewDay: null, streak: () => 0, niceDate: (d) => d, line: () => null,
    h: (tag, props, ...kids) => ({ tag, props: props || {}, kids: kids.flat(Infinity).filter(Boolean) }),
    S: { plan: { prayers: ticked ? { '2030-06-15': ticked } : {} }, prayers: Object.fromEntries([13, 14, 15, 16, 17].map((n) => [`2030-06-${n}`, times])) },
  };
  vm.createContext(page);
  for (const f of ['parse.js', 'daily.js']) vm.runInContext(fs.readFileSync(`${__dirname}/web/${f}`, 'utf8'), page);
  vm.runInContext('const minuteOf = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5); const today = () => dayOf(new Date());', page);
  const all = [], walk = (x) => { if (x && x.tag) { all.push(x); x.kids.forEach(walk); } };
  walk(vm.runInContext('prayers()', page));
  const five = all.filter((x) => /(^| )pr( |$)/.test(x.props.class));
  return {
    open: five.findIndex((x) => x.props.class.includes('open')),
    notYet: five.map((x) => Boolean(x.props.disabled)),
    status: all.find((x) => x.props.class === 'quiet').kids[0],
  };
}
let c = card(15, 15, 0);        // Dhuhr is open; Asr, Maghrib and Isha have not come
assert.deepStrictEqual([c.open, c.notYet], [1, [false, false, true, true, true]]);
assert(c.status.startsWith('Dhuhr is open'), c.status);
c = card(16, 0, 1);             // past midnight, three minutes before Isha
assert.deepStrictEqual([c.open, c.notYet], [3, [false, false, false, false, true]]);
c = card(16, 0, 5);             // Isha has come, and still belongs to the 15th
assert.deepStrictEqual([c.open, c.notYet], [4, [false, false, false, false, false]]);
// with everything that has come ticked, the card counts down to Isha, on both sides of midnight
const four = { fajr: true, dhuhr: true, asr: true, maghrib: true };
assert(card(15, 23, 0, four).status.startsWith('Isha in 1h 4m'));
assert(card(16, 0, 1, four).status.startsWith('Isha in 3m'));
console.log('parse and prayer card: all good');
