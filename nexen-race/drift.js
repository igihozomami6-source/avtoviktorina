// Монеты за дрифт: машина идёт боком быстрее 30 км/ч, каждая секунда это монета. Сколько дать, решает сервер (turnir.drift).
export function createDrift({ turnir, el, word }) {
  let sec = 0, bank = 0, off = 9, hide = 0, wait = null; const show = (t, on) => { el.textContent = t; el.classList.add('on'); el.classList.toggle('got', !!on); hide = on ? 2.4 : .7; };
  const pay = () => { const n = Math.min(50, Math.floor(bank)); if (n < 1 || !turnir.user || !turnir.shop) return null; bank -= n; return wait = Promise.resolve(turnir.drift?.(n)).then(r => { if (r?.ok && r.got > 0) show(`Дрифт +${word(r.got)}`, true); }).catch(() => {}); };
  return {
    reset() { sec = bank = 0; off = 9; hide = 0; el.classList.remove('on'); },
    // остаток перед финишем; ждём не дольше секунды
    async flush() { if (sec > .4) bank += sec; sec = 0; pay(); if (wait) await Promise.race([wait, new Promise(r => setTimeout(r, 1000))]); },
    tick(d, car, run) { const on = run && !car.lost() && Math.abs(car.slide) > .2 && car.speed > 8.4 && car.wh.filter(w => w.contact).length > 2 && car.R[4] > .7;
      if (on) { sec += d; off = 0; if (sec > .7) show(`Дрифт ${sec.toFixed(1).replace('.', ',')} с`); if (sec > 10) { bank += 10; sec -= 10; pay(); } } else if (sec > 0 && (off += d) > .45) { if (sec > .7) { bank += sec; pay(); } sec = 0; }
      if (hide > 0 && (hide -= d) <= 0) el.classList.remove('on'); }
  };
}
