// Открытая страница результатов: 36 призовых мест (3 трассы, 4 машины, по 3 места), полные списки и карточки игроков по нику. Адрес с ником можно переслать.
const TRACKS = { elbrus: 'Эльбрус', arh: 'Архангельск', ring: 'Кольцо' }, CARS = { sobol: 'Соболь', gazel: 'ГАЗель', niva: 'Нива', vesta: 'Веста' };
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null)); return n; };
const time = ms => { const c = Math.floor(ms / 10); return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')},${String(c % 100).padStart(2, '0')}`; };
const call = async (a, body) => { try { const r = await fetch('/igra/turnir/api.php?a=' + a, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json', 'X-Turnir': '1' }, body: JSON.stringify(body) }); return await r.json(); } catch { return { ok: false, text: 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз' }; } };
const fail = (box, r, again) => box.replaceChildren(el('p', {}, r.text), el('button', { type: 'button', onclick: again }, 'Повторить'));

// ---------- призовые места и полный список каждого зачёта
// приз подписан, когда он не совпадает с местом: у одного игрока не больше трёх призов, лишние переходят следующим
const note = x => x.prize ? x.prize === x.place ? null : `${x.prize}-й приз` : x.pass ? 'уже 3 приза' : null;
const row = x => el('li', { className: x.prize ? 'priz' : '' }, el('b', {}, String(x.place)), el('span', {}, x.nick ? el('button', { type: 'button', className: 'nk', onclick: () => go(x.nick) }, x.nick) : el('span', { className: 'net' }, 'Свободно'), note(x) && el('small', {}, note(x))), el('span', { className: 't' }, x.nick ? time(x.ms) : ''));
function zachet(t, c, s, n) {
  const won = s.top.filter(x => x.prize).length, top = [...s.top, ...Array.from({ length: n - won }, (_, i) => ({ place: s.top.length + i + 1, prize: won + i + 1 }))].map(row), list = el('ol', {}, ...top), box = el('section', { className: 'zachet' }, el('h3', {}, CARS[c]), list);
  if (s.total <= s.top.length) return box;
  const more = el('button', { type: 'button', className: 'vse' }, `Показать всех: ${s.total}`), note = el('p', { className: 'malo' }); note.setAttribute('role', 'status'); more.setAttribute('aria-expanded', 'false');
  more.onclick = async () => {
    if (more.getAttribute('aria-expanded') === 'true') { list.replaceChildren(...top); more.setAttribute('aria-expanded', 'false'); more.textContent = `Показать всех: ${s.total}`; note.textContent = ''; return; }
    more.disabled = true; const r = await call('table', { track: t, car: c }); more.disabled = false;
    if (!r.ok) { note.textContent = r.text; return; }
    list.replaceChildren(...r.rows.map(row)); more.setAttribute('aria-expanded', 'true'); more.textContent = 'Только призовые места'; note.textContent = r.total > r.rows.length ? `Показаны первые ${r.rows.length} из ${r.total}. Остальных можно найти по нику.` : '';
  };
  box.append(more, note); return box;
}
async function prizes() {
  const box = $('tablica'); box.setAttribute('aria-busy', 'true'); const r = await call('prizes', {}); box.removeAttribute('aria-busy');
  if (!r.ok) return fail(box, r, prizes);
  box.replaceChildren(...Object.entries(TRACKS).map(([t, name]) => el('section', { className: 'trassa' }, el('h2', {}, name), el('div', { className: 'zachety' }, ...Object.keys(CARS).map(c => zachet(t, c, r.prizes[t][c], r.places))))));
}

// ---------- карточка игрока
const head = first => el('thead', {}, el('tr', {}, ...first.map(t => el('th', { scope: 'col' }, t)), ...Object.values(CARS).map(t => el('th', { scope: 'col' }, t))));
const cells = x => Object.entries(CARS).map(([k, t]) => { const ms = x?.best[k], pl = x?.places[k], d = el('td', { className: ms ? x.prizes[k] ? 'luch' : '' : 'net' }, ms ? el('span', {}, time(ms), el('small', {}, `${pl} место` + (x.prizes[k] ? `, ${x.prizes[k]}-й приз` : ''))) : '–'); d.dataset.c = t; return d; });
let fseq = 0;
async function find(nick) {
  const my = ++fseq, box = $('igroki'); $('nik').value = nick; box.hidden = !nick; $('obshaya').hidden = !!nick; if (!nick) { box.replaceChildren(); return; }
  box.replaceChildren(el('p', {}, 'Ищем')); const r = await call('find', { nick }); if (my !== fseq) return;
  if (!r.ok) return fail(box, r, () => find(nick));
  const all = el('button', { type: 'button', onclick: () => go('') }, 'Показать призовые места');
  if (!r.rows.length) return box.replaceChildren(el('p', {}, `Игрока с ником «${nick}» нет в результатах. Проверьте ник или введите его часть.`), all);
  // точное совпадение показываем одно, иначе всех похожих
  const same = r.rows.filter(p => p.nick.toLowerCase() === nick.toLowerCase());
  box.replaceChildren(...(same.length ? same : r.rows).map(p => el('article', { className: 'igrok' }, el('h2', {}, p.nick), el('table', {}, head(['Трасса']), el('tbody', {}, ...Object.entries(TRACKS).map(([k, t]) => { const x = p.tracks[k]; return el('tr', {}, el('td', { className: 'n' }, t + ' ', el('span', {}, x ? `заездов: ${x.runs}` : 'ещё не ездил')), ...cells(x)); }))))), all);
}
const here = () => new URLSearchParams(location.search).get('nik')?.trim().slice(0, 16) ?? '';
function go(nick) { if (nick !== here()) history.pushState(null, '', nick ? '?nik=' + encodeURIComponent(nick) : location.pathname); find(nick); scrollTo({ top: 0 }); }
$('poisk').addEventListener('submit', e => { e.preventDefault(); go($('nik').value.trim()); });
$('nik').addEventListener('input', () => { if (!$('nik').value) go(''); });
addEventListener('popstate', () => find(here()));
prizes(); if (here()) find(here());
