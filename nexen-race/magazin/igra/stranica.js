// Страница-хозяин. Игра живёт в изолированном окне и просит только то, что перечислено в can.
import { turnir } from './turnir/full.js';
const $ = id => document.getElementById(id), KEY = 'igra.store', LIMIT = 200000;
let win = null, store = {};
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === 'object') store = s; } catch { /* нет или испорчено */ }

const TRACK = ['elbrus', 'ring', 'arh'], CAR = ['sobol', 'gazel', 'niva', 'vesta'];
const BAD = { ok: false, kind: 'bad', text: 'Просьба не разобрана' };
const now = () => ({ user: nick(), demo: turnir.demo, shop: turnir.shop });
const nick = () => turnir.user ? { nick: turnir.user.nick } : null;
const can = {
  me: async () => { await turnir.me(); return nick(); },
  enter: async () => await turnir.enter() === false ? { closed: true } : nick(),
  logout: () => turnir.logout(),
  table: async t => { await turnir.table(TRACK.includes(t) ? t : 'elbrus'); return null; },
  review: async () => { await turnir.review(); return null; },
  start: o => { if (TRACK.includes(o?.track) && CAR.includes(o?.car)) turnir.start({ track: o.track, car: o.car }); },
  mark: i => { if (Number.isInteger(i) && i > 0 && i < 200) turnir.mark(i); },
  finish: ms => Number.isFinite(ms) && ms > 0 ? turnir.finish(ms) : { ok: false, text: 'Время не записано' },
  cancel: () => turnir.cancel(),
  // изолированное окно ничего не кэширует, поэтому картинки игры берёт эта страница, у неё кэш есть
  file: async f => { if (typeof f !== 'string' || !/^tex\/[\w-]+\.(?:jpg|png)$/.test(f)) return null; const r = await fetch('game/' + f); return r.ok ? r.blob() : null; },
  buy: k => typeof k === 'string' && k.length < 60 ? turnir.buy(k) : BAD,
  fit: (c, set) => CAR.includes(c) && set && typeof set === 'object' ? turnir.fit(c, set) : BAD,
  drift: n => Number.isInteger(n) && n >= 1 && n <= 50 ? turnir.drift(n) : BAD,
  pay: n => Number.isFinite(n) && n >= 1 ? turnir.pay(n) : BAD,
  store: (k, v) => {
    if (typeof k !== 'string' || k.length > 100 || (v !== null && typeof v !== 'string')) return;
    const next = { ...store }; if (v === null) delete next[k]; else next[k] = v;
    const text = JSON.stringify(next); if (text.length > LIMIT) return;
    store = next; try { localStorage.setItem(KEY, text); } catch { /* места нет */ }
  },
};
const say = o => win?.contentWindow.postMessage({ igra: 1, ...o }, '*');
addEventListener('message', async e => {
  const d = e.data; if (!win || e.source !== win.contentWindow || d?.igra !== 1 || !Object.hasOwn(can, d.m)) return;
  const from = win; let r = null;
  try { r = await can[d.m](...(Array.isArray(d.a) ? d.a.slice(0, 2) : [])); } catch (x) { console.error(x); }
  if (d.id && win === from) { say({ id: d.id, r: r ?? null, ...now() }); if (d.m === 'enter' || d.m === 'table') win.focus(); }
});

function who() { $('otz').hidden = $('lyudi').hidden = !turnir.user?.admin; $('otz').textContent = 'Проверить отзывы' + (turnir.user?.todo ? ': ' + turnir.user.todo : ''); $('kto').hidden = !turnir.user; $('kto').textContent = turnir.user ? 'Вы вошли как ' + turnir.user.nick : ''; }
turnir.onUser(() => { who(); say(now()); });
turnir.onShop(() => say(now()));
function open() {
  if (win) return;
  win = document.createElement('iframe'); win.id = 'okno'; win.title = 'Гонка nexen29.ru';
  win.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox');
  win.allow = 'fullscreen *; autoplay *; gamepad *; screen-wake-lock *';
  win.name = 'igra:' + JSON.stringify({ ...now(), store, files: 1 });
  win.src = 'game/index.html'; win.addEventListener('load', () => { if (!win) return; turnir.cancel(); say(now()); win.focus(); });
  document.body.append(win); document.body.classList.add('igra');
}
function shut() { if (!win) return; turnir.cancel(); win.remove(); win = null; $('nazad').hidden = true; document.body.classList.remove('igra'); $('igrat').focus(); }
// «Назад» закрывает игру только со второго раза: одно смахивание вправо часто бывает случайным
let backT = -1e9, hintT = 0;
addEventListener('popstate', () => {
  if (!win) return;
  if (performance.now() - backT < 4000) return shut();
  backT = performance.now(); history.pushState({ igra: 1 }, ''); win.focus();
  $('nazad').hidden = false; clearTimeout(hintT); hintT = setTimeout(() => { $('nazad').hidden = true; }, 3500);
});
$('igrat').addEventListener('click', async () => { await turnir.me(); if (!turnir.user && await turnir.enter() === false) return; if (win) return; history.pushState({ igra: 1 }, ''); open(); });
$('tabl').addEventListener('click', () => turnir.table());
$('otz').addEventListener('click', () => turnir.reviewCheck());
$('lyudi').addEventListener('click', () => turnir.players());
turnir.me().then(who);
