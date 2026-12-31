<?php
// Сервер турнира: регистрация по телефону и паролю, ник, заезды, таблица.
// Данные лежат в папке turnir-data РЯДОМ с папкой сайта, из браузера она недоступна.
// Нужны PHP 7.4+ и расширения pdo_sqlite, openssl, mbstring.
declare(strict_types=1);

const DAY = 86400;
const SESSION_DAYS = 60;
const SLACK_MS = 2000;      // на столько время игры может быть меньше времени сервера (задержки связи)
const LATE_MS = 5000;       // настолько мог опоздать старт из-за плохой связи
const CONSENT = '2026-12-29';
const CARS = ['sobol', 'gazel', 'niva', 'vesta'];
const PRIZES = 3;           // призовых мест в каждом зачёте; зачёт это трасса и машина, всего 3 × 4 × 3 = 36
const PRIZES_EACH = 3;      // одному игроку не больше стольких призов, лишние переходят следующим в том же зачёте
const END_MS = 1802638800000; // гонка до 14.02.2027 включительно по Москве: финиш позже в таблицу не идёт. Перенести без правки кода: 'end_ms' в config.php
const PARTS = ['paint', 'tyre', 'rim', 'eng', 'susp'];
const COINS_NEW = 1200;     // новому игроку
const COINS_MARK = 20;      // за отметку принятого заезда
const COINS_END = ['elbrus' => 400]; // за финиш, на круговых трассах COINS_LAP
const COINS_LAP = 120;
const COINS_RECORD = 100;   // за личный рекорд
const DRIFT_SEC = 3;        // за занос не больше монеты на столько секунд заезда,
const DRIFT_RUN = 150;      // столько за заезд
const DRIFT_DAY = 500;      // и столько за сутки

// Архангельск с новым маршрутом: ГАЗели стартуют от дилера, легковые от шинного центра, круги разные. Важнее, чем tracks в config.php
const ROUTES = ['arh' => ['sobol' => ['marks' => 14, 'min_ms' => 240000], 'gazel' => ['marks' => 14, 'min_ms' => 240000], 'niva' => ['marks' => 13, 'min_ms' => 180000], 'vesta' => ['marks' => 13, 'min_ms' => 180000]]];
// результаты прежнего маршрута лежат в базе под этим именем, в таблицы не попадают
const OLD = ['arh1' => ['marks' => 13, 'min_ms' => 240000]];

// монеты за честный отзыв: по снимку экрана, решает организатор. Ссылку вписать, когда будет: без неё игроку показываем только название
const REVIEWS = [
    'nexen' => ['name' => 'nexen29.ru', 'url' => '', 'coins' => 500],
    'arhgaz' => ['name' => 'arhgaz.ru', 'url' => '', 'coins' => 500],
];
const REVIEW_BYTES = 1000000;
const REVIEW_WAIT = 500;    // больше непроверенных снимков не принимаем, чтобы не забить диск

function data_dir(): string {
    return rtrim((string)(getenv('TURNIR_DATA') ?: dirname(__DIR__, 2) . '/turnir-data'), '/');
}

function config(): array {
    static $c = null;
    if ($c) return $c;
    $dir = data_dir();
    $f = "$dir/config.php";
    if (!is_file($f)) {
        // без ключей телефоны из старой базы не прочитать, поэтому новые ключи поверх неё не создаём
        if (is_file("$dir/turnir.sqlite")) throw new RuntimeException('config.php потерян, база есть');
        if (!is_dir($dir) && !mkdir($dir, 0700, true)) throw new RuntimeException("не создать $dir");
        $new = [
            'key_phone' => bin2hex(random_bytes(32)),
            'key_hash' => bin2hex(random_bytes(32)),
            // marks: сколько отметок на трассе без финиша; min_ms: быстрее этого проехать нельзя
            'tracks' => ['elbrus' => ['marks' => 15, 'min_ms' => 330000], 'ring' => ['marks' => 11, 'min_ms' => 230000], 'arh' => ['marks' => 13, 'min_ms' => 240000]],
        ];
        $tmp = $f . '.' . bin2hex(random_bytes(4));
        file_put_contents($tmp, "<?php\nreturn " . var_export($new, true) . ";\n");
        chmod($tmp, 0600);
        if (!@link($tmp, $f) && !is_file($f)) rename($tmp, $f); // link не затрёт файл, созданный соседним запросом
        if (is_file($tmp)) unlink($tmp);
    }
    return $c = require $f;
}

function db(): PDO {
    static $d = null;
    if ($d) return $d;
    config();
    $f = data_dir() . '/turnir.sqlite';
    $fresh = !is_file($f);
    $d = new PDO('sqlite:' . $f, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_TIMEOUT => 5,
    ]);
    if ($fresh) @chmod($f, 0600);
    $d->exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
    $d->exec("
      CREATE TABLE IF NOT EXISTS users(
        id INTEGER PRIMARY KEY, phone_hash TEXT UNIQUE NOT NULL, phone_enc TEXT NOT NULL, pass TEXT NOT NULL,
        nick TEXT NOT NULL, nick_key TEXT UNIQUE NOT NULL, consent TEXT NOT NULL, created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions(
        token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS runs(
        id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        track TEXT NOT NULL, car TEXT NOT NULL, started INTEGER NOT NULL, marks TEXT NOT NULL DEFAULT '[]',
        finished INTEGER, game_ms INTEGER, server_ms INTEGER, ms INTEGER, status TEXT NOT NULL DEFAULT 'run', why TEXT);
      CREATE INDEX IF NOT EXISTS runs_top ON runs(track, status, user_id, ms);
      CREATE INDEX IF NOT EXISTS runs_user ON runs(user_id, status);
      CREATE TABLE IF NOT EXISTS hits(k TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS hits_k ON hits(k, at);
      CREATE TABLE IF NOT EXISTS own(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, k TEXT NOT NULL, price INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(user_id, k));
    ");
    if ((int)$d->query('PRAGMA user_version')->fetchColumn() < 1) atomic($d, function () use ($d) {
        if ((int)$d->query('PRAGMA user_version')->fetchColumn() >= 1) return; // успел соседний запрос
        $d->exec('ALTER TABLE users ADD COLUMN coins INTEGER NOT NULL DEFAULT ' . COINS_NEW);
        $d->exec("ALTER TABLE users ADD COLUMN fit TEXT NOT NULL DEFAULT '{}'");
        $d->exec('ALTER TABLE runs ADD COLUMN fit TEXT');
        $d->exec('ALTER TABLE runs ADD COLUMN coins INTEGER'); // NULL: награда ещё не выдана
        $d->exec('PRAGMA user_version=1');
    });
    if ((int)$d->query('PRAGMA user_version')->fetchColumn() < 2) atomic($d, function () use ($d) {
        if ((int)$d->query('PRAGMA user_version')->fetchColumn() >= 2) return;
        $d->exec('ALTER TABLE runs ADD COLUMN drift INTEGER NOT NULL DEFAULT 0');
        // счёт за сутки хранится у игрока: незаконченные заезды удаляются при новом старте
        $d->exec('ALTER TABLE users ADD COLUMN drift INTEGER NOT NULL DEFAULT 0');
        $d->exec('ALTER TABLE users ADD COLUMN drift_day INTEGER NOT NULL DEFAULT 0');
        $d->exec('PRAGMA user_version=2');
    });
    if ((int)$d->query('PRAGMA user_version')->fetchColumn() < 3) atomic($d, function () use ($d) {
        if ((int)$d->query('PRAGMA user_version')->fetchColumn() >= 3) return;
        $d->exec('ALTER TABLE users ADD COLUMN admin INTEGER NOT NULL DEFAULT 0');
        $d->exec("CREATE TABLE reviews(id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, site TEXT NOT NULL,
          status TEXT NOT NULL, hash TEXT NOT NULL, at INTEGER NOT NULL, decided INTEGER, decided_by INTEGER, coins INTEGER NOT NULL DEFAULT 0, UNIQUE(user_id, site))");
        $d->exec('CREATE INDEX reviews_wait ON reviews(status, at)');
        $d->exec('PRAGMA user_version=3');
    });
    if ((int)$d->query('PRAGMA user_version')->fetchColumn() < 4) atomic($d, function () use ($d) {
        if ((int)$d->query('PRAGMA user_version')->fetchColumn() >= 4) return;
        $d->exec("UPDATE runs SET track='arh1' WHERE track='arh'"); // и незаконченные: они едут по старому маршруту
        $d->exec('PRAGMA user_version=4');
    });
    return $d;
}

// всё или ничего; пишущие запросы встают в очередь сразу, а не на середине
function atomic(PDO $d, callable $f) {
    $d->exec('BEGIN IMMEDIATE');
    try {
        $r = $f();
        $d->exec('COMMIT');
        return $r;
    } catch (Throwable $e) {
        $d->exec('ROLLBACK');
        throw $e;
    }
}

function q(string $sql, array $a = []): PDOStatement {
    $s = db()->prepare($sql);
    $s->execute($a);
    return $s;
}

final class Fail extends Exception {
    public string $kind;
    public int $http;
    public function __construct(string $text, string $kind = 'bad', int $http = 400) {
        parent::__construct($text);
        $this->kind = $kind;
        $this->http = $http;
    }
}

// ---------- телефон, ник
function phone_norm(string $s): string {
    $d = preg_replace('/\D+/', '', $s);
    if (strlen($d) === 11 && ($d[0] === '7' || $d[0] === '8')) $d = substr($d, 1);
    if (strlen($d) !== 10 || $d[0] !== '9') throw new Fail('Проверьте номер: нужен российский мобильный, 10 цифр после +7', 'phone');
    return '7' . $d;
}
function keyed(string $s): string { return hash_hmac('sha256', $s, hex2bin(config()['key_hash'])); }
function phone_seal(string $p): string {
    $iv = random_bytes(12);
    $c = openssl_encrypt($p, 'aes-256-gcm', hex2bin(config()['key_phone']), OPENSSL_RAW_DATA, $iv, $tag);
    return base64_encode($iv . $tag . $c);
}
function phone_open(string $s): string {
    $b = base64_decode($s);
    $p = openssl_decrypt(substr($b, 28), 'aes-256-gcm', hex2bin(config()['key_phone']), OPENSSL_RAW_DATA, substr($b, 0, 12), substr($b, 12, 16));
    if ($p === false) throw new RuntimeException('телефон не расшифровать: другой ключ');
    return $p;
}
// ники «Помор» и «Пoмop» с латинскими буквами для глаза одинаковы, значит и для базы одинаковы
function nick_key(string $n): string {
    $n = mb_strtolower($n, 'UTF-8');
    $n = strtr($n, ['a' => 'а', 'e' => 'е', 'ё' => 'е', 'o' => 'о', '0' => 'о', 'p' => 'р', 'c' => 'с', 'y' => 'у', 'x' => 'х', 'k' => 'к', 'm' => 'м', 't' => 'т', 'h' => 'н', 'b' => 'в', '3' => 'з']);
    return preg_replace('/[ _.-]+/u', '', $n);
}
function nick_clean(string $s): string {
    $n = trim(preg_replace('/\s+/u', ' ', $s) ?? '');
    $len = mb_strlen($n, 'UTF-8');
    if ($len < 3 || $len > 16) throw new Fail('В нике должно быть от 3 до 16 знаков', 'nick');
    if (!preg_match('/^[A-Za-zА-Яа-яЁё0-9 _.-]+$/u', $n)) throw new Fail('В нике можно буквы, цифры, пробел, точку и дефис', 'nick');
    if (!preg_match('/[A-Za-zА-Яа-яЁё]/u', $n)) throw new Fail('Добавьте в ник хотя бы одну букву', 'nick');
    if (preg_match_all('/\d/', $n) >= 7) throw new Fail('Слишком много цифр. Телефон в нике увидят все', 'nick');
    if (preg_match('/ху[йеяи]|пизд|(^|[^р])еба[нтл]|бля[дт]|мудак|пид[оа]р|гандон|шлюх|гитлер/u', nick_key($n))) throw new Fail('Такой ник не подойдёт, придумайте другой', 'nick');
    return $n;
}
function nick_auto(): string {
    $w = ['Помор', 'Гонщик', 'Штурман', 'Полярник', 'Вездеход', 'Северянин', 'Ямщик', 'Турбо', 'Занос', 'Вираж'];
    for ($i = 0; $i < 50; $i++) {
        $n = $w[random_int(0, count($w) - 1)] . '-' . random_int(100, $i < 20 ? 999 : 99999);
        if (!q('SELECT 1 FROM users WHERE nick_key=?', [nick_key($n)])->fetch()) return $n;
    }
    throw new RuntimeException('нет свободного ника');
}
function pass_ok(string $p): string {
    if (mb_strlen($p, 'UTF-8') < 8) throw new Fail('Пароль короткий, нужно от 8 знаков', 'pass');
    if (strlen($p) > 72) throw new Fail('Пароль слишком длинный', 'pass');
    if (preg_match('/^(.)\1+$/u', $p) || in_array($p, ['12345678', '123456789', '1234567890', '87654321', 'password', 'qwertyui', 'qwerty123', 'йцукенгш'], true)) throw new Fail('Этот пароль угадают первым, придумайте другой', 'pass');
    return $p;
}

// ---------- защита от перебора
function limit(string $what, string $who, int $max, int $sec): void {
    $k = keyed("$what|$who");
    $n = (int)q('SELECT COUNT(*) FROM hits WHERE k=? AND at>?', [$k, time() - $sec])->fetchColumn();
    if ($n >= $max) throw new Fail('Слишком много попыток. Попробуйте через ' . (int)ceil($sec / 60) . ' мин', 'limit', 429);
}
function hit(string $what, string $who): void {
    q('INSERT INTO hits VALUES(?,?)', [keyed("$what|$who"), time()]);
    if (random_int(1, 100) === 1) {
        q('DELETE FROM hits WHERE at<?', [time() - DAY]);
        q('DELETE FROM sessions WHERE expires<?', [time()]);
        q("DELETE FROM runs WHERE status='run' AND started<?", [now_ms() - DAY * 1000]);
    }
}

// ---------- вход
function now_ms(): int { return (int)round(microtime(true) * 1000); }
function set_cookie(string $v, int $exp): void {
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
    // папка игры: вход не уходит остальному сайту, если игра живёт в папке магазина
    $dir = rtrim(dirname($_SERVER['SCRIPT_NAME'] ?? '/', 2), '/.') . '/';
    setcookie('turnir', $v, ['expires' => $exp, 'path' => $dir, 'secure' => $https, 'httponly' => true, 'samesite' => 'Lax']);
}
function session_new(int $uid): void {
    $t = bin2hex(random_bytes(32));
    $exp = time() + SESSION_DAYS * DAY;
    q('INSERT INTO sessions VALUES(?,?,?)', [hash('sha256', $t), $uid, $exp]);
    set_cookie($t, $exp);
}
function user(bool $must = true): ?array {
    $t = $_COOKIE['turnir'] ?? '';
    $u = is_string($t) && $t !== '' ? q('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>?', [hash('sha256', $t), time()])->fetch() : false;
    if (!$u && $must) throw new Fail('Сначала войдите', 'auth', 401);
    return $u ?: null;
}

// ---------- таблица
function best(int $uid, string $track, string $car): ?int {
    $m = q("SELECT MIN(ms) FROM runs WHERE user_id=? AND track=? AND car=? AND status='ok'", [$uid, $track, $car])->fetchColumn();
    return $m === null || $m === false ? null : (int)$m;
}
function place(string $track, int $ms, ?string $car = null): int {
    $c = $car ? ' AND car=?' : '';
    $a = $car ? [$track, $car, $ms] : [$track, $ms];
    return 1 + (int)q("SELECT COUNT(DISTINCT user_id) FROM runs WHERE track=? AND status='ok'$c AND ms<?", $a)->fetchColumn();
}

// все зачёты сразу: [трасса][машина] => игроки по порядку мест. При равном времени выше тот, кто показал его раньше, поэтому места не делятся
function standings(): array {
    $out = [];
    foreach (array_keys(config()['tracks']) as $t) $out[$t] = array_fill_keys(CARS, []);
    foreach (q("SELECT r.track, r.car, u.id, u.nick, MIN(r.ms) ms, r.finished FROM runs r JOIN users u ON u.id=r.user_id WHERE r.status='ok' GROUP BY r.track, r.car, r.user_id ORDER BY ms, r.finished, r.id") as $r)
        if (isset($out[$r['track']][$r['car']])) $out[$r['track']][$r['car']][] = ['place' => count($out[$r['track']][$r['car']]) + 1, 'id' => (int)$r['id'], 'nick' => $r['nick'], 'ms' => (int)$r['ms'], 'at' => (int)$r['finished'], 'prize' => null];
    // сначала все первые призы, потом вторые и третьи: у игрока остаются самые высокие. При равных местах остаётся то, что показано раньше
    $has = [];
    for ($n = 1; $n <= PRIZES; $n++) {
        $wait = [];
        foreach ($out as $t => $cars) foreach ($cars as $c => $l) $wait[] = [$t, $c];
        while ($wait) {
            $pick = null;
            foreach ($wait as $k => [$t, $c]) {
                $who = null;
                foreach ($out[$t][$c] as $i => $r) if (!$r['prize'] && ($has[$r['id']] ?? 0) < PRIZES_EACH) { $who = [$r['place'], $r['at'], $k, $i, $r['id']]; break; }
                if (!$who) unset($wait[$k]);
                elseif (!$pick || $who < $pick) $pick = $who;
            }
            if (!$pick) break;
            [, , $k, $i, $id] = $pick;
            [$t, $c] = $wait[$k];
            $out[$t][$c][$i]['prize'] = $n;
            $has[$id] = ($has[$id] ?? 0) + 1;
            unset($wait[$k]);
        }
    }
    // pass: приз ушёл следующему, у игрока уже три
    foreach ($out as $t => $cars) foreach ($cars as $c => $l) foreach (array_keys(prize_rows($l)) as $i) $out[$t][$c][$i]['pass'] = !$l[$i]['prize'];
    return $out;
}
// строки до последнего призёра; если призёров меньше трёх, то все: остальные места свободны
function prize_rows(array $l): array {
    $n = 0;
    foreach ($l as $i => $r) if ($r['prize'] && ++$n === PRIZES) return array_slice($l, 0, $i + 1);
    return $l;
}

// ---------- кошелёк и детали
// цены лежат в папке игры, чтобы игра и сервер читали один файл
function prices(): array {
    static $p = null;
    if ($p !== null) return $p;
    foreach ([dirname(__DIR__) . '/game/ceny.json', dirname(__DIR__) . '/ceny.json'] as $f) {
        if (!is_file($f)) continue;
        $j = json_decode((string)file_get_contents($f), true);
        $p = array_filter(is_array($j['prices'] ?? null) ? $j['prices'] : [], fn($v) => is_int($v) && $v >= 0);
        return $p;
    }
    return $p = [];
}
function shop(int $uid): array {
    $u = q('SELECT coins, fit FROM users WHERE id=?', [$uid])->fetch();
    return ['coins' => (int)$u['coins'], 'own' => q('SELECT k FROM own WHERE user_id=? ORDER BY at, k', [$uid])->fetchAll(PDO::FETCH_COLUMN), 'fit' => json_decode($u['fit']), 'reviews' => (object)review_state($uid)];
}

// ---------- отзывы. Снимки лежат рядом с базой, по адресу их не открыть; после решения файл удаляется
function review_state(int $uid): array {
    return array_merge(array_fill_keys(array_keys(REVIEWS), null), q('SELECT site, status FROM reviews WHERE user_id=?', [$uid])->fetchAll(PDO::FETCH_KEY_PAIR));
}
function review_file(string $id): string {
    if (!preg_match('/^[0-9a-f]{32}$/', $id)) throw new Fail('Снимок не найден');
    return data_dir() . "/otzyvy/$id.jpg";
}
function review_drop(string $id): void { $f = review_file($id); if (is_file($f)) unlink($f); }
// файлы без записи в базе: удалённый игрок или заменённый снимок
function review_sweep(): void {
    foreach (glob(data_dir() . '/otzyvy/*.jpg') ?: [] as $f)
        if (filemtime($f) < time() - 3600 && !q("SELECT 1 FROM reviews WHERE id=? AND status='wait'", [basename($f, '.jpg')])->fetch()) @unlink($f);
}
function review_items(int $uid): array {
    $st = review_state($uid);
    return array_map(fn($k, $r) => ['site' => $k, 'status' => $st[$k]] + $r, array_keys(REVIEWS), REVIEWS);
}
function review_list(): array {
    return q("SELECT r.id, r.site, r.at, u.nick, (SELECT COUNT(*) FROM reviews o WHERE o.hash=r.hash AND o.id<>r.id) same FROM reviews r JOIN users u ON u.id=r.user_id WHERE r.status='wait' ORDER BY r.at LIMIT 100")->fetchAll();
}
function review_decide(string $id, bool $ok, int $by): void {
    review_file($id);
    atomic(db(), function () use ($id, $ok, $by) {
        $r = q("SELECT * FROM reviews WHERE id=? AND status='wait'", [$id])->fetch();
        if (!$r) throw new Fail('Этот отзыв уже проверен');
        $n = $ok ? (REVIEWS[$r['site']]['coins'] ?? 0) : 0;
        q('UPDATE reviews SET status=?, decided=?, decided_by=?, coins=? WHERE id=?', [$ok ? 'ok' : 'no', time(), $by, $n, $id]);
        q('UPDATE users SET coins=coins+? WHERE id=?', [$n, $r['user_id']]);
    });
    review_drop($id);
}
function admin(): array {
    $u = user();
    if (!$u['admin']) throw new Fail('Это может только организатор', 'bad', 403);
    return $u;
}
// что о себе видит сам игрок; организатору ещё число непроверенных отзывов
function user_out(array $u): array {
    return ['nick' => $u['nick']] + ($u['admin'] ? ['admin' => true, 'todo' => (int)q("SELECT COUNT(*) FROM reviews WHERE status='wait'")->fetchColumn()] : []);
}

// финиш после срока: время сохраняем, монеты даём, места и призы он не меняет
function late(int $at): bool { return $at >= (config()['end_ms'] ?? END_MS); }

// награда выдаётся один раз: и сразу на финише, и когда заезд принял организатор
function award(string $run, bool $record): int {
    $r = q("SELECT * FROM runs WHERE id=? AND status IN ('ok','late') AND coins IS NULL", [$run])->fetch();
    if (!$r) return 0;
    $n = COINS_MARK * min(count(json_decode($r['marks'], true)), limits($r)['marks']) + (COINS_END[$r['track']] ?? COINS_LAP) + ($record ? COINS_RECORD : 0);
    if (!q('UPDATE runs SET coins=? WHERE id=? AND coins IS NULL', [$n, $run])->rowCount()) return 0;
    q('UPDATE users SET coins=coins+? WHERE id=?', [$n, $r['user_id']]);
    return $n;
}

// ---------- страница результатов nexen29.ru/rezultaty/. Открыта всем: только ник, машины, места и время
function car_bests(string $track, array $ids): array {
    if (!$ids) return [];
    $out = [];
    foreach (q("SELECT user_id, car, MIN(ms) ms FROM runs WHERE track=? AND status='ok' AND user_id IN (" . implode(',', array_map('intval', $ids)) . ') GROUP BY user_id, car', [$track]) as $r) $out[$r['user_id']][$r['car']] = (int)$r['ms'];
    return $out;
}

// сколько отметок и какое время честное: зависит от трассы, а в Архангельске и от машины
function limits(array $r): array { return ROUTES[$r['track']][$r['car']] ?? OLD[$r['track']] ?? config()['tracks'][$r['track']]; }

function track_of(array $in): string {
    $t = $in['track'] ?? '';
    if (!is_string($t) || !isset(config()['tracks'][$t])) throw new Fail('Нет такой трассы');
    return $t;
}
function car_of(array $in): string {
    $c = $in['car'] ?? '';
    if (!in_array($c, CARS, true)) throw new Fail('Нет такой машины');
    return $c;
}
function str(array $in, string $k): string {
    $v = $in[$k] ?? '';
    return is_string($v) ? substr($v, 0, 400) : '';
}
function run_of(array $in, int $uid): array {
    $r = q('SELECT * FROM runs WHERE id=? AND user_id=?', [str($in, 'run'), $uid])->fetch();
    if (!$r) throw new Fail('Заезд не найден', 'run');
    return $r;
}

function handle(string $a, array $in, string $ip): array {
    switch ($a) {
        case 'me':
            $u = user(false);
            return ['user' => $u ? user_out($u) : null, 'shop' => $u ? shop((int)$u['id']) : null];

        case 'register':
            limit('reg', $ip, 300, 3600); // за одним адресом мобильного оператора сидит много людей
            $phone = phone_norm(str($in, 'phone'));
            $pass = pass_ok(str($in, 'pass'));
            if (($in['consent'] ?? false) !== true) throw new Fail('Без согласия на обработку данных зарегистрировать нельзя', 'consent');
            $own = trim(str($in, 'nick')) !== '';
            $nick = $own ? nick_clean(str($in, 'nick')) : nick_auto();
            hit('reg', $ip);
            if (q('SELECT 1 FROM users WHERE phone_hash=?', [keyed($phone)])->fetch()) throw new Fail('Пользователь с таким номером уже есть. Войдите с паролем', 'taken');
            if (q('SELECT 1 FROM users WHERE nick_key=?', [nick_key($nick)])->fetch()) throw new Fail('Этот ник уже занят, придумайте другой', 'nick');
            $hash = password_hash($pass, PASSWORD_DEFAULT);
            try {
                q('INSERT INTO users(phone_hash,phone_enc,pass,nick,nick_key,consent,created) VALUES(?,?,?,?,?,?,?)',
                    [keyed($phone), phone_seal($phone), $hash, $nick, nick_key($nick), CONSENT, time()]);
            } catch (PDOException $e) {
                if ((string)$e->getCode() === '23000') throw new Fail('Номер или ник только что заняли. Попробуйте ещё раз', 'nick');
                throw $e;
            }
            $id = (int)db()->lastInsertId();
            session_new($id);
            return ['user' => ['nick' => $nick], 'shop' => shop($id)];

        case 'login':
            $phone = phone_norm(str($in, 'phone'));
            limit('in', "$phone|$ip", 5, 900);
            limit('in', $phone, 30, 900);
            limit('in', $ip, 100, 900);
            $u = q('SELECT * FROM users WHERE phone_hash=?', [keyed($phone)])->fetch();
            // для незнакомого номера считаем столько же, чтобы по времени ответа нельзя было узнать, есть ли он
            $good = password_verify(str($in, 'pass'), $u ? $u['pass'] : password_hash('x', PASSWORD_DEFAULT));
            if (!$u || !$good) {
                foreach (["$phone|$ip", $phone, $ip] as $w) hit('in', $w);
                throw new Fail('Телефон или пароль не подходят', 'login', 401);
            }
            session_new((int)$u['id']);
            return ['user' => user_out($u), 'shop' => shop((int)$u['id'])];

        case 'logout':
            if (isset($_COOKIE['turnir'])) q('DELETE FROM sessions WHERE token=?', [hash('sha256', (string)$_COOKIE['turnir'])]);
            set_cookie('', 1);
            return ['user' => null, 'shop' => null];

        case 'nick':
            $u = user();
            limit('nick', (string)$u['id'], 10, DAY);
            $nick = nick_clean(str($in, 'nick'));
            if (q('SELECT 1 FROM users WHERE nick_key=? AND id<>?', [nick_key($nick), $u['id']])->fetch()) throw new Fail('Этот ник уже занят, придумайте другой', 'nick');
            q('UPDATE users SET nick=?, nick_key=? WHERE id=?', [$nick, nick_key($nick), $u['id']]);
            hit('nick', (string)$u['id']);
            return ['user' => user_out(['nick' => $nick] + $u)];

        case 'buy':
            $uid = (int)user()['id'];
            $k = str($in, 'key');
            $p = prices()[$k] ?? null;
            if ($p === null) throw new Fail('Такой детали нет в магазине', 'shop');
            if ($p > 0) atomic(db(), function () use ($uid, $k, $p) {
                if (q('SELECT 1 FROM own WHERE user_id=? AND k=?', [$uid, $k])->fetch()) return;
                if (!q('UPDATE users SET coins=coins-? WHERE id=? AND coins>=?', [$p, $uid, $p])->rowCount()) throw new Fail('Не хватает монет', 'coins');
                q('INSERT INTO own VALUES(?,?,?,?)', [$uid, $k, $p, time()]);
            });
            return ['shop' => shop($uid)];

        case 'fit':
            $uid = (int)user()['id'];
            $c = car_of($in);
            $set = $in['set'] ?? null;
            if (!is_array($set) || !$set || count($set) > count(PARTS)) throw new Fail('Детали не переданы');
            foreach ($set as $part => $id) {
                if (!in_array($part, PARTS, true) || !is_string($id)) throw new Fail('Нет такой детали', 'shop');
                $k = $part === 'paint' ? "paint:$id" : "$c:$part:$id";
                $p = prices()[$k] ?? null;
                if ($p === null) throw new Fail('Нет такой детали', 'shop');
                if ($p > 0 && !q('SELECT 1 FROM own WHERE user_id=? AND k=?', [$uid, $k])->fetch()) throw new Fail('Эту деталь сначала нужно купить', 'shop');
            }
            atomic(db(), function () use ($uid, $c, $set) {
                $f = json_decode(q('SELECT fit FROM users WHERE id=?', [$uid])->fetchColumn(), true);
                $f[$c] = array_merge($f[$c] ?? [], $set);
                q('UPDATE users SET fit=? WHERE id=?', [json_encode($f), $uid]);
            });
            return ['shop' => shop($uid)];

        case 'pay':
            $uid = (int)user()['id'];
            $n = $in['n'] ?? null;
            if (!is_int($n) || $n < 1 || $n > 100000) throw new Fail('Сумма не передана');
            if (!q('UPDATE users SET coins=coins-? WHERE id=? AND coins>=?', [$n, $uid, $n])->rowCount()) throw new Fail('Не хватает монет', 'coins');
            return ['paid' => $n, 'shop' => shop($uid)];

        case 'drift':
            $uid = (int)user()['id'];
            $n = $in['n'] ?? null;
            if (!is_int($n) || $n < 1 || $n > 50) throw new Fail('Монеты не переданы');
            $got = atomic(db(), function () use ($in, $uid, $n) {
                $r = run_of($in, $uid);
                if ($r['status'] !== 'run') return 0;
                $day = intdiv(time(), DAY);
                $u = q('SELECT drift, drift_day FROM users WHERE id=?', [$uid])->fetch();
                $today = (int)$u['drift_day'] === $day ? (int)$u['drift'] : 0;
                $time = intdiv(now_ms() - (int)$r['started'], DRIFT_SEC * 1000);
                $got = max(0, min($n, min($time, DRIFT_RUN) - (int)$r['drift'], DRIFT_DAY - $today));
                if ($got > 0) {
                    q('UPDATE runs SET drift=drift+? WHERE id=?', [$got, $r['id']]);
                    q('UPDATE users SET coins=coins+?, drift=?, drift_day=? WHERE id=?', [$got, $today + $got, $day, $uid]);
                }
                return $got;
            });
            return ['got' => $got, 'shop' => shop($uid)];

        case 'reviews':
            $uid = (int)user()['id'];
            return ['items' => review_items($uid), 'shop' => shop($uid)];

        case 'review':
            $uid = (int)user()['id'];
            $site = str($in, 'site');
            if (!isset(REVIEWS[$site])) throw new Fail('Нет такого сайта');
            limit('otz', (string)$uid, 10, DAY);
            limit('otz', $ip, 60, DAY);
            hit('otz', (string)$uid);
            hit('otz', $ip);
            $b = is_string($in['img'] ?? null) ? base64_decode($in['img'], true) : false;
            if ($b === false || $b === '') throw new Fail('Снимок не передан');
            if (strlen($b) > REVIEW_BYTES) throw new Fail('Снимок слишком большой');
            $s = @getimagesizefromstring($b);
            if (!$s || $s[2] !== IMAGETYPE_JPEG || substr($b, 0, 3) !== "\xFF\xD8\xFF" || min($s[0], $s[1]) < 100 || max($s[0], $s[1]) > 2000) throw new Fail('Это не похоже на снимок экрана');
            $dir = data_dir() . '/otzyvy';
            if (!is_dir($dir) && !@mkdir($dir, 0700) && !is_dir($dir)) throw new RuntimeException("не создать $dir");
            if (random_int(1, 20) === 1) review_sweep();
            $id = bin2hex(random_bytes(16));
            if (file_put_contents(review_file($id), $b) !== strlen($b)) { review_drop($id); throw new RuntimeException('снимок не записан'); }
            try {
                atomic(db(), function () use ($uid, $site, $id, $b) {
                    if ((int)q("SELECT COUNT(*) FROM reviews WHERE status='wait'")->fetchColumn() >= REVIEW_WAIT) throw new Fail('Сейчас слишком много непроверенных отзывов. Попробуйте завтра');
                    $r = q('SELECT id, status FROM reviews WHERE user_id=? AND site=?', [$uid, $site])->fetch();
                    if ($r && $r['status'] === 'ok') throw new Fail('За этот отзыв монеты уже начислены');
                    if ($r && $r['status'] === 'wait') throw new Fail('Снимок уже на проверке');
                    if ($r) q('DELETE FROM reviews WHERE id=?', [$r['id']]);
                    q("INSERT INTO reviews(id,user_id,site,status,hash,at) VALUES(?,?,?,'wait',?,?)", [$id, $uid, $site, hash('sha256', $b), time()]);
                });
            } catch (Throwable $e) {
                review_drop($id);
                throw $e;
            }
            return ['items' => review_items($uid), 'shop' => shop($uid)];

        case 'review_list':
            admin();
            return ['list' => review_list()];

        case 'review_img':
            admin();
            $f = review_file(str($in, 'id'));
            if (!is_file($f)) throw new Fail('Снимок не найден');
            return ['img' => base64_encode((string)file_get_contents($f))];

        case 'players': // расшифрованные телефоны: одного входа мало, пароль спрашиваем каждый раз
            $u = admin();
            limit('adm', (string)$u['id'], 5, 900);
            if (!password_verify(str($in, 'pass'), $u['pass'])) {
                hit('adm', (string)$u['id']);
                throw new Fail('Пароль не подходит', 'pass');
            }
            $best = [];
            foreach (q("SELECT user_id, track, MIN(ms) ms FROM runs WHERE status='ok' GROUP BY user_id, track") as $r) $best[$r['user_id']][$r['track']] = (int)$r['ms'];
            $won = [];
            foreach (standings() as $t => $cars) foreach ($cars as $c => $l) foreach ($l as $r) if ($r['prize']) $won[$r['id']][] = ['track' => $t, 'car' => $c, 'prize' => $r['prize'], 'place' => $r['place']];
            $list = [];
            foreach (q('SELECT id, nick, phone_enc, created, coins FROM users ORDER BY created, id') as $r)
                $list[] = ['nick' => $r['nick'], 'phone' => phone_open($r['phone_enc']), 'at' => (int)$r['created'], 'coins' => (int)$r['coins'], 'best' => (object)($best[$r['id']] ?? []), 'prizes' => $won[$r['id']] ?? []];
            @file_put_contents(data_dir() . '/journal.log', date('c') . " список игроков выдан: {$u['nick']}, строк " . count($list) . "\n", FILE_APPEND);
            return ['list' => $list];

        case 'review_do':
            $u = admin();
            if (!is_bool($in['ok'] ?? null)) throw new Fail('Решение не передано');
            review_decide(str($in, 'id'), $in['ok'], (int)$u['id']);
            return ['list' => review_list(), 'shop' => shop((int)$u['id'])];

        case 'start':
            $u = user();
            $t = track_of($in);
            $c = car_of($in);
            q("DELETE FROM runs WHERE user_id=? AND status='run'", [$u['id']]); // у человека один заезд за раз
            $id = bin2hex(random_bytes(16));
            $fit = json_decode($u['fit'], true)[$c] ?? null; // с какими деталями ехал
            q('INSERT INTO runs(id,user_id,track,car,started,fit) VALUES(?,?,?,?,?,?)', [$id, $u['id'], $t, $c, now_ms(), $fit ? json_encode($fit) : null]);
            return ['run' => $id];

        case 'mark':
            $r = run_of($in, (int)user()['id']);
            $i = (int)($in['i'] ?? 0);
            $m = json_decode($r['marks'], true);
            if ($r['status'] === 'run' && $i === count($m) + 1 && $i <= limits($r)['marks']) {
                $m[] = now_ms() - (int)$r['started'];
                q("UPDATE runs SET marks=? WHERE id=? AND status='run'", [json_encode($m), $r['id']]);
            }
            return ['marks' => count($m)];

        case 'finish':
            $at = now_ms();
            $u = user();
            $uid = (int)$u['id'];
            $r = run_of($in, $uid);
            $was = best($uid, $r['track'], $r['car']); // рекорд и место считаются в своём зачёте
            $got = 0;
            if ($r['status'] === 'run') {
                $game = $in['ms'] ?? null;
                if (!is_int($game) && !is_float($game) || $game <= 0 || $game > DAY * 1000) throw new Fail('Время заезда не передано');
                $game = (int)round($game);
                $el = $at - (int)$r['started'];
                $ms = max($game, $el - SLACK_MS); // больше серверного бывает честно: штраф за ремонт входит в время игры
                $cfg = limits($r);
                $why = [];
                if (count(json_decode($r['marks'], true)) < $cfg['marks']) $why[] = 'не все отметки';
                if ($ms < $cfg['min_ms'] || $el < $cfg['min_ms'] - LATE_MS) $why[] = 'слишком быстро';
                $r['status'] = $why ? 'review' : (late($at) ? 'late' : 'ok');
                $r['ms'] = $ms;
                $got = atomic(db(), function () use ($at, $game, $el, $ms, $r, $why, $was) {
                    $n = q("UPDATE runs SET finished=?, game_ms=?, server_ms=?, ms=?, status=?, why=? WHERE id=? AND status='run'",
                        [$at, $game, $el, $ms, $r['status'], implode(', ', $why) ?: null, $r['id']])->rowCount();
                    return $n ? award($r['id'], $r['status'] === 'ok' && ($was === null || $ms < $was)) : 0;
                });
            }
            $ms = (int)$r['ms'];
            if ($r['status'] !== 'ok') return ['ms' => $ms, 'review' => true, 'best' => $was, 'place' => $was ? place($r['track'], $was, $r['car']) : null, 'record' => false, 'late' => $r['status'] === 'late', 'coins' => $got, 'shop' => shop($uid)];
            $b = best($uid, $r['track'], $r['car']);
            return ['ms' => $ms, 'review' => false, 'best' => $b, 'place' => place($r['track'], $b, $r['car']), 'record' => $was === null || $ms < $was, 'coins' => $got ?: (int)q('SELECT coins FROM runs WHERE id=?', [$r['id']])->fetchColumn(), 'shop' => shop($uid)];

        case 'prizes': // 36 призовых мест и место самого игрока в каждом зачёте
            $u = user(false);
            $out = [];
            foreach (standings() as $t => $cars)
                foreach ($cars as $c => $l) {
                    $me = null;
                    if ($u) foreach ($l as $r) if ($r['id'] === (int)$u['id']) $me = ['place' => $r['place'], 'ms' => $r['ms'], 'prize' => $r['prize']];
                    $out[$t][$c] = ['top' => array_map(fn($r) => ['place' => $r['place'], 'nick' => $r['nick'], 'ms' => $r['ms'], 'prize' => $r['prize'], 'pass' => $r['pass'], 'me' => $u && $r['id'] === (int)$u['id']], prize_rows($l)), 'me' => $me, 'total' => count($l)];
                }
            return ['prizes' => $out, 'places' => PRIZES, 'each' => PRIZES_EACH];

        case 'stats': // вся трасса: у каждого лучшее время на каждой машине
            $t = track_of($in);
            $rows = q("SELECT u.id, u.nick, MIN(r.ms) ms, r.finished FROM runs r JOIN users u ON u.id=r.user_id WHERE r.track=? AND r.status='ok' GROUP BY r.user_id ORDER BY ms, r.finished LIMIT 200", [$t])->fetchAll();
            $cars = car_bests($t, array_column($rows, 'id'));
            $out = [];
            foreach ($rows as $i => $r) $out[] = ['place' => $i && $r['ms'] === $rows[$i - 1]['ms'] ? $out[$i - 1]['place'] : $i + 1, 'nick' => $r['nick'], 'best' => (object)($cars[$r['id']] ?? [])];
            return ['rows' => $out, 'total' => (int)q("SELECT COUNT(DISTINCT user_id) FROM runs WHERE track=? AND status='ok'", [$t])->fetchColumn()];

        case 'find': // по нику или его части
            $k = nick_key(str($in, 'nick'));
            if ($k === '') return ['rows' => []];
            $like = '%' . addcslashes($k, '%_\\') . '%';
            $us = q("SELECT id, nick FROM users u WHERE nick_key LIKE ? ESCAPE '\\' AND EXISTS(SELECT 1 FROM runs r WHERE r.user_id=u.id AND r.status='ok' AND r.track<>'arh1') ORDER BY nick_key<>?, length(nick_key), nick_key LIMIT 20", [$like, $k])->fetchAll();
            $out = [];
            foreach ($us as $u) $out[$u['id']] = ['nick' => $u['nick'], 'tracks' => []];
            $pl = $pz = [];
            foreach (standings() as $t => $cars) foreach ($cars as $c => $l) foreach ($l as $r) if (isset($out[$r['id']])) { $pl[$r['id']][$t][$c] = $r['place']; if ($r['prize']) $pz[$r['id']][$t][$c] = $r['prize']; }
            foreach (array_keys(config()['tracks']) as $t)
                foreach (car_bests($t, array_keys($out)) as $id => $b)
                    $out[$id]['tracks'][$t] = ['place' => place($t, min($b)), 'best' => $b, 'places' => $pl[$id][$t], 'prizes' => (object)($pz[$id][$t] ?? []), 'runs' => (int)q("SELECT COUNT(*) FROM runs WHERE user_id=? AND track=? AND status='ok'", [$id, $t])->fetchColumn()];
            return ['rows' => array_values(array_map(fn($p) => ['tracks' => (object)$p['tracks']] + $p, $out))];

        case 'table':
            $t = track_of($in);
            $c = isset($in['car']) && $in['car'] !== '' ? car_of($in) : null;
            $w = $c ? ' AND r.car=?' : '';
            $a = $c ? [$t, $c] : [$t];
            // в SQLite при MIN() остальные столбцы берутся из той же строки, что и минимум
            $rows = q("SELECT u.id, u.nick, r.car, MIN(r.ms) ms, r.finished FROM runs r JOIN users u ON u.id=r.user_id
                       WHERE r.track=? AND r.status='ok'$w GROUP BY r.user_id ORDER BY ms, r.finished, r.id LIMIT 100", $a)->fetchAll();
            $more = [];
            if (!$c) foreach (q("SELECT user_id, car, MIN(ms) ms FROM runs WHERE track=? AND status='ok' GROUP BY user_id, car ORDER BY ms", [$t]) as $m) $more[$m['user_id']][] = $m;
            $u = user(false);
            $won = $c ? array_column(standings()[$t][$c], null, 'id') : [];
            $out = [];
            $me = null;
            $pl = 0;
            foreach ($rows as $i => $r) {
                if ($c || $i === 0 || $r['ms'] !== $rows[$i - 1]['ms']) $pl = $i + 1; // в зачёте места не делятся
                $mine = $u && $r['id'] === $u['id'];
                $row = ['place' => $pl, 'nick' => $r['nick'], 'car' => $r['car'], 'ms' => (int)$r['ms'], 'me' => $mine] + ($c ? ['prize' => $won[$r['id']]['prize'] ?? null, 'pass' => $won[$r['id']]['pass'] ?? false] : []);
                if ($mine) $me = $row;
                $out[] = $row;
                // без выбора машины под лучшим временем идут лучшие на остальных машинах, место и ник пишем один раз
                foreach ($more[$r['id']] ?? [] as $m)
                    if ($m['car'] !== $r['car']) $out[] = ['place' => '', 'nick' => '', 'car' => $m['car'], 'ms' => (int)$m['ms'], 'me' => $mine];
            }
            if ($u && !$me) {
                $r = q("SELECT car, MIN(ms) ms FROM runs r WHERE track=? AND status='ok'$w AND user_id=?", array_merge($a, [$u['id']]))->fetch();
                if ($r && $r['ms'] !== null) $me = ['place' => place($t, (int)$r['ms'], $c), 'nick' => $u['nick'], 'car' => $r['car'], 'ms' => (int)$r['ms'], 'me' => true];
            }
            $n = (int)q("SELECT COUNT(DISTINCT user_id) FROM runs r WHERE track=? AND status='ok'$w", $a)->fetchColumn();
            return ['rows' => $out, 'me' => $me, 'total' => $n];
    }
    throw new Fail('Нет такого действия', 'bad', 404);
}

if (PHP_SAPI !== 'cli') {
    ini_set('display_errors', '0');
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    try {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') throw new Fail('Только POST', 'bad', 405);
        // чужая страница такой заголовок без разрешения браузера не пошлёт
        if (($_SERVER['HTTP_X_TURNIR'] ?? '') !== '1') throw new Fail('Запрос не из игры', 'bad', 403);
        $max = ($_GET['a'] ?? '') === 'review' ? intdiv(REVIEW_BYTES * 4, 3) + 1000 : 8192; // снимок отзыва приходит строкой base64
        $body = (string)file_get_contents('php://input', false, null, 0, $max + 1);
        if (strlen($body) > $max) throw new Fail('Слишком большой запрос', 'bad', 413);
        $in = json_decode($body, true);
        if (!is_array($in)) throw new Fail('Запрос не разобрать');
        $out = ['ok' => true] + handle((string)($_GET['a'] ?? ''), $in, (string)($_SERVER['REMOTE_ADDR'] ?? ''));
    } catch (Fail $e) {
        http_response_code($e->http);
        $out = ['ok' => false, 'kind' => $e->kind, 'text' => $e->getMessage()];
    } catch (Throwable $e) {
        error_log('turnir: ' . $e->getMessage());
        http_response_code(500);
        $out = ['ok' => false, 'kind' => 'server', 'text' => 'Сервер не отвечает. Попробуйте ещё раз через минуту'];
    }
    echo json_encode($out, JSON_UNESCAPED_UNICODE);
}
