'use strict';
// The living parts: sparks when something gets done, numbers and bars that glide. All of it is decoration:
// with motion turned off in Windows or on the phone, the app still works.
const CALM = matchMedia('(prefers-reduced-motion: reduce)');

// ---- sparks when something gets done ----
const fxc = document.getElementById('fx'), fx2 = fxc.getContext('2d'); let sparks = [], flying = false;
function burst(x, y, n = 26, power = 1) {
  if (CALM.matches) return;
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (1.5 + Math.random() * 6) * power; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2 * power, life: 1, fade: .02 + Math.random() * .02, r: 1.5 + Math.random() * 3, c: ['#4ade80', '#ebf3ef', '#f2b766', '#62d2e2'][i % 4] }); }
  if (!flying) { flying = true; requestAnimationFrame(fly); }
}
// Draws only while something is in the air, so a page at rest costs nothing.
function fly() { drawSparks(); if (sparks.length) requestAnimationFrame(fly); else { flying = false; drawSparks(); } }
function drawSparks() {
  if (!sparks.length) { if (fxc.width > 1) fxc.width = fxc.height = 1; return; }
  if (fxc.width !== innerWidth || fxc.height !== innerHeight) { fxc.width = innerWidth; fxc.height = innerHeight; }
  fx2.clearRect(0, 0, fxc.width, fxc.height);
  sparks = sparks.filter((p) => { p.x += p.vx; p.y += p.vy; p.vy += .16; p.vx *= .97; p.life -= p.fade; if (p.life <= 0) return false; fx2.globalAlpha = p.life; fx2.fillStyle = p.c; fx2.beginPath(); fx2.arc(p.x, p.y, p.r * (.4 + p.life), 0, 7); fx2.fill(); return true; });
}
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('.tick,.pr,.log,.done'); if (!b || b.disabled || b.getAttribute('aria-pressed') === 'true') return;
  const r = b.getBoundingClientRect(); burst(e.clientX || r.x + r.width / 2, e.clientY || r.y + r.height / 2, 30);
}, true);
const party = () => { for (let i = 0; i < 5; i++) setTimeout(() => burst(innerWidth * (.2 + .15 * i), innerHeight * (.25 + .12 * (i % 2)), 46, 1.6), i * 110); };

// ---- numbers and bars glide from the old value to the new one ----
let seen = new Map();
function glide() {
  const next = new Map(), E = 'cubic-bezier(.16,1,.3,1)';
  for (const e of main.querySelectorAll('[data-m]')) {
    const k = e.dataset.m, v = +e.dataset.v, was = seen.has(k) ? seen.get(k) : 0; next.set(k, v);
    if (was === v || CALM.matches || document.hidden) continue;
    const kind = k.split(':')[0];
    if (kind === 'bar') e.animate([{ width: `${was}%` }, { width: `${v}%` }], { duration: 700, easing: E });
    if (kind === 'ring') e.animate([{ strokeDasharray: `${was} 100` }, { strokeDasharray: `${v} 100` }], { duration: 900, easing: E });
    if (kind === 'fill') e.animate([{ transform: `translateY(${v - was}px)` }, { transform: 'none' }], { duration: 900, easing: E });
    if (kind === 'num') e.animate([{ opacity: .2, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: E });
  }
  seen = next;
}
function arrive() { seen = new Map(); main.classList.remove('arrive'); void main.offsetWidth; main.classList.add('arrive'); setTimeout(() => main.classList.remove('arrive'), 900); }
