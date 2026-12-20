<?php
/**
 * Endpoint PIN Lock & Session Token (pengganti api/auth-pin.js untuk Hostinger PHP)
 */
require_once __DIR__ . '/db.php';

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-cache, no-store, must-revalidate');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    echo json_encode(['ok' => true]);
    exit;
}

$cfg = loadAppConfig();
$secretKey = $cfg['auth_secret'] ?? 'tunas-toyota-kc-auth-secret-key-2026-secure';
$defaultPin = $cfg['default_pin'] ?? '1993';

function base64UrlEncode(string $data): string {
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function base64UrlDecode(string $data): string {
    $pad = strlen($data) % 4;
    if ($pad) $data .= str_repeat('=', 4 - $pad);
    return base64_decode(strtr($data, '-_', '+/')) ?: '';
}

function createAuthToken(string $secretKey, int $hours = 12): string {
    $nowMs = (int)(microtime(true) * 1000);
    $payload = [
        'authorized' => true,
        'iat' => $nowMs,
        'exp' => $nowMs + ($hours * 3600 * 1000),
    ];
    $body = base64UrlEncode(json_encode($payload));
    $sig = hash_hmac('sha256', $body, $secretKey);
    return $body . '.' . $sig;
}

function verifyAuthToken(?string $token, string $secretKey): ?array {
    if (!$token || !is_string($token)) return null;
    $parts = explode('.', $token);
    if (count($parts) !== 2) return null;
    [$body, $sig] = $parts;
    $expectedSig = hash_hmac('sha256', $body, $secretKey);
    if (!hash_equals($expectedSig, $sig)) return null;
    $decoded = json_decode(base64UrlDecode($body), true);
    if (!is_array($decoded) || empty($decoded['authorized'])) return null;
    $nowMs = (int)(microtime(true) * 1000);
    if (($decoded['exp'] ?? 0) < $nowMs) return null;
    return $decoded;
}

function getStoredPin(string $defaultPin): string {
    $dbPin = getSetting('dashboard_pin', null);
    if ($dbPin !== null && trim($dbPin) !== '') {
        return trim($dbPin);
    }
    $pinFile = __DIR__ . '/.pin_secret.json';
    if (file_exists($pinFile)) {
        $data = json_decode(file_get_contents($pinFile), true);
        if (is_array($data) && !empty($data['pin'])) {
            return trim((string)$data['pin']);
        }
    }
    return trim($defaultPin);
}

$raw = file_get_contents('php://input');
$body = $raw ? json_decode($raw, true) : [];
if (!is_array($body)) $body = [];

$action = $body['action'] ?? $_GET['action'] ?? ($_SERVER['REQUEST_METHOD'] === 'GET' ? 'verify_token' : 'login');

if ($action === 'verify_token') {
    $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    $bearer = str_starts_with($authHeader, 'Bearer ') ? substr($authHeader, 7) : '';
    $token = $body['token'] ?? $_GET['token'] ?? $bearer;
    $payload = verifyAuthToken($token, $secretKey);
    if ($payload) {
        echo json_encode(['success' => true, 'valid' => true, 'expiresAt' => $payload['exp']]);
    } else {
        echo json_encode(['success' => true, 'valid' => false, 'message' => 'Sesi otorisasi telah berakhir atau tidak valid.']);
    }
    exit;
}

if ($action === 'login') {
    $inputPin = trim((string)($body['pin'] ?? ''));
    if ($inputPin === '') {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Harap masukkan PIN.']);
        exit;
    }
    $targetPin = getStoredPin($defaultPin);
    if (hash_equals(hash('sha256', $inputPin), hash('sha256', $targetPin))) {
        $token = createAuthToken($secretKey, 12);
        echo json_encode([
            'success' => true,
            'token' => $token,
            'expiresAt' => (int)(microtime(true) * 1000) + (12 * 3600 * 1000),
            'message' => 'PIN Otorisasi Berhasil Diverifikasi.',
        ]);
    } else {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'PIN salah. Silakan coba lagi.']);
    }
    exit;
}

if ($action === 'change_pin') {
    $oldPin = trim((string)($body['oldPin'] ?? ''));
    $newPin = trim((string)($body['newPin'] ?? ''));
    if ($oldPin === '' || strlen($newPin) < 4) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'PIN lama & PIN baru (min 4 karakter) wajib diisi.']);
        exit;
    }
    $targetPin = getStoredPin($defaultPin);
    if (!hash_equals(hash('sha256', $oldPin), hash('sha256', $targetPin))) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'PIN lama salah.']);
        exit;
    }
    $savedDb = setSetting('dashboard_pin', $newPin);
    $savedFile = @file_put_contents(__DIR__ . '/.pin_secret.json', json_encode(['pin' => $newPin, 'updatedAt' => date('c')]));
    if ($savedDb || $savedFile !== false) {
        echo json_encode(['success' => true, 'message' => 'PIN berhasil diperbarui.']);
    } else {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Gagal menyimpan PIN baru.']);
    }
    exit;
}

http_response_code(400);
echo json_encode(['success' => false, 'message' => 'Unknown action']);
