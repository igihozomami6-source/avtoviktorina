// Пробный режим без сервера: те же ответы, данные в localStorage этого браузера.
// Пароль не хранится и не проверяется. На nexen29.ru этот файл не загружается.
const KEY = 'turnir.demo';
export function makeDemo() {
  let s; try { s = JSON.parse(localStorage.getItem(KEY)); } catch { /* испорчено, начнём заново */ }
  s = s?.users && Array.isArray(s.runs) ? s : { users: {}, now: null, runs: [] };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* приватный режим */ } };
  const no = (kind, text) => ({ ok: false, kind, text }), yes = o => ({ ok: true, ...o }), usr = () => s.now ? { nick: s.users[s.now].nick } : null;
  const norm = p => p.replace(/\D/g, '').slice(-10), taken = (n, but) => Object.entries(s.users).some(([k, u]) => k !== but && u.nick.toLowerCase() === n.toLowerCase());
  const bad = n => n.length < 3 || n.length > 16 ? 'В нике должно быть от 3 до 16 знаков' : !/^[A-Za-zА-Яа-яЁё0-9 _.-]+$/.test(n) ? 'В нике можно буквы, цифры, пробел, точку и дефис' : null;
  const bests = (track, car) => { const m = new Map(); for (const r of s.runs) if (r.track === track && (!car || r.car === car) && !(m.get(r.who)?.ms <= r.ms)) m.set(r.who, r); return [...m.values()].sort((a, b) => a.ms - b.ms); };
  const place = (l, ms) => 1 + l.filter(r => r.ms < ms).length;
  let run = null, prices = null;
  const cost = async k => { prices ??= await fetch(new URL('../ceny.json', import.meta.url)).then(r => r.json()).then(j => j.prices ?? {}, () => ({})); return prices[k]; };
  const mine = () => { const u = s.users[s.now]; u.coins ??= 1200; u.own ??= []; u.fit ??= {}; return u; }, shop = () => { if (!s.now) return null; const { coins, own, fit } = mine(); return structuredClone({ coins, own, fit }); };
  const act = {
    me: () => yes({ user: usr() }),
    register(b) { const p = norm(b.phone); let n = (b.nick ?? '').trim(); if (s.users[p]) return no('taken', 'Пользователь с таким номером уже есть. Войдите с паролем'); if (n) { const e = bad(n); if (e) return no('nick', e); if (taken(n)) return no('nick', 'Этот ник уже занят, придумайте другой'); } else do n = ['Помор', 'Гонщик', 'Штурман', 'Полярник', 'Вираж'][Math.random() * 5 | 0] + '-' + (100 + Math.random() * 900 | 0); while (taken(n)); s.users[p] = { nick: n }; s.now = p; save(); return yes({ user: usr() }); },
    login(b) { const p = norm(b.phone); if (!s.users[p]) return no('login', 'Телефон или пароль не подходят'); s.now = p; save(); return yes({ user: usr() }); },
    logout() { s.now = null; save(); return yes({ user: null }); },
    nick(b) { if (!s.now) return no('auth', 'Сначала войдите'); const n = b.nick.trim(), e = bad(n); if (e) return no('nick', e); if (taken(n, s.now)) return no('nick', 'Этот ник уже занят, придумайте другой'); s.users[s.now].nick = n; save(); return yes({ user: usr() }); },
    async buy(b) { if (!s.now) return no('auth', 'Сначала войдите'); const u = mine(), p = await cost(b.key); if (p === undefined) return no('shop', 'Такой детали нет в магазине'); if (p && !u.own.includes(b.key)) { if (u.coins < p) return no('coins', 'Не хватает монет'); u.coins -= p; u.own.push(b.key); save(); } return yes({}); },
    async fit(b) { if (!s.now) return no('auth', 'Сначала войдите'); const u = mine(); for (const [part, id] of Object.entries(b.set)) { const k = part === 'paint' ? 'paint:' + id : `${b.car}:${part}:${id}`, p = await cost(k); if (p === undefined) return no('shop', 'Нет такой детали'); if (p && !u.own.includes(k)) return no('shop', 'Эту деталь сначала нужно купить'); } u.fit[b.car] = { ...u.fit[b.car], ...b.set }; save(); return yes({}); },
    drift(b) { if (!s.now || !run) return no('run', 'Заезд не найден'); run.drift ??= 0; const got = Math.max(0, Math.min(b.n, 150 - run.drift, Math.floor((Date.now() - run.at) / 3000) - run.drift)); run.drift += got; mine().coins += got; save(); return yes({ got }); },
    pay(b) { if (!s.now) return no('auth', 'Сначала войдите'); const u = mine(); if (u.coins < b.n) return no('coins', 'Не хватает монет'); u.coins -= b.n; save(); return yes({ paid: b.n }); },
    start(b) { if (!s.now) return no('auth', 'Сначала войдите'); run = { ...b, marks: 0, at: Date.now() }; return yes({ run: 'demo' }); },
    mark() { if (run) run.marks++; return yes({}); },
    finish(b) { if (!run || !s.now) return no('run', 'Заезд не найден'); const { track, car, marks } = run, was = bests(track, car).find(r => r.who === s.now)?.ms ?? null, ms = Math.round(b.ms); run = null; s.runs.push({ who: s.now, track, car, ms }); s.runs = s.runs.slice(-500); save(); const l = bests(track, car), best = l.find(r => r.who === s.now).ms, coins = 20 * marks + (track === 'elbrus' ? 400 : 120) + (was === null || ms < was ? 100 : 0); mine().coins += coins; save(); return yes({ coins, ms, review: false, best, place: place(l, best), record: was === null || ms < was }); },
    prizes() { const prizes = {}; for (const t of ['elbrus', 'ring', 'arh']) { prizes[t] = {}; for (const c of ['sobol', 'gazel', 'niva', 'vesta']) { const l = bests(t, c).map((r, i) => ({ place: i + 1, nick: s.users[r.who].nick, ms: r.ms, prize: i < 3 ? i + 1 : null, me: r.who === s.now })); prizes[t][c] = { top: l.slice(0, 3), me: l.find(r => r.me) ?? null, total: l.length }; } } return yes({ prizes, places: 3 }); },
    table(b) { const l = bests(b.track, b.car), rows = l.map((r, i) => ({ place: place(l, r.ms), prize: b.car && i < 3 ? i + 1 : null, nick: s.users[r.who].nick, car: r.car, ms: r.ms, me: r.who === s.now })), rest = r => b.car ? [] : ['sobol', 'gazel', 'niva', 'vesta'].filter(c => c !== r.car).map(c => bests(b.track, c).find(x => x.who === r.who)).filter(Boolean).sort((a, z) => a.ms - z.ms).map(x => ({ place: '', nick: '', car: x.car, ms: x.ms, me: x.who === s.now })); return yes({ rows: rows.slice(0, 100).flatMap((x, i) => [x, ...rest(l[i])]), me: rows.find(r => r.me) ?? null, total: rows.length }); },
  };
  return { call: async (a, b) => { if (!act[a]) return no('bad', 'В пробном режиме этого нет'); const r = await act[a](b); return r.ok ? { ...r, shop: shop() } : r; } };
}
