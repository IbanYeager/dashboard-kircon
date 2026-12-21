<?php
/**
 * Seeder seluruh file JSON di data/ dan bengkel/data/ ke tabel MySQL dashboard_snapshots.
 * Jalankan via browser: https://kircon146.id/api/seed_all.php?run=1
 */
require_once __DIR__ . '/db.php';

header('Content-Type: application/json; charset=utf-8');

if (($_GET['run'] ?? '') !== '1') {
    echo json_encode(['ok' => false, 'message' => 'Tambahkan ?run=1 untuk menjalankan seed ke MySQL']);
    exit;
}

$pdo = getDbConnection();
if (!$pdo) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'message' => 'Koneksi MySQL gagal. Cek api/config.php']);
    exit;
}

$rootDir = dirname(__DIR__);
$targets = [];

// 1. Scan data/*.json
foreach (glob($rootDir . '/data/*.json') ?: [] as $file) {
    $key = basename($file, '.json');
    $targets[] = ['key' => $key, 'file' => $file];
}

// 2. Scan bengkel/data/*.json (prefix bengkel_ untuk menghindari bentrok nama)
foreach (glob($rootDir . '/bengkel/data/*.json') ?: [] as $file) {
    $base = basename($file, '.json');
    $key = str_starts_with($base, 'bengkel_') ? $base : 'bengkel_' . $base;
    $targets[] = ['key' => $key, 'file' => $file];
}

$seeded = [];
$failed = [];

foreach ($targets as $t) {
    $raw = @file_get_contents($t['file']);
    if ($raw === false) {
        $failed[] = ['key' => $t['key'], 'reason' => 'read_failed'];
        continue;
    }
    $decoded = json_decode($raw, true);
    if (json_last_error() !== JSON_ERROR_NONE) {
        $failed[] = ['key' => $t['key'], 'reason' => 'invalid_json'];
        continue;
    }
    $ok = saveSnapshot($t['key'], $raw, 'initial_seed_json');
    if ($ok) {
        $seeded[] = ['key' => $t['key'], 'bytes' => strlen($raw)];
    } else {
        $failed[] = ['key' => $t['key'], 'reason' => 'db_insert_failed_or_packet_limit', 'bytes' => strlen($raw)];
    }
}

echo json_encode([
    'ok' => true,
    'seeded_count' => count($seeded),
    'failed_count' => count($failed),
    'seeded' => $seeded,
    'failed' => $failed,
], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
