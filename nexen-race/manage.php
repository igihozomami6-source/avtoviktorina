<?php
// Управление турниром. Запускается только на сервере из командной строки, в интернет не выкладывать.
//   php manage.php top elbrus            первые места с телефонами (для вручения)
//   php manage.php review                заезды на проверке
//   php manage.php ok|hide <заезд>       засчитать или снять результат
//   php manage.php pass <телефон>        новый пароль, если человек забыл старый
//   php manage.php nick <ник> <новый>    сменить чужой ник
//   php manage.php delete <телефон>      удалить человека и его заезды
//   php manage.php admin <ник|телефон>   дать право проверять отзывы в игре, повторно: снять
//   php manage.php reviews               отзывы на проверке
//   php manage.php otzyv ok|no <отзыв>   начислить монеты за отзыв или отклонить
//   php manage.php backup <файл>         копия базы
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require (getenv('TURNIR_SITE') ?: __DIR__ . '/site') . '/turnir/api.php';

function done(string $s): void { echo $s, "\n"; file_put_contents(data_dir() . '/journal.log', date('c') . ' ' . $s . "\n", FILE_APPEND); }
function t(int $ms): string { return sprintf('%d:%05.2f', intdiv($ms, 60000), ($ms % 60000) / 1000); }
function who(string $p): array {
    $u = q('SELECT * FROM users WHERE phone_hash=?', [keyed(phone_norm($p))])->fetch();
    if (!$u) throw new Fail('Такого номера нет');
    return $u;
}
[$cmd, $a, $b] = array_slice(array_merge(array_slice($argv, 1), ['', '', '']), 0, 3);
try {
    switch ($cmd) {
        case 'top':
            $rows = q("SELECT u.nick, u.phone_enc, r.car, r.id, r.fit, MIN(r.ms) ms, r.game_ms, r.server_ms FROM runs r JOIN users u ON u.id=r.user_id WHERE r.track=? AND r.status='ok' GROUP BY u.id ORDER BY ms, r.finished LIMIT 20", [$a])->fetchAll();
            foreach ($rows as $i => $r) echo $i + 1, "  {$r['nick']}  +", phone_open($r['phone_enc']), "  {$r['car']}  ", t((int)$r['ms']), '  (игра ', t((int)$r['game_ms']), ', сервер ', t((int)$r['server_ms']), ")  {$r['id']}  детали: ", $r['fit'] ?? 'заводские', "\n";
            break;
        case 'review':
            foreach (q("SELECT r.*, u.nick FROM runs r JOIN users u ON u.id=r.user_id WHERE r.status='review' ORDER BY r.finished DESC LIMIT 50") as $r) echo "{$r['id']}  {$r['nick']}  {$r['track']}  {$r['car']}  ", t((int)$r['ms']), "  {$r['why']}  отметки: {$r['marks']}\n";
            break;
        case 'ok':
        case 'hide':
            $r = q("SELECT * FROM runs WHERE id=? AND status<>'run'", [$a])->fetch();
            if (!$r) throw new Fail('Такого заезда нет');
            atomic(db(), function () use ($cmd, $r) {
                $was = best((int)$r['user_id'], $r['track'], $r['car']);
                $ok = late((int)$r['finished']) ? 'late' : 'ok'; // финиш после срока в таблицу не попадает
                q('UPDATE runs SET status=? WHERE id=?', [$cmd === 'ok' ? $ok : 'hidden', $r['id']]);
                if ($cmd === 'ok') award($r['id'], $ok === 'ok' && ($was === null || $r['ms'] < $was));
            });
            done("$cmd $a");
            break;
        case 'pass':
            $u = who($a);
            $p = substr(strtr(base64_encode(random_bytes(9)), '+/=', 'xyz'), 0, 10);
            q('UPDATE users SET pass=? WHERE id=?', [password_hash($p, PASSWORD_DEFAULT), $u['id']]);
            q('DELETE FROM sessions WHERE user_id=?', [$u['id']]);
            done("новый пароль для {$u['nick']}");
            echo "Пароль: $p\n";
            break;
        case 'nick':
            $n = nick_clean($b);
            if (!q('UPDATE users SET nick=?, nick_key=? WHERE nick_key=?', [$n, nick_key($n), nick_key($a)])->rowCount()) throw new Fail('Такого ника нет');
            done("ник $a -> $n");
            break;
        case 'delete':
            $u = who($a);
            q('DELETE FROM users WHERE id=?', [$u['id']]);
            foreach (glob(data_dir() . '/otzyvy/*.jpg') ?: [] as $f) if (!q("SELECT 1 FROM reviews WHERE id=? AND status='wait'", [basename($f, '.jpg')])->fetch()) unlink($f);
            done("удалён участник {$u['id']}");
            break;
        case 'admin':
            $u = q('SELECT * FROM users WHERE nick_key=?', [nick_key($a)])->fetch() ?: who($a);
            q('UPDATE users SET admin=1-admin WHERE id=?', [$u['id']]);
            done("проверка отзывов, {$u['nick']}: " . ($u['admin'] ? 'снята' : 'дана'));
            break;
        case 'reviews':
            foreach (review_list() as $r) echo "{$r['id']}  {$r['site']}  {$r['nick']}  ", date('d.m H:i', (int)$r['at']), $r['same'] ? "  такой снимок уже присылали" : '', "\n";
            break;
        case 'otzyv':
            if (!in_array($a, ['ok', 'no'], true)) throw new Fail('Напишите ok или no');
            review_decide($b, $a === 'ok', 0);
            done("отзыв $b $a");
            break;
        case 'backup':
            if ($a === '' || file_exists($a)) throw new Fail('Укажите новое имя файла');
            q('VACUUM INTO ?', [$a]);
            chmod($a, 0600);
            done("копия $a");
            break;
        default:
            echo implode('', array_slice(file(__FILE__), 2, 11));
    }
} catch (Fail $e) {
    fwrite(STDERR, $e->getMessage() . "\n");
    exit(1);
}
