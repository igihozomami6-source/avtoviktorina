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
  let run = null;
  const act = {
    me: () => yes({ user: usr() }),
    register(b) { const p = norm(b.phone); let n = (b.nick ?? '').trim(); if (s.users[p]) return no('taken', 'Этот номер уже зарегистрирован. Войдите с паролем'); if (n) { const e = bad(n); if (e) return no('nick', e); if (taken(n)) return no('nick', 'Этот ник уже занят, придумайте другой'); } else do n = ['Помор', 'Гонщик', 'Штурман', 'Полярник', 'Вираж'][Math.random() * 5 | 0] + '-' + (100 + Math.random() * 900 | 0); while (taken(n)); s.users[p] = { nick: n }; s.now = p; save(); return yes({ user: usr() }); },
    login(b) { const p = norm(b.phone); if (!s.users[p]) return no('login', 'Телефон или пароль не подходят'); s.now = p; save(); return yes({ user: usr() }); },
    logout() { s.now = null; save(); return yes({ user: null }); },
    nick(b) { if (!s.now) return no('auth', 'Сначала войдите'); const n = b.nick.trim(), e = bad(n); if (e) return no('nick', e); if (taken(n, s.now)) return no('nick', 'Этот ник уже занят, придумайте другой'); s.users[s.now].nick = n; save(); return yes({ user: usr() }); },
    start(b) { if (!s.now) return no('auth', 'Сначала войдите'); run = b; return yes({ run: 'demo' }); },
    mark: () => yes({}),
    finish(b) { if (!run || !s.now) return no('run', 'Заезд не найден'); const { track, car } = run, was = bests(track).find(r => r.who === s.now)?.ms ?? null, ms = Math.round(b.ms); run = null; s.runs.push({ who: s.now, track, car, ms }); s.runs = s.runs.slice(-500); save(); const l = bests(track), best = l.find(r => r.who === s.now).ms; return yes({ ms, review: false, best, place: place(l, best), record: was === null || ms < was }); },
    table(b) { const l = bests(b.track, b.car), rows = l.map(r => ({ place: place(l, r.ms), nick: s.users[r.who].nick, car: r.car, ms: r.ms, me: r.who === s.now })); return yes({ rows: rows.slice(0, 100), me: rows.find(r => r.me) ?? null, total: rows.length }); },
  };
  return { call: async (a, b) => act[a](b) };
}
