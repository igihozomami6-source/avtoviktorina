// Турнир: у всех машин заводская настройка, магазина и монет нет. Здесь же характер руля, газа и резины.
const FEEL = {
  sobol: { sr: 1.35, th: 2.2, g: { _: .94, mud: 1, forest: 1, moor: 1 } },
  gazel: { sr: 1.4, th: 2.3, g: { _: .95, mud: 1.25, asphalt: 1.02 } },
  niva: { sr: 1.9, th: 2.6, g: { _: .97, mud: 1.04, forest: 1.03, moor: 1.03, rock: 1.03 } },
  vesta: { sr: 2.3, th: 3, g: { _: .97, mud: 1.12, forest: .92, moor: .92, asphalt: 1.06, dirt: 1.02, gravel: 1 } }
};
const KEYS = ['mud', 'forest', 'moor', 'river', 'gravel', 'rock', 'wood', 'scree', 'dirt', 'sav', 'asphalt'];
export const cfg = (C, k) => ({ ...C, sr: FEEL[k]?.sr, th: FEEL[k]?.th, mr: C.drv === 'r' ? .32 : C.drv ? .45 : 1 }); // mr: неведущие колёса моноприводных машин легче катятся по грязи, иначе её не проехать без лебёдки;
export const grip = k => { const f = FEEL[k]?.g || {}, o = { _: f._ || 1, _roll: 0 }; for (const s of KEYS) o[s] = f[s] ?? o._; o.snow = o.ice = 1; return o; };
