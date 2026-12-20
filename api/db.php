<?php
/**
 * MySQL PDO Helper untuk Hostinger (pengganti lib/db.js)
 */

function loadAppConfig(): array {
    static $cfg = null;
    if ($cfg !== null) return $cfg;
    $path = __DIR__ . '/config.php';
    if (file_exists($path)) {
        $loaded = require $path;
        if (is_array($loaded)) {
            $cfg = $loaded;
            return $cfg;
        }
    }
    $cfg = [
        'db_host' => 'localhost',
        'db_name' => '',
        'db_user' => '',
        'db_pass' => '',
        'db_charset' => 'utf8mb4',
        'auth_secret' => 'tunas-toyota-kc-auth-secret-key-2026-secure',
        'default_pin' => '1993',
    ];
    return $cfg;
}

function getDbConnection(): ?PDO {
    static $pdo = null;
    static $attempted = false;
    if ($attempted) return $pdo;
    $attempted = true;

    $cfg = loadAppConfig();
    if (empty($cfg['db_name']) || empty($cfg['db_user'])) {
        return null;
    }

    $dsn = sprintf(
        'mysql:host=%s;dbname=%s;charset=%s',
        $cfg['db_host'],
        $cfg['db_name'],
        $cfg['db_charset'] ?? 'utf8mb4'
    );

    try {
        $pdo = new PDO($dsn, $cfg['db_user'], $cfg['db_pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    } catch (Throwable $e) {
        error_log('[DB] Connection warning: ' . $e->getMessage());
        $pdo = null;
    }
    return $pdo;
}

function getSnapshot(string $key): ?array {
    $pdo = getDbConnection();
    if (!$pdo) return null;
    try {
        $stmt = $pdo->prepare('SELECT payload, source, updated_at FROM dashboard_snapshots WHERE snapshot_key = ? LIMIT 1');
        $stmt->execute([$key]);
        $row = $stmt->fetch();
        if ($row && isset($row['payload'])) {
            $decoded = json_decode($row['payload'], true);
            if (json_last_error() === JSON_ERROR_NONE) {
                return [
                    'payload' => $decoded,
                    'source' => $row['source'] ?? 'mysql',
                    'updated_at' => $row['updated_at'] ?? null,
                ];
            }
        }
    } catch (Throwable $e) {
        error_log("[DB] getSnapshot($key) warning: " . $e->getMessage());
    }
    return null;
}

function saveSnapshot(string $key, $payload, string $source = 'hostinger_mysql'): bool {
    $pdo = getDbConnection();
    if (!$pdo) return false;
    try {
        $json = is_string($payload) ? $payload : json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $stmt = $pdo->prepare(
            'INSERT INTO dashboard_snapshots (snapshot_key, payload, source, updated_at)
             VALUES (?, ?, ?, NOW())
             ON DUPLICATE KEY UPDATE
               payload = VALUES(payload),
               source = VALUES(source),
               updated_at = NOW()'
        );
        return $stmt->execute([$key, $json, $source]);
    } catch (Throwable $e) {
        error_log("[DB] saveSnapshot($key) warning: " . $e->getMessage());
        return false;
    }
}

function getSetting(string $key, ?string $default = null): ?string {
    $pdo = getDbConnection();
    if (!$pdo) return $default;
    try {
        $stmt = $pdo->prepare('SELECT setting_value FROM dashboard_settings WHERE setting_key = ? LIMIT 1');
        $stmt->execute([$key]);
        $row = $stmt->fetch();
        if ($row && isset($row['setting_value'])) {
            return (string)$row['setting_value'];
        }
    } catch (Throwable $e) {
        error_log("[DB] getSetting($key) warning: " . $e->getMessage());
    }
    return $default;
}

function setSetting(string $key, string $value): bool {
    $pdo = getDbConnection();
    if (!$pdo) return false;
    try {
        $stmt = $pdo->prepare(
            'INSERT INTO dashboard_settings (setting_key, setting_value, updated_at)
             VALUES (?, ?, NOW())
             ON DUPLICATE KEY UPDATE
               setting_value = VALUES(setting_value),
               updated_at = NOW()'
        );
        return $stmt->execute([$key, $value]);
    } catch (Throwable $e) {
        error_log("[DB] setSetting($key) warning: " . $e->getMessage());
        return false;
    }
}
