<?php
// Сервер турнира: регистрация по телефону и паролю, ник, заезды, таблица.
// Данные лежат в папке turnir-data РЯДОМ с папкой сайта, из браузера она недоступна.
// Нужны PHP 7.4+ и расширения pdo_sqlite, openssl, mbstring.
declare(strict_types=1);

const DAY = 86400;
const SESSION_DAYS = 60;
const SLACK_MS = 2000;      // на столько время игры может быть меньше времени сервера (задержки связи)
const LATE_MS = 5000;       // настолько мог опоздать старт из-за плохой связи
const CONSENT = '2026-12-28';
const CARS = ['sobol', 'gazel', 'niva', 'vesta'];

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
            'tracks' => ['elbrus' => ['marks' => 15, 'min_ms' => 330000], 'ring' => ['marks' => 11, 'min_ms' => 270000], 'arh' => ['marks' => 13, 'min_ms' => 240000]],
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
    ");
    return $d;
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
function best(int $uid, string $track): ?int {
    $m = q("SELECT MIN(ms) FROM runs WHERE user_id=? AND track=? AND status='ok'", [$uid, $track])->fetchColumn();
    return $m === null || $m === false ? null : (int)$m;
}
function place(string $track, int $ms, ?string $car = null): int {
    $c = $car ? ' AND car=?' : '';
    $a = $car ? [$track, $car, $ms] : [$track, $ms];
    return 1 + (int)q("SELECT COUNT(DISTINCT user_id) FROM runs WHERE track=? AND status='ok'$c AND ms<?", $a)->fetchColumn();
}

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
            return ['user' => $u ? ['nick' => $u['nick']] : null];

        case 'register':
            limit('reg', $ip, 60, 3600); // за одним адресом мобильного оператора сидит много людей
            $phone = phone_norm(str($in, 'phone'));
            $pass = pass_ok(str($in, 'pass'));
            if (($in['consent'] ?? false) !== true) throw new Fail('Без согласия на обработку данных зарегистрировать нельзя', 'consent');
            $own = trim(str($in, 'nick')) !== '';
            $nick = $own ? nick_clean(str($in, 'nick')) : nick_auto();
            hit('reg', $ip);
            if (q('SELECT 1 FROM users WHERE phone_hash=?', [keyed($phone)])->fetch()) throw new Fail('Этот номер уже зарегистрирован. Войдите с паролем', 'taken');
            if (q('SELECT 1 FROM users WHERE nick_key=?', [nick_key($nick)])->fetch()) throw new Fail('Этот ник уже занят, придумайте другой', 'nick');
            $hash = password_hash($pass, PASSWORD_DEFAULT);
            try {
                q('INSERT INTO users(phone_hash,phone_enc,pass,nick,nick_key,consent,created) VALUES(?,?,?,?,?,?,?)',
                    [keyed($phone), phone_seal($phone), $hash, $nick, nick_key($nick), CONSENT, time()]);
            } catch (PDOException $e) {
                if ((string)$e->getCode() === '23000') throw new Fail('Номер или ник только что заняли. Попробуйте ещё раз', 'nick');
                throw $e;
            }
            session_new((int)db()->lastInsertId());
            return ['user' => ['nick' => $nick]];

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
            return ['user' => ['nick' => $u['nick']]];

        case 'logout':
            if (isset($_COOKIE['turnir'])) q('DELETE FROM sessions WHERE token=?', [hash('sha256', (string)$_COOKIE['turnir'])]);
            set_cookie('', 1);
            return ['user' => null];

        case 'nick':
            $u = user();
            limit('nick', (string)$u['id'], 10, DAY);
            $nick = nick_clean(str($in, 'nick'));
            if (q('SELECT 1 FROM users WHERE nick_key=? AND id<>?', [nick_key($nick), $u['id']])->fetch()) throw new Fail('Этот ник уже занят, придумайте другой', 'nick');
            q('UPDATE users SET nick=?, nick_key=? WHERE id=?', [$nick, nick_key($nick), $u['id']]);
            hit('nick', (string)$u['id']);
            return ['user' => ['nick' => $nick]];

        case 'start':
            $u = user();
            $t = track_of($in);
            $c = car_of($in);
            q("DELETE FROM runs WHERE user_id=? AND status='run'", [$u['id']]); // у человека один заезд за раз
            $id = bin2hex(random_bytes(16));
            q('INSERT INTO runs(id,user_id,track,car,started) VALUES(?,?,?,?,?)', [$id, $u['id'], $t, $c, now_ms()]);
            return ['run' => $id];

        case 'mark':
            $r = run_of($in, (int)user()['id']);
            $i = (int)($in['i'] ?? 0);
            $m = json_decode($r['marks'], true);
            if ($r['status'] === 'run' && $i === count($m) + 1 && $i <= config()['tracks'][$r['track']]['marks']) {
                $m[] = now_ms() - (int)$r['started'];
                q("UPDATE runs SET marks=? WHERE id=? AND status='run'", [json_encode($m), $r['id']]);
            }
            return ['marks' => count($m)];

        case 'finish':
            $at = now_ms();
            $u = user();
            $uid = (int)$u['id'];
            $r = run_of($in, $uid);
            $was = best($uid, $r['track']);
            if ($r['status'] === 'run') {
                $game = $in['ms'] ?? null;
                if (!is_int($game) && !is_float($game) || $game <= 0 || $game > DAY * 1000) throw new Fail('Время заезда не передано');
                $game = (int)round($game);
                $el = $at - (int)$r['started'];
                $ms = max($game, $el - SLACK_MS); // больше серверного бывает честно: штраф за ремонт входит в время игры
                $cfg = config()['tracks'][$r['track']];
                $why = [];
                if (count(json_decode($r['marks'], true)) < $cfg['marks']) $why[] = 'не все отметки';
                if ($ms < $cfg['min_ms'] || $el < $cfg['min_ms'] - LATE_MS) $why[] = 'слишком быстро';
                $r['status'] = $why ? 'review' : 'ok';
                $r['ms'] = $ms;
                q("UPDATE runs SET finished=?, game_ms=?, server_ms=?, ms=?, status=?, why=? WHERE id=? AND status='run'",
                    [$at, $game, $el, $ms, $r['status'], implode(', ', $why) ?: null, $r['id']]);
            }
            $ms = (int)$r['ms'];
            if ($r['status'] !== 'ok') return ['ms' => $ms, 'review' => true, 'best' => $was, 'place' => $was ? place($r['track'], $was) : null, 'record' => false];
            $b = best($uid, $r['track']);
            return ['ms' => $ms, 'review' => false, 'best' => $b, 'place' => place($r['track'], $b), 'record' => $was === null || $ms < $was];

        case 'table':
            $t = track_of($in);
            $c = isset($in['car']) && $in['car'] !== '' ? car_of($in) : null;
            $w = $c ? ' AND r.car=?' : '';
            $a = $c ? [$t, $c] : [$t];
            // в SQLite при MIN() остальные столбцы берутся из той же строки, что и минимум
            $rows = q("SELECT u.id, u.nick, r.car, MIN(r.ms) ms, r.finished FROM runs r JOIN users u ON u.id=r.user_id
                       WHERE r.track=? AND r.status='ok'$w GROUP BY r.user_id ORDER BY ms, r.finished LIMIT 100", $a)->fetchAll();
            $u = user(false);
            $out = [];
            $me = null;
            $pl = 0;
            foreach ($rows as $i => $r) {
                if ($i === 0 || $r['ms'] !== $rows[$i - 1]['ms']) $pl = $i + 1;
                $mine = $u && $r['id'] === $u['id'];
                $row = ['place' => $pl, 'nick' => $r['nick'], 'car' => $r['car'], 'ms' => (int)$r['ms'], 'me' => $mine];
                if ($mine) $me = $row;
                $out[] = $row;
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
        $body = (string)file_get_contents('php://input', false, null, 0, 8193);
        if (strlen($body) > 8192) throw new Fail('Слишком большой запрос', 'bad', 413);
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
