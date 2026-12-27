// Рельеф, дороги, реки и поверхности. Чистый JS без графики: им пользуются и физика, и рендер.
import { buildKili, zoneAt, elbRiver } from './kili_land.js?v=25';
export let N = 1025, CELL = 0.6, SIZE = (N - 1) * CELL, HALF = SIZE / 2;
export const DN = 4096, DW = 614.4, DC = DW / DN;            // карта колеи: 15 см на ячейку
export const DMAX = 0.62, DZERO = 0.12;            // глубина = v/255*DMAX - DZERO
export const WATER = 0;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
}
export function fbm(x, y, o = 4) { let a = .5, s = 0, t = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); t += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; } return s / t; }
// Трассы. Первая - лесное кольцо, вторая проходит через деревню
export const MAPS = [
  { id: 'forest', n: 'Лесное кольцо', o: [0, 0], rx: z => 38 * Math.sin(z * .012) + 9 * Math.sin(z * .033 + 1), camp: { x: -136, z: 28, a: -1.0 }, start: 4,
    kinds: t => t < .05 ? 0 : t < .12 ? 1 : t < .17 ? 0 : t < .36 ? 2 : t < .43 ? 0 : t < .485 ? 1 : t < .54 ? 0 : t < .575 ? 4 : t < .63 ? 1 : t < .70 ? 3 : t < .80 ? 2 : t < .85 ? 0 : t < .92 ? 1 : 0,
    kindsT: t => t < .14 ? 0 : t < .4 ? 1 : t < .52 ? 0 : t < .68 ? 3 : t < .9 ? 1 : 0,
    pts: [['Чёрная топь', .1], ['Деревянный мост', 'bridge'], ['Сосновый поворот', .36], ['Моховое болото', .46], ['Бревенчатая гать', .557], ['Каменный взлёт', .665], ['Брод', 'ford'], ['Кислая низина', .885], ['Сторожка', 0]] },
  { id: 'village', n: 'Через деревню', o: [310, 170], rx: z => 40 + 20 * Math.sin(z * .013 + .6) + 7 * Math.sin(z * .031), camp: { x: 172, z: 34, a: 1.2 }, start: 4,
    village: { n: 'Большие Лужи', x: -130, z: -2, hx: 50, hz: 100, y: 5 },
    kinds: t => t < .03 ? 2 : t < .055 ? 0 : t < .078 ? 1 : t < .115 ? 2 : t < .165 ? 0 : t < .235 ? 1 : t < .30 ? 0 : t < .40 ? 2 : t < .455 ? 3 : t < .49 ? 0 : t < .55 ? 1 : t < .585 ? 4 : t < .625 ? 1 : t < .69 ? 0 : t < .79 ? 2 : t < .87 ? 1 : t < .93 ? 0 : 2,
    kindsT: t => t < .2 ? 0 : t < .45 ? 1 : t < .6 ? 0 : t < .78 ? 3 : 1,
    pts: [['Деревенская лужа', .067], ['Околица', .15], ['Тракторная колея', .205], ['Брод', 'ford'], ['Каменный склон', .44], ['Гнилое болото', .52], ['Гать', .568], ['Мост через реку', 'bridge'], ['Глиняный спуск', .83], ['Большие Лужи', 0]] },
  { id: 'arh', n: 'Архангельск, 1942', o: [0, 0], rx: () => -400, rw: () => 262, camp: { x: -900, z: 0, a: 0 }, start: 14,
    // улицы вдоль Двины: набережная x -112, проспект П. Виноградова x 20, Чумбарова-Лучинского x 100, окраина у Мхов x 185
    city: { x0: -150, x1: 207, z: 248, y: 4.2 },
    craters: [[24.5, 98, 2.7, .75], [98, -96, 2.6, .7], [103, -128, 3, .8], [70, -162.6, 2.9, .8], [40, -168.5, 2.5, .6], [-28, -161.5, 3, .85], [-60, -168, 2.4, .6], [182, -8, 2.6, .5], [-108.5, 128, 2.5, .6], [-52, 202, 2.6, .55], [118, -108, 4.6, 1.5], [60, -182, 5, 1.7], [-18, -186, 4.4, 1.4], [-4, 172, 3.6, 1.2], [132, 74, 4.2, 1.3], [-90, 160, 3.4, 1]],
    trench: [[-26, 78], [-21, 83], [-26, 88], [-21, 93], [-25, 98]],
    kindAt: (x, z) => x < -126 ? 2 : x > 164 ? (z > -52 && z < 34 ? 1 : 0) : x > 122 && z > 30 && z < 50 ? 4 : z > 30 && z < 50 ? 5 : x > 92 && x < 108 ? (z > -130 && z < -84 ? 1 : 0) : z < -150 ? (x > 4 && x < 36 ? 5 : x > 44 && x < 86 || x > -76 && x < -14 ? 1 : 0) : z > 195 ? (x > -78 && x < -28 ? 1 : 0) : z < -48 && z > -72 ? 0 : 5,
    pts: [['Театральная площадь', 16, 128], ['Почтамт', 22, 56], ['Обводная окраина', 172, 40], ['Мхи', 186, -20], ['Чумбарова-Лучинского', 100, -112], ['Сгоревшая Поморская', 52, -165], ['Интерклуб', -84, -165], ['Рынок у воды', -136, -128], ['Разлив у брёвен', -140, -104], ['Гостиный двор', -112, -14], ['Красная пристань', -112, 62], ['Лесотехнический', -46, 205], ['Проспект Виноградова', 20, 186]] }
  ,{ id: 'kili', n: 'Килиманджаро', open: true, kili: true, o: [0, 0], rx: () => -5000, rw: () => 0, camp: { x: -5000, z: 0, a: 0 }, start: 6, grid: [2049, .9], unit: 'Подъём',
    pts: [['Акациевая равнина', .055, 850], ['Водопой', 'ford'], ['Слоновья тропа', .185, 1050], ['Роща баобабов', .245], ['Ворота парка', .3, 1870], ['Туманный лес', .36], ['Хижина Мандара', .43, 2720], ['Вересковая пустошь', .49], ['Хижина Хоромбо', .555, 3720], ['Лавовые поля', .62], ['Седловина', .7, 4300], ['Приют Кибо', .77, 4720], ['Кромка снега', .82], ['Точка Гилмана', .9, 5685], ['Точка Стеллы', .95, 5756], ['Пик Ухуру', .997, 5895]] }
  // северный маршрут: поляна Эммануэля, немецкий аэродром, каменные грибы, Северный приют, скалы Ленца, Восточная вершина
  ,{ id: 'elb', n: 'Эльбрус с севера', open: true, kili: true, elb: true, o: [0, 0], rx: () => -5000, rw: () => 0, camp: { x: -5000, z: 0, a: 0 }, start: 6, grid: [2049, .9], unit: 'Подъём', lake: [398, -143, 34, .499], stones: [.434, .466],
    pts: [['Поляна Эммануэля', .03, 2560], ['Брод Кызылкол', 'ford'], ['Зелёный подъём', .165], ['Лавовые останцы', .235], ['Немецкий аэродром', .305, 2900], ['Каменные грибы', .4, 3200], ['Лунная поляна', .465, 3450], ['Ледниковое озеро', .515], ['Северный приют', .565, 3800], ['Кромка снега', .605], ['Синий лёд', .665], ['Колесо вертолёта', .735, 4400], ['Нижние скалы Ленца', .8, 4600], ['Верхние скалы Ленца', .895, 5050], ['Предвершинный взлёт', .955], ['Восточная вершина', .997, 5621]] }
  // нормальный маршрут: долина Орконес, Пласа-де-Мулас, Гнездо кондоров, Берлин, хижина Независимости, траверс, Каналета, вершина
  ,{ id: 'aco', n: 'Аконкагуа', open: true, kili: true, elb: true, aco: true, o: [0, 0], rx: () => -5000, rw: () => 0, camp: { x: -5000, z: 0, a: 0 }, start: 6, grid: [2049, .9], unit: 'Подъём', river: 1700, lake: [-455, -858, 27, .032], stones: [.338, .356],
    pts: [['Парк Аконкагуа', .012, 2950], ['Лагуна Орконес', .034], ['Брод Рио-Орконес', 'ford'], ['Конфлуэнсия', .2, 3390], ['Плайя-Анча', .275], ['Куэста-Брава', .37], ['Пласа-де-Мулас', .425, 4300], ['Поле кальгаспор', .475], ['Лагерь Канада', .53, 4900], ['Лагерь Аляска', .575, 5200], ['Гнездо кондоров', .625, 5400], ['Лагерь Берлин', .7, 5900], ['Белые скалы', .745, 6100], ['Хижина Независимости', .795, 6400], ['Траверс', .845], ['Каналета', .895, 6690], ['Гребень Гуанако', .95, 6830], ['Вершина Аконкагуа', .997, 6961]] }
  // старая дорога на вершину: перевал Шарлотт, Сноуи-Ривер, хижина Симана, перевал Роусон и виток вокруг горы
  ,{ id: 'kos', n: 'Косцюшко', open: true, kili: true, elb: true, kos: true, o: [0, 0], rx: () => -5000, rw: () => 0, camp: { x: -5000, z: 0, a: 0 }, start: 6, grid: [2049, .9], unit: 'Подъём', river: 1700, lake: [-185, 300, 40, .5], stones: [.4, .424],
    pts: [['Перевал Шарлотт', .02, 1837, 1], ['Сноуи-Ривер', 'ford', 1730], ['Снежные эвкалипты', .22], ['Гранитные валуны', .392], ['Хижина Симана', .5, 2030], ['Озеро Кутапатамба', .62], ['Перевал Роусон', .7, 2124], ['Виток вокруг вершины', .85], ['Вершина Косцюшко', .996, 2228]] }
];
export let MAP = MAPS[0], camp = MAP.camp;
export function setMap(i) { MAP = MAPS[i] || MAPS[0]; camp = MAP.camp; if (MAP.grid) { [N, CELL] = MAP.grid; SIZE = (N - 1) * CELL; HALF = SIZE / 2; } if (MAP.kili) { SURF.dirt = { n: 'Грунтовка', mu: .7, roll: .024, sink: .03, soft: .22, slipK: 10 }; SURF.rock.n = 'Вулканические камни'; SURF.river.n = 'Водопой'; } if (MAP.elb) { SURF.dirt = { n: 'Горная грунтовка', mu: .68, roll: .024, sink: .04, soft: .25, slipK: 10 }; SURF.rock.n = 'Лавовые камни'; SURF.river.n = 'Кызылкол'; SURF.sav = { n: 'Альпийский луг', mu: .6, roll: .036, sink: .04, soft: .25, slipK: 8 }; SURF.forest = { n: 'Сухой луг', mu: .63, roll: .034, sink: .03, soft: .2, slipK: 9 }; SURF.moor = { n: 'Горная тундра', mu: .62, roll: .036, sink: .03, soft: .2, slipK: 9 }; SURF.scree.n = 'Морена'; } if (MAP.aco) { SURF.dirt.n = 'Пыльная грунтовка'; SURF.rock.n = 'Каменный завал'; SURF.river.n = 'Рио-Орконес'; SURF.sav.n = 'Сухая степь'; SURF.forest.n = 'Рыжая осыпь'; SURF.moor.n = 'Красная осыпь'; SURF.scree.n = 'Серая осыпь'; } if (MAP.kos) { SURF.dirt.n = 'Старая грунтовка'; SURF.rock.n = 'Гранитные валуны'; SURF.river.n = 'Сноуи-Ривер'; SURF.sav.n = 'Луг с мятликом'; SURF.forest.n = 'Горная пустошь'; SURF.moor.n = 'Альпийские травы'; SURF.scree.n = 'Гранитная крошка'; } if (MAP.city) { SURF.rock = { n: 'Мокрый булыжник', mu: .7, roll: .014, sink: 0, soft: 0, slipK: 14 }; SURF.forest = { n: 'Дворовая земля', mu: .6, roll: .035, sink: .04, soft: .3, slipK: 8 }; SURF.wood.n = 'Мокрые доски'; } }
export const riverX = z => MAP.rx(z);
export const riverW = z => MAP.rw ? MAP.rw(z) : 10.5 + 2.5 * Math.sin(z * .021 + 2);
// 1 внутри деревни, плавно до 0 за околицей
// вода в пределах русла: у реки с двумя берегами по расстоянию до середины, у Двины по берегу
export const inRiver = (x, z, m) => MAP.elb ? Math.abs(x - FORD.x) < (MAP.river || 470) && Math.abs(z - elbRiver(x)) < 44 : MAP.kili ? Math.abs(x - FORD.x) < 90 && Math.abs(z - FORD.z) < 90 : MAP.city ? x < -118 : Math.abs(x - riverX(z)) < m;
export const openAt = (x, z, w = 14) => { const c = MAP.city; if (c) return smooth(w, 0, Math.max(x - c.x1, Math.abs(z) - c.z)); const v = MAP.village; return v ? smooth(w, 0, Math.max(Math.abs(x - v.x) - v.hx, Math.abs(z - v.z) - v.hz)) : 0; };

// Участки: s0..s1 - доля кольца, вид покрытия
MAPS[0].loop = [[-150, 40], [-176, -10], [-192, -66], [-146, -122], [-78, -142], [-20, -136], [30, -134], [92, -142], [160, -172], [212, -112], [186, -30], [212, 56], [172, 136], [104, 168], [48, 160], [-4, 158], [-62, 150], [-122, 192], [-198, 172], [-216, 100]];
MAPS[0].trail = [[-184, -40], [-128, -36], [-100, 10], [-112, 62], [-84, 112], [-62, 150]];
MAPS[1].loop = [[-130, -92], [-131, -40], [-127, 20], [-130, 88], [-158, 140], [-122, 196], [-60, 206], [-10, 168], [44, 158], [96, 176], [158, 206], [214, 168], [206, 108], [160, 78], [132, 26], [178, -14], [224, -58], [204, -124], [150, -150], [96, -126], [40, -118], [-16, -120], [-52, -160], [-92, -206], [-150, -202], [-168, -152]];
MAPS[1].trail = [[-128, 8], [-166, 6], [-204, 28], [-230, 74], [-222, 124], [-192, 150], [-157, 142]];
MAPS[2].loop = [[20, 194], [20, 160], [20, 110], [20, 64], [27, 47], [44, 40], [90, 40], [130, 40], [164, 40], [180, 32], [186, 12], [184, -16], [187, -42], [175, -57], [150, -60], [116, -60], [103, -67], [100, -84], [101, -115], [100, -148], [92, -162], [74, -166], [30, -165], [-20, -166], [-70, -165], [-100, -164], [-116, -159], [-130, -146], [-137, -128], [-141, -106], [-137, -84], [-127, -68], [-115, -54], [-112, -36], [-112, 10], [-112, 62], [-112, 120], [-112, 180], [-106, 199], [-90, 205], [-46, 206], [0, 205], [14, 203]];
MAPS[2].trail = [[-108, 62], [-116, 62], [-127, 62]];
// остальные улицы: [точки, вид покрытия]
MAPS[2].streets = [[[[20, 44], [20, -20], [20, -90], [20, -165], [20, -246]], 5], [[[20, 194], [20, 246]], 5], [[[24, 40], [-40, 40], [-112, 40]], 5], [[[-112, -54], [-112, -110], [-112, -160]], 0], [[[116, -60], [60, -60], [20, -60]], 0], [[[20, -60], [-50, -60], [-110, -60]], 0], [[[100, 44], [100, 120], [100, 205], [26, 205]], 0], [[[100, 34], [100, -10], [100, -60]], 0], [[[100, -164], [100, -246]], 0], [[[-112, -165], [-112, -246]], 0], [[[-112, 190], [-112, 246]], 0], [[[8, 72], [-10, 72], [-32, 80], [-32, 172], [-10, 182], [8, 182]], 2]];
MAPS[3].loop = [[-770, -800], [-660, -838], [-540, -826], [-420, -752], [-300, -690], [-170, -704], [-60, -778], [70, -828], [220, -812], [340, -742], [470, -716], [600, -752], [720, -730], [786, -640], [752, -548], [640, -506], [520, -540], [400, -592], [270, -586], [140, -530], [0, -500], [-140, -478], [-280, -500], [-420, -556], [-580, -560], [-720, -520], [-790, -430], [-752, -345], [-640, -318], [-520, -350], [-390, -372], [-250, -335], [-110, -306], [40, -334], [190, -368], [340, -340], [480, -300], [620, -318], [740, -290], [792, -205], [740, -122], [620, -100], [490, -134], [350, -140], [210, -98], [70, -70], [-80, -104], [-230, -120], [-380, -78], [-530, -68], [-660, -84], [-752, -30], [-752, 62], [-660, 118], [-530, 108], [-400, 128], [-270, 164], [-130, 146], [10, 128], [150, 160], [290, 186], [430, 164], [560, 180], [640, 252], [596, 336], [480, 352], [360, 326], [230, 330], [100, 366], [-40, 356], [-170, 336], [-290, 372], [-312, 456], [-220, 510], [-100, 492], [30, 482], [150, 516], [196, 590], [130, 648], [30, 662]].map(([x, z]) => [Math.round(x * .81), z]);
MAPS[4].loop = [[-440, -838], [-330, -822], [-240, -812], [-150, -800], [-75, -772], [-40, -724], [-25, -680], [25, -640], [130, -612], [260, -602], [390, -612], [505, -592], [575, -530], [555, -462], [470, -425], [340, -420], [200, -440], [60, -455], [-90, -430], [-230, -400], [-370, -410], [-490, -380], [-548, -310], [-500, -240], [-390, -205], [-260, -215], [-120, -240], [30, -230], [180, -195], [320, -205], [450, -185], [530, -120], [510, -45], [410, -10], [280, -15], [140, -35], [0, -20], [-140, 15], [-280, 10], [-400, 35], [-452, 105], [-400, 175], [-290, 200], [-160, 190], [-20, 205], [120, 235], [250, 230], [350, 260], [385, 330], [330, 395], [220, 410], [100, 400], [-20, 420], [-130, 455], [-175, 525], [-120, 585], [-20, 600], [70, 625], [105, 680], [70, 735]];
MAPS[5].loop = [[-800, -846], [-690, -828], [-580, -808], [-470, -806], [-350, -822], [-220, -836], [-80, -822], [60, -812], [200, -828], [340, -840], [480, -826], [620, -818], [730, -800], [796, -750], [802, -695], [750, -645], [640, -632], [500, -640], [360, -618], [220, -606], [80, -622], [-60, -636], [-200, -618], [-340, -602], [-480, -616], [-620, -610], [-740, -580], [-800, -520], [-770, -455], [-660, -430], [-520, -446], [-380, -462], [-240, -440], [-100, -420], [40, -434], [180, -452], [320, -436], [460, -414], [600, -424], [710, -396], [756, -336], [716, -272], [600, -254], [460, -270], [320, -284], [180, -262], [40, -244], [-100, -258], [-240, -276], [-380, -258], [-500, -236], [-600, -204], [-690, -190], [-740, -140], [-700, -88], [-600, -66], [-480, -72], [-340, -90], [-200, -104], [-60, -82], [80, -66], [220, -82], [360, -98], [480, -78], [600, -52], [690, -30], [726, 30], [684, 84], [570, 92], [430, 84], [290, 68], [150, 54], [10, 76], [-130, 92], [-270, 76], [-400, 80], [-520, 104], [-590, 150], [-586, 210], [-510, 246], [-400, 244], [-270, 226], [-140, 214], [0, 222], [130, 238], [260, 238], [390, 240], [490, 266], [524, 324], [474, 376], [370, 392], [250, 384], [120, 370], [-10, 366], [-140, 384], [-260, 394], [-350, 424], [-372, 484], [-320, 532], [-220, 546], [-100, 528], [20, 520], [130, 538], [196, 586], [176, 642], [96, 668], [10, 692]];
MAPS[6].loop = [[-560, -842], [-450, -840], [-340, -818], [-255, -780], [-215, -735], [-190, -680], [-125, -628], [-20, -602], [95, -592], [200, -555], [255, -480], [235, -400], [155, -350], [40, -328], [-75, -295], [-165, -230], [-200, -140], [-170, -50], [-90, 10], [15, 45], [120, 75], [195, 135], [210, 220], [160, 295], [70, 335], [-35, 360], [-110, 400], [-165, 455], [-205, 560], [-185, 670], [-105, 755], [20, 792], [150, 770], [240, 695], [262, 590], [215, 495], [120, 450], [15, 465], [-62, 535], [-72, 625], [-15, 690], [60, 690]];
export function spline(p, closed) {
  const out = [], n = p.length, seg = closed ? n : n - 1, g = i => closed ? p[(i + n) % n] : p[clamp(i, 0, n - 1)];
  for (let i = 0; i < seg; i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
    for (let k = 0; k < 40; k++) { const t = k / 40, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); } }
  if (!closed) out.push(p[n - 1].slice());
  const r = [out[0]]; let acc = 0; const src = closed ? [...out, out[0]] : out;                  // шаг 0.5 м
  for (let i = 1; i < src.length; i++) { let [ax, az] = src[i - 1]; const [bx, bz] = src[i]; let L = Math.hypot(bx - ax, bz - az);
    while (acc + L >= .5) { const k = (.5 - acc) / L; ax += (bx - ax) * k; az += (bz - az) * k; r.push([ax, az]); L = Math.hypot(bx - ax, bz - az); acc = 0; } acc += L; }
  return r;
}
export const BRIDGE = { z: 0, x0: 0, x1: 0, y: 2.3, w: 2.5 };
export const FORD = { x: 0, z: 0 };

export function buildTerrain() {
  if (MAP.kili) return buildKili();
  const H = new Float32Array(N * N), W = new Uint8Array(N * N * 4), M = new Uint8Array(N * N * 4), RD = new Float32Array(N * N).fill(99);
  const roads = [{ p: spline(MAP.loop, true), closed: true }, { p: spline(MAP.trail, false), closed: false }], [ox, oz] = MAP.o;
  const C = MAP.city; if (C) for (const [p, k] of MAP.streets) roads.push({ p: spline(p, false), closed: false, k0: k });
  const base = C ? (x, z) => {
    let h = C.y + (fbm(x * .02 + 3, z * .02, 3) - .5) * .7;
    if (x < -120) h = lerp(h, 1, smooth(-121.5, -131, x)); if (x < -129) h -= smooth(-129, -142, x) * 1.5 + smooth(-141, -166, x) * 3 + (fbm(x * .12, z * .12, 2) - .5) * .3;
    const e = Math.max(x - 214, Math.abs(z) - 256); if (x > -140) h += smooth(0, 60, e) * 13 * smooth(-140, -110, x); return h;
  } : (x, z) => {
    const dr = Math.abs(x - riverX(z)) - riverW(z);
    let h = 1.5 + smooth(2, 75, dr) * (fbm(x * .0085 + 5 + ox, z * .0085 + 3 + oz, 4) * 25 - 6) + (fbm(x * .05, z * .05, 3) - .5) * 1.7 * smooth(0, 20, dr);
    h += (fbm(x * .22 + 50, z * .22, 2) - .5) * .42 * smooth(1, 8, dr);
    const e = Math.max(Math.abs(x), Math.abs(z)); h += smooth(HALF - 62, HALF - 8, e) * 30 * (1 - .85 * smooth(26, 8, Math.abs(dr)) * (Math.abs(z) > Math.abs(x) ? 1 : 0));
    h = Math.max(h, 1.1); const v = MAP.village; if (v) h = lerp(h, v.y + (z - v.z) * .008 + (fbm(x * .03, z * .03, 2) - .5) * 1.3, openAt(x, z, 60));
    return h;
  };
  // --- профиль дорог
  const L = roads[0].p, nL = L.length;
  let bi = 0, bd = 1e9, fi = 0, fd = 1e9;
  if (!C) L.forEach(([x, z], i) => { const d = Math.abs(x - riverX(z)); if (z < 0 && d < bd) { bd = d; bi = i; } if (z > 0 && d < fd) { fd = d; fi = i; } });
  FORD.x = L[fi][0]; FORD.z = L[fi][1];
  if (C) { FORD.x = -141; FORD.z = -106; Object.assign(BRIDGE, { z: 62, x0: -166, x1: -124.5, y: 4.1, w: 4 }); }
  // мост прямой: выравниваем z рядом с ним
  const bz = L[bi][1], bx = L[bi][0]; if (!C) { BRIDGE.z = bz; BRIDGE.x0 = bx - 17; BRIDGE.x1 = bx + 17; }
  if (!C) L.forEach(p => { if (p[1] < 0) { const k = smooth(48, 20, Math.abs(p[0] - bx)); p[1] = lerp(p[1], bz, k); } });
  // виды покрытия по длине кольца: 0 грунт,1 грязь,2 гравий,3 камень,4 гать
  const kinds = (i, r) => {
    if (C) return r > 1 ? roads[r].k0 : r === 1 ? 5 : MAP.kindAt(...L[i]);
    return r === 1 ? MAP.kindsT(i / roads[1].p.length) : MAP.kinds(i / nL);
  };
  for (let r = 0; r < roads.length; r++) {
    const R = roads[r], n = R.p.length; let y = R.p.map(p => base(p[0], p[1]));
    if (r === 1 && !C) { const near = p => { let b = 0, d = 1e9; L.forEach((q, i) => { const e = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (e < d) { d = e; b = i; } }); return roads[0].y[b]; };
      const a = near(R.p[0]), b = near(R.p[n - 1]); y = y.map((v, i) => lerp(b, lerp(a, v, smooth(0, 60, i)), smooth(n - 1, n - 61, i))); }
    for (let pass = 0; pass < 4; pass++) { const w = 18, o = new Array(n); for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = -w; k <= w; k++) { const j = R.closed ? (i + k + n) % n : clamp(i + k, 0, n - 1); s += y[j]; c++; } o[i] = s / c; } y = o; }
    if (C && r === 1) y = R.p.map(() => BRIDGE.y);
    if (r === 0 && !C) for (let i = 0; i < n; i++) {
      const d = Math.abs(R.p[i][0] - bx); if (R.p[i][1] < 0) y[i] = lerp(y[i], BRIDGE.y, smooth(44, 17, d));
      if (R.p[i][1] > 0) { const df = Math.hypot(R.p[i][0] - FORD.x, R.p[i][1] - FORD.z); y[i] = lerp(y[i], -.55, smooth(27, 8, df)); }
    }
    R.y = y; R.k = R.p.map((_, i) => kinds(i, r));
  }
  // --- растеризация дорог
  const RI = new Int32Array(N * N).fill(-1);
  for (let r = 0; r < roads.length; r++) { const R = roads[r]; R.p.forEach(([x, z], i) => {
    const cx = Math.round((x + HALF) / CELL), cz = Math.round((z + HALF) / CELL), q = 22;
    for (let b = -q; b <= q; b++) for (let a = -q; a <= q; a++) { const X = cx + a, Z = cz + b; if (X < 0 || Z < 0 || X >= N || Z >= N) continue; const k = Z * N + X, d = Math.hypot(X * CELL - HALF - x, Z * CELL - HALF - z); if (d < RD[k]) { RD[k] = d; RI[k] = r * 100000 + i; } }
  }); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = i * CELL - HALF, z = j * CELL - HALF; let h = base(x, z);
    const n1 = fbm(x * .11 + 9, z * .11, 3), n2 = noise(x * .6, z * .6);
    let dirt = 0, mud = 0, grav = 0, rock = 0;
    const dr = Math.abs(x - riverX(z)) - riverW(z);
    mud = smooth(.66, .74, fbm(x * .03 + 40, z * .03 + 7, 3)) * .85 * (1 - smooth(6, 12, h));
    rock = smooth(.7, .78, fbm(x * .04 + 80, z * .04, 3));
    const e = Math.max(Math.abs(x), Math.abs(z)); rock = Math.max(rock, smooth(HALF - 42, HALF - 22, e) * .8);
    if (dr < 7) { grav = Math.max(grav, smooth(6, 1.5, dr + n1 * 4)); }
    if (C) { mud = grav = rock = 0; const u = smooth(.5, .66, n1 + .14 * smooth(16, 6, RD[k])); dirt = u * .8; if (x < -121) { grav = smooth(-127, -133, x + n1 * 3); dirt *= 1 - grav; } mud = smooth(.52, .64, fbm(x * .05, z * .05, 3)) * .8 * smooth(150, 185, x + n1 * 14); if (Math.abs(x + 12) < 24 && Math.abs(z - 126) < 62) dirt = Math.max(dirt, .75); }
    const op = MAP.village ? openAt(x, z) : 0; if (op) { mud *= 1 - op; rock *= 1 - op; dirt = Math.max(dirt, op * smooth(.5, .62, n1 + .16 * smooth(15, 5, RD[k])) * .85); }
    if (RD[k] < 13) {
      const R = roads[RI[k] / 100000 | 0], ix = RI[k] % 100000, d = RD[k], kd = R.k[ix], hw = kd === 5 ? 5.4 : 3.7, t = C ? smooth(x < -114 && ix < 1e5 ? 8 : 10.5, hw, d) : smooth(12.5, 3.1, d);
      let ry = R.y[ix];
      if (kd === 3) ry += (noise(x * .75, z * .75) - .4) * .75 * smooth(4.5, 1.5, d) + (noise(x * .33 + 7, z * .33) - .5) * .7;   // каменистый участок
      if (kd === 1) ry += (noise(x * .28, z * .28) - .6) * .42;
      else if (kd === 5) ry += (noise(x * .35, z * .35) - .5) * .09 - .05 * smooth(3, 5.2, d);
      else if (kd !== 4) ry += (noise(x * .5, z * .5) - .5) * .13;
      h = lerp(h, ry, t);
      const m = smooth(hw + n1 * 1.4, hw - 1.5 + n1 * .6, d); mud *= 1 - m; rock *= 1 - m; grav *= 1 - m;
      if (kd === 0) dirt = Math.max(dirt, m); else if (kd === 1) { mud = Math.max(mud, m); dirt = Math.max(dirt, smooth(6, 3, d) * .6 * (1 - m)); } else if (kd === 2) { grav = Math.max(grav, m * .85); dirt = Math.max(dirt, m * .3); } else if (kd === 3) { rock = Math.max(rock, m * (.55 + .45 * n2)); dirt = Math.max(dirt, m * .45); } else if (kd === 5) { const q = m * (1 - .55 * smooth(.6, .72, n1)); rock = Math.max(rock, q); dirt = Math.max(dirt, m - q); } else { mud = Math.max(mud, smooth(6.5, 3, d)); }
    }
    if (C) { for (const [cx, cz, cr, cd] of MAP.craters) { const e = Math.hypot(x - cx, z - cz) / cr * (1 + (n2 - .5) * .25); if (e < 1.9) { h += e < 1 ? -cd * (1 - e * e) + .22 * cd * e * e : .22 * cd * smooth(1.9, 1, e); const q = smooth(1.75, 1.05, e); mud = Math.max(mud * (1 - q), q * .9); rock *= 1 - q; dirt = Math.max(dirt * (1 - q), q * .1); grav *= 1 - q; } }
      let td = 99; const tr = MAP.trench; for (let q = 0; q < tr.length - 1; q++) { const [ax, az] = tr[q], bx_ = tr[q + 1][0] - ax, bz_ = tr[q + 1][1] - az, u = clamp(((x - ax) * bx_ + (z - az) * bz_) / (bx_ * bx_ + bz_ * bz_), 0, 1); td = Math.min(td, Math.hypot(x - ax - bx_ * u, z - az - bz_ * u)); } if (td < 2.6) { h += -1.25 * smooth(1.15, .55, td) + .45 * smooth(.9, 1.4, td) * smooth(2.6, 1.6, td); dirt = Math.max(dirt, smooth(2.6, 1.8, td)); } }
    if (dr < 1.5 && !C) { // русло
      const fordK = smooth(7, 4, Math.abs(z - FORD.z - (x - FORD.x) * 0)) * (z > 0 ? 1 : 0), depth = lerp(-2.0, -.55 + (n2 - .5) * .16, fordK);
      const bed = lerp(h, depth, smooth(1.5, -5.5, dr)); h = Math.min(h, bed); grav = Math.max(grav, smooth(1.5, -1, dr)); mud *= 1 - grav; dirt *= 1 - grav; rock *= 1 - grav;
    }
    H[k] = h; const s = Math.max(1, dirt + mud + grav + rock);
    W[k * 4] = dirt / s * 255; W[k * 4 + 1] = mud / s * 255; W[k * 4 + 2] = grav / s * 255; W[k * 4 + 3] = rock / s * 255;
  }
  const nx = new Float32Array(1);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, a = H[j * N + Math.min(N - 1, i + 1)] - H[j * N + Math.max(0, i - 1)], b = H[Math.min(N - 1, j + 1) * N + i] - H[Math.max(0, j - 1) * N + i], l = 1 / Math.hypot(a, b, 2 * CELL);
    M[k * 4] = -a * l * 127 + 128; M[k * 4 + 1] = -b * l * 127 + 128; M[k * 4 + 2] = 0; M[k * 4 + 3] = clamp(RD[k] / 13, 0, 1) * 255;
  }
  // --- начальная колея (старые следы)
  const D = new Uint8Array(DN * DN * 2); const z0 = Math.round(DZERO / DMAX * 255); for (let i = 0; i < DN * DN; i++) D[i * 2] = z0;
  const T = { H, W, M, RD, RI, D, roads, bridgeIdx: bi, fordIdx: fi, z0 };
  const dep = [.05, .2, .025, 0, .1, 0];
  roads.forEach((R, r) => { for (let off of [-.82, .82]) for (let i = 0; i < R.p.length; i++) {
    const n = R.p.length, a = R.p[R.closed ? (i + n - 2) % n : Math.max(0, i - 2)], b = R.p[R.closed ? (i + 2) % n : Math.min(n - 1, i + 2)], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1, w = off + (noise(i * .03 + r * 50, off) - .5) * .7;
    const x = R.p[i][0] - tz / l * w, z = R.p[i][1] + tx / l * w; if (!C && Math.abs(x - bx) < 17 && z < 0) continue;
    stamp(T, x, z, dep[R.k[i]] * (.55 + .9 * noise(i * .05, off * 9 + r)), .19, .9, .5);
  } });
  return T;
}
// Высота коренного грунта: та же триангуляция, что и у сетки
export function groundH(T, x, z) {
  const u = clamp((x + HALF) / CELL, 0, N - 1.001), v = clamp((z + HALF) / CELL, 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, H = T.H, k = j * N + i;
  return a + b < 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + N] - H[k]) * b : H[k + N + 1] + (H[k + N] - H[k + N + 1]) * (1 - a) + (H[k + 1] - H[k + N + 1]) * (1 - b);
}
export function deformAt(T, x, z) {
  const mx = SIZE / DC - 1.01, u = clamp((x + HALF) / DC - .5, 0, mx), v = clamp((z + HALF) / DC - .5, 0, mx), i = u | 0, j = v | 0, a = u - i, b = v - j, D = T.D, m = DN - 1, i0 = i & m, i1 = (i + 1) & m, r0 = (j & m) * DN, r1 = ((j + 1) & m) * DN;
  return ((D[(r0 + i0) * 2] * (1 - a) + D[(r0 + i1) * 2] * a) * (1 - b) + (D[(r1 + i0) * 2] * (1 - a) + D[(r1 + i1) * 2] * a) * b) / 255 * DMAX - DZERO;
}
export const onBridge = (x, z) => x > BRIDGE.x0 && x < BRIDGE.x1 && Math.abs(z - BRIDGE.z) < BRIDGE.w;
export function heightAt(T, x, z, yHint = 1e9) {
  if (onBridge(x, z) && yHint > BRIDGE.y - .7) return BRIDGE.y + .035 * Math.abs(Math.sin((x - BRIDGE.x0) * Math.PI / .32));
  return groundH(T, x, z) - deformAt(T, x, z);
}
// Вдавить грунт: глубина d (м), радиус r, след tr
// clip: прямоугольник в ячейках, за который след не выходит; карта замкнута по кругу
export function stamp(T, x, z, d, r, tr, bank = .35, clip = null) {
  const D = T.D, cu = (x + HALF) / DC - .5, cv = (z + HALF) / DC - .5, R = r / DC, q = Math.ceil(R * 2.1);
  const c = clip || [0, 0, Math.round(SIZE / DC) - 1, Math.round(SIZE / DC) - 1], m = DN - 1, i0 = Math.max(c[0], Math.floor(cu - q)), i1 = Math.min(c[2], Math.ceil(cu + q)), j0 = Math.max(c[1], Math.floor(cv - q)), j1 = Math.min(c[3], Math.ceil(cv + q));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const e = Math.hypot(i - cu, j - cv) / R, k = ((j & m) * DN + (i & m)) * 2;
    if (e < 1.25) { const w = 1 - smooth(.55, 1.25, e), v = (d * w + DZERO) / DMAX * 255; if (v > D[k] && d > 0) D[k] = v; D[k + 1] = Math.max(D[k + 1], tr * w * 255); }
    else if (e < 2.1) { const w = Math.sin((e - 1.25) / .85 * Math.PI) * bank * d, v = (DZERO - w) / DMAX * 255; if (D[k] <= T.z0 && v < D[k]) D[k] = Math.max(0, v); }
  }
  return [i0, j0, i1, j1];
}
// Свойства покрытий. mu - сцепление, roll - сопротивление качению, sink - глубина мягкого слоя, soft - как быстро роет
export const SURF = {
  forest: { n: 'Лесная подстилка', mu: .58, roll: .045, sink: .05, soft: .35, slipK: 7 },
  dirt: { n: 'Мокрый грунт', mu: .64, roll: .026, sink: .05, soft: .3, slipK: 9 },
  mud: { n: 'Глубокая грязь', mu: .46, roll: .075, sink: .34, soft: 1, slipK: 3.5 },
  gravel: { n: 'Гравий', mu: .74, roll: .018, sink: .02, soft: .1, slipK: 10 },
  rock: { n: 'Камни', mu: .92, roll: .012, sink: 0, soft: 0, slipK: 16 },
  wood: { n: 'Мокрые брёвна', mu: .47, roll: .014, sink: 0, soft: 0, slipK: 14 },
  sav: { n: 'Сухая саванна', mu: .68, roll: .034, sink: .02, soft: .15, slipK: 9 },
  moor: { n: 'Вересковая пустошь', mu: .6, roll: .045, sink: .05, soft: .3, slipK: 8 },
  scree: { n: 'Вулканический шлак', mu: .62, roll: .034, sink: .05, soft: .25, slipK: 8 },
  snow: { n: 'Снег', mu: .44, roll: .034, sink: .13, soft: .35, slipK: 6 },
  ice: { n: 'Голый лёд', mu: .2, roll: .012, sink: 0, soft: 0, slipK: 13 },
  river: { n: 'Речное дно', mu: .55, roll: .05, sink: .03, soft: .1, slipK: 7 }
};
const KEYS = ['forest', 'dirt', 'mud', 'gravel', 'rock'], ZK = ['sav', 'forest', 'moor', 'scree', 'snow'];
export function surfaceAt(T, x, z, y, out) {
  let s = out || {};
  if ((onBridge(x, z) && y > BRIDGE.y - .7) || corduroy(T, x, z)) { const w = SURF.wood; s.mu = w.mu; s.roll = w.roll; s.sink = 0; s.soft = 0; s.slipK = w.slipK; s.key = 'wood'; return s; }
  const i = clamp(Math.round((x + HALF) / CELL), 0, N - 1), j = clamp(Math.round((z + HALF) / CELL), 0, N - 1), k = (j * N + i) * 4, W = T.W;
  const w = [0, W[k] / 255, W[k + 1] / 255, W[k + 2] / 255, W[k + 3] / 255]; w[0] = Math.max(0, 1 - w[1] - w[2] - w[3] - w[4]);
  s.mu = s.roll = s.sink = s.soft = s.slipK = 0; let b = -1;
  const zn = MAP.kili ? Math.round(zoneAt(x, z, T.H[k >> 2])) : 0; if (MAP.kili) { KEYS[0] = ZK[zn]; KEYS[3] = MAP.elb && zn === 4 ? 'ice' : 'gravel'; }
  for (let q = 0; q < 5; q++) { const f = SURF[KEYS[q]]; s.mu += f.mu * w[q]; s.roll += f.roll * w[q]; s.sink += f.sink * w[q]; s.soft += f.soft * w[q]; s.slipK += f.slipK * w[q]; if (w[q] > b) { b = w[q]; s.key = KEYS[q]; } }
  if (y < WATER - .05 && inRiver(x, z, 16)) { const f = SURF.river; s.mu = Math.min(s.mu, f.mu); s.roll = f.roll; s.key = 'river'; }
  // целина за обочиной: рыхлый снег глубже и вязче накатанного
  if (s.key === 'snow') { const o = smooth(3, 5.5, T.RD[k >> 2]) * w[0]; s.sink += .2 * o; s.soft += .3 * o; s.roll += .03 * o; }
  return s;
}
// Гать: брёвна поперёк дороги
export function corduroy(T, x, z) {
  const i = clamp(Math.round((x + HALF) / CELL), 0, N - 1), j = clamp(Math.round((z + HALF) / CELL), 0, N - 1), k = j * N + i; if (T.RD[k] > 1.9) return false;
  const q = T.RI[k]; return q >= 0 && q < 100000 && T.roads[0].k[q] === 4;
}
