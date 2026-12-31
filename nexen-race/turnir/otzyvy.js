// Монеты за честный отзыв: игрок присылает снимок экрана, организатор смотрит его и решает.
const SIDE = 1600, BYTES = 950000;
const STATE = { wait: 'Снимок на проверке', ok: 'Монеты начислены, спасибо', no: 'Снимок не подошёл, можно прислать другой' };
const coins = n => n + (n % 10 === 1 && n % 100 !== 11 ? ' монета' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? ' монеты' : ' монет');

// снимок ужимается прямо в браузере: уходит только картинка, без сведений о телефоне и месте съёмки
async function shrink(file) {
  const im = await createImageBitmap(file), k = Math.min(1, SIDE / Math.max(im.width, im.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); im.close();
  for (const q of [.82, .65, .45, .3]) { const b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (b && b.size <= BYTES) return { c, b }; }
  throw new Error('не ужать');
}
const text64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(b); });

export async function review({ call, el, sheet }) {
  const d = await sheet('tn-otz', 'Монеты за отзыв'), body = el('div', { className: 'tn-otz-list' });
  const site = it => {
    const err = el('p', { className: 'tn-err', role: 'alert' }), view = el('div', { className: 'tn-otz-view' });
    const pick = el('input', { type: 'file', accept: 'image/*', className: 'tn-file', id: 'tn-f-' + it.site }), lab = el('label', { htmlFor: pick.id, className: 'tn-pickfile' }, 'Выбрать скриншот');
    let ready = null;
    const send = el('button', { type: 'button', className: 'tn-main', hidden: true, on: { click: async () => {
      send.disabled = true; send.textContent = 'Отправляем'; err.textContent = '';
      const r = await call('review', { site: it.site, img: await text64(ready) }, { limit: 60000 });
      if (r.ok) return draw(r.items);
      send.disabled = false; send.textContent = 'Отправить на проверку'; err.textContent = r.text;
    } } }, 'Отправить на проверку');
    pick.addEventListener('change', async () => {
      const f = pick.files[0]; if (!f) return; err.textContent = '';
      try { const { c, b } = await shrink(f); ready = b; view.replaceChildren(c); send.hidden = false; lab.textContent = 'Выбрать другой'; }
      catch { ready = null; view.replaceChildren(); send.hidden = true; err.textContent = 'Эту картинку не открыть. Нужен скриншот в JPG или PNG'; }
    });
    const open = it.status !== 'ok' && it.status !== 'wait';
    return el('section', {}, el('h3', {}, it.url ? el('a', { href: it.url, target: '_blank', rel: 'noopener' }, it.name) : it.name, el('span', {}, coins(it.coins))),
      it.status ? el('p', { className: 'tn-otz-st ' + it.status }, STATE[it.status]) : null, ...(open ? [el('div', { className: 'tn-otz-in' }, pick, lab), view, err, send] : []));
  };
  const draw = items => body.replaceChildren(...items.map(site));
  d.append(el('div', { className: 'tn-top' }, el('h2', {}, 'Монеты за отзыв'), el('button', { type: 'button', className: 'tn-text', on: { click: () => d.close() } }, 'Закрыть')),
    el('p', {}, 'Напишите отзыв и пришлите его скриншот. Пишите как есть: за хороший и за плохой отзыв монет одинаково.'), body,
    el('p', { className: 'tn-hint' }, 'Снимок увидит только организатор. После проверки он удаляется. Монеты начисляются один раз за каждый сайт.'));
  const load = async () => { body.replaceChildren(el('p', { className: 'tn-hint' }, 'Загружаем')); const r = await call('reviews', {}, { tries: 2 }); if (r.ok) draw(r.items); else body.replaceChildren(el('p', { className: 'tn-err' }, r.text), el('button', { type: 'button', on: { click: load } }, 'Повторить')); };
  load(); return new Promise(ok => d.addEventListener('close', () => ok()));
}

export async function check({ call, el, sheet, todo }) {
  const d = await sheet('tn-otz tn-otz-adm', 'Проверка отзывов'), body = el('div', { className: 'tn-otz-list' }), head = el('h2', {}, 'Отзывы');
  let url = null; const free = () => { if (url) URL.revokeObjectURL(url); url = null; };
  // по одному: снимок, затем решение, следующий открывается сам
  const draw = async list => {
    free(); todo(list.length); head.textContent = list.length ? 'Отзывы: ' + list.length : 'Отзывы';
    const r = list[0]; if (!r) return body.replaceChildren(el('p', { className: 'tn-empty' }, 'Все отзывы проверены.'));
    const err = el('p', { className: 'tn-err', role: 'alert' }), pic = el('div', { className: 'tn-otz-view' }, el('p', { className: 'tn-hint' }, 'Загружаем снимок'));
    const act = (ok, t, cls) => el('button', { type: 'button', className: cls, on: { click: async () => { btns.forEach(b => { b.disabled = true; }); const a = await call('review_do', { id: r.id, ok }); if (a.ok) return draw(a.list); const l = await call('review_list'); if (l.ok && l.list[0]?.id !== r.id) return draw(l.list); btns.forEach(b => { b.disabled = false; }); err.textContent = a.text; } } }, t);
    const btns = [act(true, 'Начислить 500 монет', 'tn-main'), act(false, 'Отклонить', '')];
    body.replaceChildren(el('section', {}, el('h3', {}, r.nick, el('span', {}, { nexen: 'nexen29.ru', arhgaz: 'arhgaz.ru' }[r.site] ?? r.site)), el('p', { className: 'tn-hint' }, new Date(r.at * 1000).toLocaleString('ru-RU')),
      r.same ? el('p', { className: 'tn-err' }, 'Точно такой же снимок уже присылали') : null, pic, err, el('div', { className: 'tn-otz-btn' }, ...btns)));
    const i = await call('review_img', { id: r.id }, { tries: 2, limit: 30000 }); if (!pic.isConnected) return;
    if (!i.ok) { pic.replaceChildren(el('p', { className: 'tn-err' }, i.text)); return; }
    url = URL.createObjectURL(new Blob([Uint8Array.from(atob(i.img), c => c.charCodeAt(0))], { type: 'image/jpeg' }));
    pic.replaceChildren(el('img', { src: url, alt: 'Скриншот отзыва' }));
  };
  d.append(el('div', { className: 'tn-top' }, head, el('button', { type: 'button', className: 'tn-text', on: { click: () => d.close() } }, 'Закрыть')), body);
  d.addEventListener('close', free);
  const r = await call('review_list', {}, { tries: 2 }); if (r.ok) draw(r.list); else body.replaceChildren(el('p', { className: 'tn-err' }, r.text));
  return new Promise(ok => d.addEventListener('close', () => ok()));
}

// список игроков с телефонами: только организатору и только после пароля
const phone = p => `+7 ${p.slice(1, 4)} ${p.slice(4, 7)}-${p.slice(7, 9)}-${p.slice(9)}`;
export async function players({ call, el, sheet, TRACKS, CARS, time }) {
  const d = await sheet('tn-otz tn-otz-adm', 'Игроки и телефоны'), body = el('div', { className: 'tn-otz-list' }), keys = Object.keys(TRACKS), day = r => new Date(r.at * 1000).toLocaleDateString('ru-RU');
  const show = list => {
    // точка с запятой и метка в начале нужны, чтобы Excel сразу открыл таблицу по-русски
    const cell = v => '"' + String(v).replace(/^[-=+@](?!7 )/, "'$&").replaceAll('"', '""') + '"';
    const won = r => (r.prizes ?? []).map(p => `${TRACKS[p.track]}, ${CARS[p.car]}: приз ${p.prize}`).join('; ');
    const rows = [['Ник', 'Телефон', 'Призы', 'Регистрация', ...keys.map(k => TRACKS[k]), 'Монеты'], ...list.map(r => [r.nick, phone(r.phone), won(r), day(r), ...keys.map(k => r.best[k] ? time(r.best[k]) : ''), r.coins])];
    const save = () => { const u = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); el('a', { href: u, download: 'igroki-nexen29.csv' }).click(); setTimeout(() => URL.revokeObjectURL(u), 10000); };
    body.replaceChildren(el('button', { type: 'button', className: 'tn-main', on: { click: save } }, 'Скачать таблицу'), el('p', { className: 'tn-hint' }, 'Откроется в Excel. В файле личные номера, не пересылайте его посторонним.'),
      el('div', { className: 'tn-people' }, el('table', {}, el('thead', {}, el('tr', {}, ...rows[0].map(t => el('th', { scope: 'col' }, t)))), el('tbody', {}, ...rows.slice(1).map(r => el('tr', {}, ...r.map(t => el('td', {}, String(t)))))))));
  };
  const pass = el('input', { id: 'tn-adm', type: 'password', autocomplete: 'current-password', required: true }), err = el('p', { className: 'tn-err', role: 'alert' }), go = el('button', { type: 'submit', className: 'tn-main' }, 'Показать');
  body.append(el('form', { noValidate: true, className: 'tn-adm', on: { submit: async e => { e.preventDefault(); if (go.disabled) return; go.disabled = true; err.textContent = ''; const r = await call('players', { pass: pass.value }); go.disabled = false; if (r.ok) return show(r.list); err.textContent = r.text; pass.select(); } } },
    el('label', { htmlFor: 'tn-adm' }, 'Ваш пароль от игры'), pass, err, go));
  d.append(el('div', { className: 'tn-top' }, el('h2', {}, 'Игроки'), el('button', { type: 'button', className: 'tn-text', on: { click: () => d.close() } }, 'Закрыть')), body);
  pass.focus(); return new Promise(ok => d.addEventListener('close', () => { body.replaceChildren(); ok(); }));
}
