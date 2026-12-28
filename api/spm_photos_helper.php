<?php
// api/spm_photos_helper.php
// Menyimpan & mengelola foto bukti aktivitas SPM per bulan (MySQL snapshot + uploads/spm/)

function handleSpmPhotosRequest($rootDir, $method) {
    $snapKey = 'spm_activity_photos';
    $fallbackPath = $rootDir . '/data/spm_activity_photos.json';
    $uploadDir = $rootDir . '/uploads/spm';

    $loadAll = function () use ($snapKey, $fallbackPath) {
        $snap = getSnapshot($snapKey);
        if ($snap && is_array($snap['payload'])) {
            return $snap['payload'];
        }
        if (file_exists($fallbackPath)) {
            $json = json_decode(file_get_contents($fallbackPath), true);
            if (is_array($json)) return $json;
        }
        return [];
    };

    $saveAll = function ($data) use ($snapKey, $fallbackPath) {
        $dir = dirname($fallbackPath);
        if (!is_dir($dir)) @mkdir($dir, 0755, true);
        @file_put_contents($fallbackPath, json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
        return saveSnapshot($snapKey, $data, 'spm_photos_api');
    };

    if ($method === 'GET') {
        $all = $loadAll();
        $month = strtolower(trim((string)($_GET['month'] ?? '')));
        if ($month !== '' && $month !== 'all') {
            $filtered = array_values(array_filter($all, function ($item) use ($month) {
                return strtolower((string)($item['month'] ?? '')) === $month;
            }));
            echo json_encode(['ok' => true, 'photos' => $filtered]);
            exit;
        }
        echo json_encode(['ok' => true, 'photos' => array_values($all)]);
        exit;
    }

    if ($method === 'POST') {
        $body = readJsonBody();
        $month = strtolower(trim((string)($body['month'] ?? '')));
        $imageData = (string)($body['imageData'] ?? '');
        $caption = trim((string)($body['caption'] ?? 'Dokumentasi Aktivitas Cabang'));
        $activity = trim((string)($body['activity'] ?? 'RESIDENSIAL & FOA'));
        $location = trim((string)($body['location'] ?? 'Kiaracondong'));

        if ($month === '' || $imageData === '') {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'Bulan dan foto wajib diisi']);
            exit;
        }

        if (!preg_match('/^data:image\/(png|jpe?g|webp);base64,(.+)$/i', $imageData, $m)) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'Format gambar harus JPG, PNG, atau WEBP']);
            exit;
        }

        $ext = strtolower($m[1]);
        if ($ext === 'jpeg') $ext = 'jpg';
        $bin = base64_decode($m[2]);
        if ($bin === false || strlen($bin) < 100) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'Data gambar tidak valid']);
            exit;
        }

        if (!is_dir($uploadDir)) {
            @mkdir($uploadDir, 0755, true);
        }

        $id = 'spm_' . preg_replace('/[^a-z0-9]/', '', $month) . '_' . date('YmdHis') . '_' . bin2hex(random_bytes(3));
        $fileName = $id . '.' . $ext;
        $filePath = $uploadDir . '/' . $fileName;

        if (file_put_contents($filePath, $bin) === false) {
            http_response_code(500);
            echo json_encode(['ok' => false, 'error' => 'Gagal menyimpan file gambar di server']);
            exit;
        }

        $item = [
            'id' => $id,
            'month' => $month,
            'url' => 'uploads/spm/' . $fileName,
            'caption' => $caption !== '' ? $caption : 'Dokumentasi Aktivitas Cabang',
            'activity' => $activity !== '' ? $activity : 'RESIDENSIAL & FOA',
            'location' => $location !== '' ? $location : 'Kiaracondong',
            'source' => 'spm_upload',
            'createdAt' => date('c')
        ];

        $all = $loadAll();
        array_unshift($all, $item);
        $saved = $saveAll($all);

        echo json_encode(['ok' => true, 'savedDb' => $saved, 'photo' => $item]);
        exit;
    }

    if ($method === 'DELETE') {
        $body = readJsonBody();
        $delId = trim((string)($_GET['id'] ?? $body['id'] ?? ''));
        if ($delId === '') {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'ID foto diperlukan']);
            exit;
        }

        $all = $loadAll();
        $kept = [];
        $deletedUrl = '';
        foreach ($all as $item) {
            if ((string)($item['id'] ?? '') === $delId) {
                $deletedUrl = (string)($item['url'] ?? '');
                continue;
            }
            $kept[] = $item;
        }

        if ($deletedUrl !== '' && strpos($deletedUrl, 'uploads/spm/') === 0) {
            $localFile = $rootDir . '/' . $deletedUrl;
            if (file_exists($localFile)) @unlink($localFile);
        }

        $saved = $saveAll($kept);
        echo json_encode(['ok' => true, 'savedDb' => $saved]);
        exit;
    }

    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'Method not allowed']);
    exit;
}
