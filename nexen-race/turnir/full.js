// Вход, регистрация и турнирная таблица. Как подключать, написано в README.md рядом с папкой site.
const BASE = new URL('.', import.meta.url);
const TRACKS = { elbrus: 'Эльбрус', ring: 'Кольцо', arh: 'Архангельск' };
const CARS = { sobol: 'Соболь 4×4', gazel: 'ГАЗель', niva: 'Нива', vesta: 'Веста' };
// на боевом адресе демо не включается никогда: человек не должен «зарегистрироваться» в никуда
const LIVE = /(^|\.)nexen29\.ru$/.test(location.hostname);
let demo = null, user = null, known = false, shop = null;

// ---------- связь
const OFF = { ok: false, kind: 'net', text: 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз' };
const wait = ms => new Promise(r => setTimeout(r, ms));
// keepalive досылает запрос при закрытии страницы, но больше 64 КБ браузер так не отправит, а снимок отзыва больше
async function call(a, body = {}, { tries = 1, limit = 12000, stop } = {}) {
  if (demo) return keep(await demo.call(a, body));
  for (let i = 0; i < tries; i++) {
    if (i) { await wait(Math.min(700 * i, 4000)); if (stop?.()) break; }
    try {
      const r = await fetch(new URL('api.php?a=' + a, BASE), { method: 'POST', credentials: 'same-origin', keepalive: a !== 'review', headers: { 'Content-Type': 'application/json', 'X-Turnir': '1' }, body: JSON.stringify(body), signal: AbortSignal.timeout?.(limit) });
      const j = await r.json().catch(() => null);
      if (j && 'ok' in j) { if (j.kind === 'auth') setUser(null); if (j.kind !== 'server') return keep(j); continue; }
      if (!LIVE) { demo = (await import('./demo.js')).makeDemo(); return keep(await demo.call(a, body)); }
    } catch { /* сеть пропала: следующая попытка */ }
  }
  return OFF;
}
const subs = new Set(), shopSubs = new Set();
// кошелёк и детали приходят с любым ответом, где могли измениться
function keep(j) { if (j.kind === 'auth') setShop(null); else if ('shop' in j) setShop(j.shop); return j; }
function setShop(s) { if (JSON.stringify(s) === JSON.stringify(shop)) return; shop = s; shopSubs.forEach(f => { try { f(s); } catch (e) { console.error(e); } }); }
function setUser(u) { const was = JSON.stringify(user); user = u; if (was !== JSON.stringify(u)) subs.forEach(f => { try { f(u); } catch (e) { console.error(e); } }); }
async function me() { if (known) return user; const r = await call('me', {}, { tries: 2 }); if (r.ok) { known = true; setUser(r.user); } return user; }

// ---------- мелочи для экранов
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'on') for (const [e, f] of Object.entries(v)) n.addEventListener(e, f); else if (k in n && k !== 'list') n[k] = v; else n.setAttribute(k, v); } n.append(...kids.filter(k => k !== null && k !== undefined)); return n; };
export const time = ms => { const c = Math.floor(ms / 10); return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')},${String(c % 100).padStart(2, '0')}`; };
function phoneView(v) { let d = v.replace(/\D/g, ''); if (/^[78]/.test(d)) d = d.slice(1); d = d.slice(0, 10); return !d ? (/^\s*\+?[78]/.test(v) ? '+7 ' : '') : '+7 ' + d.slice(0, 3) + (d.length > 3 ? ' ' + d.slice(3, 6) : '') + (d.length > 6 ? '-' + d.slice(6, 8) : '') + (d.length > 8 ? '-' + d.slice(8) : ''); }

let cssReady;
const css = () => cssReady ??= new Promise(r => { const l = el('link', { rel: 'stylesheet', href: new URL('turnir.css', BASE).href, on: { load: r, error: r } }); document.head.append(l); });
async function sheet(cls, label) {
  await css();
  const d = el('dialog', { className: 'tn-dialog ' + cls, 'aria-label': label });
  // игра слушает клавиши и касания на всей странице: пока открыт экран, ей их не отдаём
  for (const e of ['keydown', 'keyup', 'keypress', 'pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchmove', 'touchend', 'wheel', 'contextmenu']) d.addEventListener(e, x => x.stopPropagation());
  document.body.append(d); d.showModal();
  d.addEventListener('close', () => d.remove());
  return d;
}
const demoNote = () => demo ? el('p', { className: 'tn-demo' }, 'Пробный режим: сервера ещё нет, всё хранится только в этом браузере.') : null;

// ---------- вход и регистрация
let entering = null;
function enter() { return entering ??= doEnter().finally(() => { entering = null; }); }
async function doEnter() {
  await me(); if (user) return user;
  const d = await sheet('tn-enter', 'Вход в турнир');
  // Esc и «Назад» на Android закрывают окно сами: вернуть false, иначе вход больше не откроется
  return new Promise(done => {
    d.addEventListener('close', () => done(user ?? false));
    const leave = u => { d.close(); done(u); };
    let phone = '';
    const show = (mode, note = '') => {
      const reg = mode === 'reg', err = el('p', { className: 'tn-err', role: 'alert' }, note);
      const fPhone = el('input', { id: 'tn-phone', type: 'tel', name: 'phone', inputMode: 'tel', autocomplete: 'username', placeholder: '+7 900 000-00-00', value: phone, required: true, on: { input: () => { const end = fPhone.selectionStart === fPhone.value.length; if (end && !fPhone.back) fPhone.value = phoneView(fPhone.value); phone = fPhone.value; }, keydown: e => { fPhone.back = e.key === 'Backspace'; }, blur: () => { phone = fPhone.value = phoneView(fPhone.value); } } });
      const fPass = el('input', { id: 'tn-pass', type: 'password', name: 'password', autocomplete: reg ? 'new-password' : 'current-password', required: true });
      const eye = el('button', { type: 'button', className: 'tn-eye', 'aria-pressed': 'false', on: { click: () => { const s = fPass.type === 'password'; fPass.type = s ? 'text' : 'password'; eye.textContent = s ? 'Скрыть' : 'Показать'; eye.setAttribute('aria-pressed', s); } } }, 'Показать');
      const fNick = el('input', { id: 'tn-nick', name: 'nick', autocomplete: 'off', maxLength: 16, spellcheck: false, 'aria-describedby': 'tn-nick-hint' });
      const fOk = el('input', { type: 'checkbox', id: 'tn-ok' });
      const go = el('button', { type: 'submit', className: 'tn-main' }, reg ? 'Зарегистрироваться' : 'Войти');
      const skip = el('button', { type: 'button', className: 'tn-text', hidden: true, on: { click: () => leave(null) } }, 'Ехать без таблицы');
      const bad = (text, kind) => { err.textContent = text; const f = { phone: fPhone, taken: fPhone, pass: fPass, login: fPass, nick: fNick, consent: fOk }[kind]; for (const x of [fPhone, fPass, fNick, fOk]) x.removeAttribute('aria-invalid'); if (f?.isConnected) { f.setAttribute('aria-invalid', 'true'); f.focus(); } skip.hidden = kind !== 'net' && kind !== 'server'; };
      const form = el('form', { noValidate: true, on: { submit: async e => {
        e.preventDefault(); if (go.disabled) return;
        phone = fPhone.value = phoneView(fPhone.value);
        if (phone.replace(/\D/g, '').length !== 11) return bad('Введите номер полностью: 10 цифр после +7', 'phone');
        if (reg && fPass.value.length < 8) return bad('Пароль короткий, нужно от 8 знаков', 'pass');
        if (!fPass.value) return bad('Введите пароль', 'pass');
        if (reg && !fOk.checked) return bad('Отметьте согласие, без него зарегистрировать нельзя', 'consent');
        go.disabled = true; err.textContent = ''; form.setAttribute('aria-busy', 'true');
        const r = await call(reg ? 'register' : 'login', reg ? { phone, pass: fPass.value, nick: fNick.value, consent: true } : { phone, pass: fPass.value });
        go.disabled = false; form.removeAttribute('aria-busy');
        if (r.kind === 'taken') return show('in', r.text); // номер уже набран, остаётся пароль
        if (!r.ok) return bad(r.text, r.kind);
        known = true; setUser(r.user);
        if (reg && !fNick.value.trim()) return hello();
        leave(user);
      } } },
        el('div', { className: 'tn-top' }, el('h2', {}, reg ? 'Регистрация' : 'Вход'), el('button', { type: 'button', className: 'tn-text', on: { click: () => d.close() } }, 'Закрыть')),
        demoNote(),
        el('label', { htmlFor: 'tn-phone' }, 'Телефон'), fPhone,
        el('label', { htmlFor: 'tn-pass' }, 'Пароль', reg ? el('small', {}, ' от 8 знаков') : null), el('div', { className: 'tn-pass' }, fPass, eye),
        reg ? el('label', { htmlFor: 'tn-nick' }, 'Ник для таблицы') : null, reg ? fNick : null,
        reg ? el('p', { className: 'tn-hint', id: 'tn-nick-hint' }, 'Не хотите придумывать, оставьте пустым: игра даст ник сама. Телефон в таблице не виден.') : null,
        reg ? el('div', { className: 'tn-check' }, fOk, el('label', { htmlFor: 'tn-ok' }, 'Даю ', el('a', { href: new URL('soglasie.html', BASE).href, target: '_blank', rel: 'noopener' }, 'согласие на обработку персональных данных'))) : null,
        reg ? el('p', { className: 'tn-hint' }, 'Укажите настоящий номер: по нему выдадим приз. Он остаётся у NEXEN. ', el('a', { href: new URL('politika.html', BASE).href, target: '_blank', rel: 'noopener' }, 'Политика конфиденциальности')) : null,
        err, go, skip,
        el('p', { className: 'tn-swap' }, reg ? 'Уже есть аккаунт? ' : 'Ещё нет аккаунта? ', el('button', { type: 'button', className: 'tn-text', on: { click: () => show(reg ? 'in' : 'reg') } }, reg ? 'Войти' : 'Зарегистрироваться')),
        reg ? null : el('p', { className: 'tn-hint' }, 'Забыли пароль? Новый выдаст организатор турнира.'));
      d.replaceChildren(form);
      (phone && !reg ? fPass : fPhone).focus();
    };
    const hello = () => { const b = el('button', { type: 'button', className: 'tn-main', on: { click: () => leave(user) } }, 'Поехали'); d.replaceChildren(el('div', { className: 'tn-hello' }, el('h2', {}, 'Ваш ник'), el('p', { className: 'tn-nick' }, user.nick), el('p', { className: 'tn-hint' }, 'Под ним вас увидят в таблице. Сменить можно там же.'), b)); b.focus(); };
    show('reg');
  });
}

// ---------- заезд. Запросы идут строго по очереди, игра их не ждёт
let chain = Promise.resolve(), run = null;
// обрыв связи посреди заезда не должен его губить: пробуем, пока заезд идёт, а после финиша ещё минуту
const long = my => ({ tries: 90, limit: 5000, stop: () => my.off || Date.now() > my.end });
const later = f => chain = chain.then(f, f).catch(e => { console.error(e); return OFF; });
const turnir = {
  get user() { return user; },
  get demo() { return !!demo; },
  get shop() { return shop; },
  me, enter,
  onUser(f) { subs.add(f); return () => subs.delete(f); },
  onShop(f) { shopSubs.add(f); return () => shopSubs.delete(f); },
  // кошелёк. Покупка повторно деньги не снимает, поэтому её можно пробовать ещё раз; оплату ремонта нельзя
  buy(key) { return call('buy', { key }, { tries: 3 }); },
  fit(car, set) { return call('fit', { car, set }, { tries: 3 }); },
  // монеты за занос: сколько из них дать, решает сервер
  drift(n) { const my = run; if (!my || !user) return Promise.resolve({ ok: false, kind: 'auth', text: 'Нет заезда', got: 0 }); return later(() => my.id && !my.off ? call('drift', { run: my.id, n: Math.round(n) }, { limit: 5000 }) : { ok: false, kind: 'net', text: 'Нет заезда', got: 0 }); },
  pay(n) { return call('pay', { n: Math.round(n) }); },
  async logout() { this.cancel(); const r = await call('logout'); if (r.ok) setUser(null); return r.ok; },
  start({ track, car }) { this.cancel(); const my = run = { track, car, id: null, err: null, off: false, end: Infinity }; if (!user) return; later(async () => { if (my.off) return; const r = await call('start', { track, car }, long(my)); if (r.ok) my.id = r.run; else my.err = r; }); },
  mark(i) { const my = run; if (my) later(() => my.id && call('mark', { run: my.id, i }, long(my))); },
  finish(ms) {
    const my = run; run = null;
    if (!my || !user) return Promise.resolve({ ok: false, kind: 'auth', text: 'Время не записано: вы не вошли' });
    my.end = Date.now() + 60000;
    return later(async () => {
      if (!my.id) return { ok: false, kind: my.err?.kind ?? 'net', text: my.err && my.err.kind !== 'net' ? my.err.text : 'Время не записано: на старте не было связи' };
      const r = await call('finish', { run: my.id, ms }, long(my));
      return r.ok && r.review ? { ...r, text: r.late ? 'Гонка закончилась 14 февраля, это время в таблицу не входит' : 'Время записано, его проверит организатор' } : r;
    });
  },
  // отзывы за монеты: окно игрока и окно организатора, код грузится только когда нужен
  async review() { if (!user && !await enter()) return; return (await import('./otzyvy.js')).review(kit); },
  async reviewCheck() { if (user?.admin) return (await import('./otzyvy.js')).check(kit); },
  async players() { if (user?.admin) return (await import('./otzyvy.js')).players(kit); },
  cancel() { if (run) run.off = true; run = null; },
  table,
};

// ---------- таблица
async function table(track = 'elbrus') {
  if (!known) await me();
  const d = await sheet('tn-table', 'Турнирная таблица');
  let car = '', seq = 0;
  const list = el('div', { className: 'tn-list' }), foot = el('div', { className: 'tn-foot' });
  const pick = (name, items, get, set) => { const bs = Object.entries(items).map(([k, t]) => el('button', { type: 'button', 'aria-pressed': String(get() === k), on: { click: () => { set(k); bs.forEach((b, i) => b.setAttribute('aria-pressed', String(Object.keys(items)[i] === k))); load(); } } }, t)); return el('div', { className: 'tn-pick', role: 'group', 'aria-label': name }, ...bs); };
  // приз подписан, когда он не совпадает с местом: у одного игрока не больше трёх призов, лишние переходят следующим
  const note = r => r.prize ? r.prize === r.place ? null : `${r.prize}-й приз` : r.pass ? 'уже 3 приза' : null;
  const row = r => el('tr', { className: (r.me ? 'me ' : '') + (r.prize ? 'top' : '') }, el('td', { className: 'p' }, String(r.place)), el('td', { className: 'n' }, el('span', { className: 'nk' }, r.nick), note(r) && el('span', { className: 'pz' }, note(r))), el('td', { className: 't' }, time(r.ms)));
  // 36 призовых мест: у каждой машины на каждой трассе свой зачёт и три места
  const free = (place, prize) => el('tr', { className: 'top' }, el('td', { className: 'p' }, String(place)), el('td', { className: 'n net' }, 'Свободно', place === prize ? null : el('span', { className: 'pz' }, `${prize}-й приз`)), el('td', { className: 't' }));
  const frees = (s, n) => { const w = s.top.filter(r => r.prize).length; return Array.from({ length: n - w }, (_, i) => free(s.top.length + i + 1, w + i + 1)); };
  const block = ([k, t], s, n) => el('section', {}, el('h3', {}, t), el('table', { 'aria-label': `${TRACKS[track]}, ${t}` }, el('tbody', {}, ...s.top.map(row), ...frees(s, n))), s.me && !s.top.some(r => r.me) ? el('p', { className: 'tn-ya' }, `Вы на ${s.me.place} месте: ${time(s.me.ms)}`) : null);
  const load = async () => {
    const my = ++seq; list.setAttribute('aria-busy', 'true');
    const r = await call(car ? 'table' : 'prizes', { track, car }, { tries: 2 }); if (my !== seq || !d.isConnected) return;
    list.removeAttribute('aria-busy');
    if (!r.ok) { list.replaceChildren(el('p', { className: 'tn-empty' }, r.text), el('button', { type: 'button', on: { click: load } }, 'Повторить')); return; }
    if (!car) { list.replaceChildren(el('div', { className: 'tn-prizy' }, el('p', { className: 'tn-sub' }, 'Гонка до 14 февраля включительно, итоги 15 февраля. Призовых мест 36: по три у каждой машины на каждой трассе. Одному игроку не больше трёх призов, остальные переходят следующим. ', el('a', { href: 'https://nexen29.ru/igra/pravila/', target: '_blank', rel: 'noopener' }, 'Правила и призы')), ...Object.entries(CARS).map(c => block(c, r.prizes[track][c[0]], r.places)))); list.scrollTop = 0; return; }
    const far = r.me && !r.rows.some(x => x.me);
    list.replaceChildren(r.rows.length ? el('table', {}, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Место'), el('th', { scope: 'col' }, 'Гонщик'), el('th', { scope: 'col', className: 't' }, 'Время'))), el('tbody', {}, ...r.rows.map(row)), far ? el('tfoot', {}, row(r.me)) : '') : el('p', { className: 'tn-empty' }, 'Пока никто не доехал. Первое место свободно.'));
    list.scrollTop = 0;
  };
  const drawFoot = () => {
    if (!user) return foot.replaceChildren(el('button', { type: 'button', on: { click: async () => { d.close(); if (await enter()) table(track); } } }, 'Войти или зарегистрироваться'));
    foot.replaceChildren(el('span', {}, 'Вы: ', el('b', {}, user.nick)), el('button', { type: 'button', on: { click: editNick } }, 'Сменить ник'), el('button', { type: 'button', on: { click: async () => { if (await turnir.logout()) { drawFoot(); load(); } } } }, 'Выйти'));
  };
  const editNick = () => {
    const f = el('input', { value: user.nick, maxLength: 16, autocomplete: 'off', spellcheck: false, 'aria-label': 'Новый ник' }), err = el('p', { className: 'tn-err', role: 'alert' });
    foot.replaceChildren(el('form', { noValidate: true, on: { submit: async e => { e.preventDefault(); const r = await call('nick', { nick: f.value }); if (!r.ok) { err.textContent = r.text; f.focus(); return; } setUser(r.user); drawFoot(); load(); } } }, f, el('button', { type: 'submit' }, 'Сохранить'), el('button', { type: 'button', on: { click: drawFoot } }, 'Отмена'), err));
    f.select();
  };
  const x = el('button', { type: 'button', className: 'tn-x', on: { click: () => d.close() } }, 'Закрыть');
  d.append(el('header', {}, el('h2', {}, 'Турнирная таблица'), x), demoNote() ?? '', el('div', { className: 'tn-picks' }, pick('Трасса', TRACKS, () => track, k => track = k), pick('Машина', { '': 'Призовые места', ...CARS }, () => car, k => car = k)), list, foot);
  x.focus(); drawFoot(); load();
  return new Promise(r => d.addEventListener('close', r));
}

const kit = { TRACKS, CARS, time, call, el, sheet, todo: n => { if (user?.admin) setUser({ ...user, todo: n }); } };
export { turnir };
