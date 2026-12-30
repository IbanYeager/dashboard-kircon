<?php
/**
 * Unified API Router untuk Hostinger (Apache + PHP + MySQL)
 * Menggantikan api/*.js & vercel.json rewrites secara otomatis.
 */
require_once __DIR__ . '/db.php';

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-cache, no-store, must-revalidate');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') {
    http_response_code(200);
    echo json_encode(['ok' => true]);
    exit;
}

$endpoint = trim((string)($_GET['__endpoint'] ?? ''));
if ($endpoint === '') {
    $uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    $uriPath = preg_replace('#^/bengkel/api/#', '', $uriPath);
    $uriPath = preg_replace('#^/api/#', '', $uriPath);
    $endpoint = trim($uriPath, '/');
}

$endpoint = trim($endpoint, '/');
$endpoint = preg_replace('/\.php$/', '', $endpoint);

if ($endpoint === 'auth-pin') {
    require __DIR__ . '/auth-pin.php';
    exit;
}

$rootDir = dirname(__DIR__);

if ($endpoint === 'fu-database' && $method === 'GET') {
    try {
        require_once __DIR__ . '/fu_database_helper.php';
        handleFuDatabaseRequest($rootDir);
    } catch (Throwable $e) {
        http_response_code(500);
        echo json_encode(['ok' => false, 'err' => $e->getMessage()]);
        exit;
    }
}

if ($endpoint === 'ar-data' && $method === 'GET' && ($_GET['type'] ?? '') === 'booking-calendar') {
    require_once __DIR__ . '/booking_calendar_helper.php';
    handleBookingCalendarRequest();
}

if ($endpoint === 'olx-data' && $method === 'GET') {
    require_once __DIR__ . '/olx_helper.php';
    handleOlxDataRequest($rootDir);
}

if ($endpoint === 'carex-rekap' && $method === 'GET') {
    require_once __DIR__ . '/carex_rekap_helper.php';
    handleCarexRekapRequest($rootDir);
}

if ($endpoint === 'sales-data' && $method === 'GET') {
    require_once __DIR__ . '/sales_spm_sync_helper.php';
    handleSalesDataSyncRequest($rootDir);
}

if ($endpoint === 'spm-data' && $method === 'GET') {
    require_once __DIR__ . '/sales_spm_sync_helper.php';
    handleSpmDataSyncRequest($rootDir);
}

// Pemetaan endpoint -> [snapshot_key, fallback_json_paths]
$ENDPOINT_MAP = [
    'ar-data'            => ['ar_data', ['data/ar_data.json', 'bengkel/data/ar_data.json']],
    'finance-data'       => ['finance_epicor_2026', ['data/finance_epicor_2026.json']],
    'fu-database'        => ['fu_database', ['data/fu_database.json']],
    'olx-data'           => ['olx_tradein_analytics', ['data/olx_tradein_analytics.json']],
    'one-account'        => ['one_account_data', ['data/one_account_data.json']],
    'pameran-data'       => ['pameran_data', ['data/pameran_data.json']],
    'polreg-data'        => ['polreg_districts', ['data/polreg_districts.json']],
    'prospect-data'      => ['prospect_data', ['data/prospect_data.json']],
    'tbp-data'           => ['tbp_kontes', ['data/tbp_kontes.json']],
    'tco-data'           => ['tco_target_data', ['data/tco_target_data.json']],
    'sales-data'         => ['sales_data', ['data/sales_data.json']],
    'spm-data'           => ['spm_activity_data', ['data/spm_activity_data.json']],
    'spm-fleet'          => ['spm_fleet', ['data/spm_fleet.json', 'ryan/data/spm_fleet.json']],
    'target-model'       => ['target_per_model', ['data/target_per_model.json']],
    'tiktok-data'        => ['live_tiktok_data', ['data/live_tiktok_data.json']],
    'carex-rekap'        => ['carex_rekap', ['data/carex_rekap.json']],
    'controlling-data'   => ['controlling_data', ['data/controlling_data.json']],
    'market-issues'      => ['market_issues', ['data/market_issues.json']],
];

function readJsonBody(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) return [];
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function readLocalFallback(string $rootDir, array $relPaths) {
    foreach ($relPaths as $rel) {
        $full = $rootDir . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $rel);
        if (file_exists($full)) {
            $raw = file_get_contents($full);
            $decoded = json_decode($raw, true);
            if (json_last_error() === JSON_ERROR_NONE) {
                return $decoded;
            }
        }
    }
    return null;
}

function serveSnapshotOrFallback(string $key, string $rootDir, array $fallbackPaths): void {
    $snap = getSnapshot($key);
    if ($snap && isset($snap['payload'])) {
        header('X-Cache: MYSQL-HIT');
        echo json_encode($snap['payload'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }
    $local = readLocalFallback($rootDir, $fallbackPaths);
    if ($local !== null) {
        // Auto-seed ke MySQL saat pertama kali diakses agar tersimpan di database
        saveSnapshot($key, $local, 'auto_seed_json');
        header('X-Cache: LOCAL-JSON-SEEDED');
        echo json_encode($local, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }
    http_response_code(404);
    echo json_encode(['error' => 'Data not found', 'key' => $key]);
    exit;
}

// 1. /api/snapshot & /bengkel/api/snapshot & /api/market-issues?__snapshot=1
if ($endpoint === 'snapshot' || isset($_GET['__snapshot'])) {
    $key = trim((string)($_GET['key'] ?? ''));
    if ($key === '' || !preg_match('/^[a-z0-9_-]{2,64}$/i', $key)) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid or missing snapshot key']);
        exit;
    }

    $cleanKey = preg_replace('/^bengkel_/', '', $key);
    $fallbacks = [
        "bengkel/data/{$cleanKey}.json",
        "data/{$cleanKey}.json",
        "bengkel/data/{$key}.json",
        "data/{$key}.json",
    ];

    if ($method === 'GET') {
        serveSnapshotOrFallback($key, $rootDir, $fallbacks);
    }

    if ($method === 'POST') {
        $body = readJsonBody();
        $payload = $body['payload'] ?? $body;
        $source = (string)($body['source'] ?? 'hostinger_client');
        $saved = saveSnapshot($key, $payload, $source);
        echo json_encode(['ok' => true, 'savedDb' => $saved, 'key' => $key]);
        exit;
    }
}

// 2. /api/spm-photos direct endpoint
if ($endpoint === 'spm-photos') {
    require_once __DIR__ . '/spm_photos_helper.php';
    handleSpmPhotosRequest($rootDir, $method);
}

// 2b. /api/market-issues sub-handlers via query flags (sesuai vercel.json)
if ($endpoint === 'market-issues') {
    if (isset($_GET['__controlling']))       $endpoint = 'controlling-data';
    elseif (isset($_GET['__spm']))           $endpoint = 'spm-data';
    elseif (isset($_GET['__spm_photos'])) {
        require_once __DIR__ . '/spm_photos_helper.php';
        handleSpmPhotosRequest($rootDir, $method);
    }
    elseif (isset($_GET['__sales']))         $endpoint = 'sales-data';
    elseif (isset($_GET['__target']))        $endpoint = 'target-model';
    elseif (isset($_GET['__tiktok']))        $endpoint = 'tiktok-data';
    elseif (isset($_GET['__carex']))         $endpoint = 'carex-rekap';
    elseif (isset($_GET['__asuransi'])) {
        require_once __DIR__ . '/asuransi_helper.php';
        handleAsuransiRequest();
    }
    elseif (isset($_GET['__customer_profiling'])) {
        if ($method === 'GET') {
            require_once __DIR__ . '/customer_profiling_helper.php';
            handleCustomerProfilingRequest();
        }
        $snapKey = 'customer_profiling';
        $body = readJsonBody();
        $saved = saveSnapshot($snapKey, $body, 'customer_profiling_editor');
        echo json_encode(['ok' => true, 'savedDb' => $saved]);
        exit;
    }
    require_once __DIR__ . '/market_issues_helper.php';
    handleMarketIssuesRequest($rootDir, $method);
}

// 3. Standard endpoints mapped in $ENDPOINT_MAP
if (isset($ENDPOINT_MAP[$endpoint])) {
    [$snapKey, $fallbacks] = $ENDPOINT_MAP[$endpoint];

    if ($method === 'GET') {
        serveSnapshotOrFallback($snapKey, $rootDir, $fallbacks);
    }

    if ($method === 'POST') {
        $body = readJsonBody();
        $current = getSnapshot($snapKey)['payload'] ?? readLocalFallback($rootDir, $fallbacks) ?? [];
        if ($endpoint === 'market-issues' && is_array($current) && isset($body['key']) && array_key_exists('value', $body)) {
            $current[(string)$body['key']] = $body['value'];
            $toSave = $current;
        } else {
            $toSave = $body['payload'] ?? $body;
        }
        $saved = saveSnapshot($snapKey, $toSave, 'hostinger_api_post');
        echo json_encode(['ok' => true, 'savedDb' => $saved, 'key' => $snapKey]);
        exit;
    }

    if ($method === 'DELETE' && $endpoint === 'market-issues') {
        $body = readJsonBody();
        $delKey = trim((string)($_GET['key'] ?? $body['key'] ?? ''));
        $current = getSnapshot($snapKey)['payload'] ?? readLocalFallback($rootDir, $fallbacks) ?? [];
        if ($delKey !== '' && is_array($current) && array_key_exists($delKey, $current)) {
            unset($current[$delKey]);
            saveSnapshot($snapKey, $current, 'hostinger_api_delete');
        }
        echo json_encode(['ok' => true]);
        exit;
    }
}

http_response_code(404);
echo json_encode(['error' => 'API endpoint not found', 'endpoint' => $endpoint]);
