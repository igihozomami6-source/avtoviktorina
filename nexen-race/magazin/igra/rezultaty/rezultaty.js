// Открытая страница результатов: общая таблица по трассе и карточки игроков по нику. Адрес с ником можно переслать.
const TRACKS = { elbrus: 'Эльбрус', arh: 'Архангельск', ring: 'Кольцо' }, CARS = { sobol: 'Соболь', gazel: 'ГАЗель', niva: 'Нива', vesta: 'Веста' };
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null)); return n; };
const time = ms => { const c = Math.floor(ms / 10); return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')},${String(c % 100).padStart(2, '0')}`; };
const call = async (a, body) => { try { const r = await fetch('/igra/turnir/api.php?a=' + a, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json', 'X-Turnir': '1' }, body: JSON.stringify(body) }); return await r.json(); } catch { return { ok: false, text: 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз' }; } };
const head = first => el('thead', {}, el('tr', {}, ...first.map(t => el('th', { scope: 'col' }, t)), ...Object.values(CARS).map(t => el('th', { scope: 'col' }, t))));
const cells = best => { const top = Math.min(...Object.values(best)); return Object.entries(CARS).map(([k, t]) => { const d = el('td', { className: best[k] ? best[k] === top ? 'luch' : '' : 'net' }, best[k] ? time(best[k]) : '–'); d.dataset.c = t; return d; }); };
const fail = (box, r, again) => box.replaceChildren(el('p', {}, r.text), el('button', { type: 'button', onclick: again }, 'Повторить'));

let track = 'elbrus', seq = 0;
async function table(t) {
  track = t; const my = ++seq, box = $('tablica');
  for (const b of document.querySelectorAll('[data-t]')) b.setAttribute('aria-pressed', String(b.dataset.t === t));
  box.setAttribute('aria-busy', 'true'); const r = await call('stats', { track: t }); if (my !== seq) return; box.removeAttribute('aria-busy');
  if (!r.ok) return fail(box, r, () => table(t));
  if (!r.rows.length) return box.replaceChildren(el('p', {}, `На трассе «${TRACKS[t]}» ещё никто не доехал. Первое место свободно.`));
  box.replaceChildren(el('table', {}, head(['Место', 'Игрок']), el('tbody', {}, ...r.rows.map(x => el('tr', {}, el('td', { className: 'm' }, String(x.place)), el('td', { className: 'n' }, el('button', { type: 'button', className: 'nk', onclick: () => go(x.nick) }, x.nick)), ...cells(x.best))))),
    r.total > r.rows.length ? el('p', {}, `Показаны первые ${r.rows.length} из ${r.total}. Остальных можно найти по нику.`) : null ?? '');
}
let fseq = 0;
async function find(nick) {
  const my = ++fseq, box = $('igroki'); $('nik').value = nick; box.hidden = !nick; $('obshaya').hidden = !!nick; if (!nick) { box.replaceChildren(); return; }
  box.replaceChildren(el('p', {}, 'Ищем')); const r = await call('find', { nick }); if (my !== fseq) return;
  if (!r.ok) return fail(box, r, () => find(nick));
  const all = el('button', { type: 'button', onclick: () => go('') }, 'Показать общую таблицу');
  if (!r.rows.length) return box.replaceChildren(el('p', {}, `Игрока с ником «${nick}» нет в результатах. Проверьте ник или введите его часть.`), all);
  // точное совпадение показываем одно, иначе всех похожих
  const same = r.rows.filter(p => p.nick.toLowerCase() === nick.toLowerCase());
  box.replaceChildren(...(same.length ? same : r.rows).map(p => el('article', { className: 'igrok' }, el('h2', {}, p.nick), el('table', {}, head(['Трасса']), el('tbody', {}, ...Object.entries(TRACKS).map(([k, t]) => { const x = p.tracks[k]; return el('tr', {}, el('td', { className: 'n' }, t + ' ', el('span', {}, x ? `${x.place} место, заездов: ${x.runs}` : 'ещё не ездил')), ...(x ? cells(x.best) : cells({}))); }))))), all);
}
const here = () => new URLSearchParams(location.search).get('nik')?.trim().slice(0, 16) ?? '';
function go(nick) { if (nick !== here()) history.pushState(null, '', nick ? '?nik=' + encodeURIComponent(nick) : location.pathname); find(nick); scrollTo({ top: 0 }); }
$('poisk').addEventListener('submit', e => { e.preventDefault(); go($('nik').value.trim()); });
$('nik').addEventListener('input', () => { if (!$('nik').value) go(''); });
for (const b of document.querySelectorAll('[data-t]')) b.addEventListener('click', () => table(b.dataset.t));
addEventListener('popstate', () => find(here()));
table(track); if (here()) find(here());
