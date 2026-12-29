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
        $imgId = trim((string)($_GET['img'] ?? ''));
        if ($imgId !== '') {
            $safeId = preg_replace('/[^a-zA-Z0-9_\-]/', '', $imgId);
            foreach (['jpg', 'png', 'webp'] as $ext) {
                $p = $uploadDir . '/' . $safeId . '.' . $ext;
                if (file_exists($p)) {
                    $mime = $ext === 'png' ? 'image/png' : ($ext === 'webp' ? 'image/webp' : 'image/jpeg');
                    header('Content-Type: ' . $mime);
                    header('Cache-Control: public, max-age=86400');
                    readfile($p);
                    exit;
                }
            }
            $blobSnap = getSnapshot('spm_photo_blob_' . $safeId);
            if ($blobSnap && is_array($blobSnap['payload']) && !empty($blobSnap['payload']['b64'])) {
                $mime = (string)($blobSnap['payload']['mime'] ?? 'image/jpeg');
                header('Content-Type: ' . $mime);
                header('Cache-Control: public, max-age=86400');
                echo base64_decode($blobSnap['payload']['b64']);
                exit;
            }
            http_response_code(404);
            exit;
        }

        $all = $loadAll();
        $hlSnap = getSnapshot('spm_unit_highlights');
        $highlights = ($hlSnap && is_array($hlSnap['payload'])) ? $hlSnap['payload'] : new stdClass();
        $month = strtolower(trim((string)($_GET['month'] ?? '')));
        if ($month !== '' && $month !== 'all') {
            $filtered = array_values(array_filter($all, function ($item) use ($month) {
                return strtolower((string)($item['month'] ?? '')) === $month;
            }));
            echo json_encode(['ok' => true, 'photos' => $filtered, 'highlights' => $highlights]);
            exit;
        }
        echo json_encode(['ok' => true, 'photos' => array_values($all), 'highlights' => $highlights]);
        exit;
    }

    if ($method === 'POST') {
        $body = readJsonBody();
        $action = strtolower(trim((string)($body['action'] ?? 'create')));
        $month = strtolower(trim((string)($body['month'] ?? '')));
        $rowKey = strtolower(trim((string)($body['rowKey'] ?? '')));
        $imageData = (string)($body['imageData'] ?? '');
        $caption = trim((string)($body['caption'] ?? 'Dokumentasi Aktivitas Cabang'));
        $activity = trim((string)($body['activity'] ?? 'RESIDENSIAL & FOA'));
        $location = trim((string)($body['location'] ?? 'Kiaracondong'));
        $dateText = trim((string)($body['dateText'] ?? ''));

        $saveUploadedImage = function ($imgStr, $mKey) use ($uploadDir) {
            if (!preg_match('/^data:image\/(png|jpe?g|webp);base64,(.+)$/i', $imgStr, $m)) {
                return [null, 'Format gambar harus JPG, PNG, atau WEBP'];
            }
            $ext = strtolower($m[1]);
            if ($ext === 'jpeg') $ext = 'jpg';
            $bin = base64_decode($m[2]);
            if ($bin === false || strlen($bin) < 100) {
                return [null, 'Data gambar tidak valid'];
            }
            if (!is_dir($uploadDir)) @mkdir($uploadDir, 0755, true);
            $id = 'spm_' . preg_replace('/[^a-z0-9]/', '', $mKey) . '_' . date('YmdHis') . '_' . bin2hex(random_bytes(3));
            $fileName = $id . '.' . $ext;
            if (file_put_contents($uploadDir . '/' . $fileName, $bin) === false) {
                // ignore file write error if MySQL blob succeeds
            }
            $mime = $ext === 'png' ? 'image/png' : ($ext === 'webp' ? 'image/webp' : 'image/jpeg');
            saveSnapshot('spm_photo_blob_' . $id, ['mime' => $mime, 'b64' => base64_encode($bin)], 'spm_photo_blob');
            return [['id' => $id, 'url' => '/api/market-issues?__spm_photos=1&img=' . $id], null];
        };

        if ($action === 'save_highlight') {
            $distKey = strtolower(trim((string)($body['distKey'] ?? '')));
            if ($distKey === '') {
                http_response_code(400);
                echo json_encode(['ok' => false, 'error' => 'distKey wajib diisi']);
                exit;
            }
            $hlKey = ($month !== '' ? ($month . '|' . $distKey) : $distKey);
            $hlSnap = getSnapshot('spm_unit_highlights');
            $highlights = ($hlSnap && is_array($hlSnap['payload'])) ? $hlSnap['payload'] : [];
            $hidden = !empty($body['hidden']);
            if ($hidden) {
                $highlights[$hlKey] = ['hidden' => true, 'updatedAt' => date('c')];
            } else {
                $highlights[$hlKey] = [
                    'unit' => trim((string)($body['unit'] ?? '')),
                    'reason' => trim((string)($body['reason'] ?? '')),
                    'hidden' => false,
                    'updatedAt' => date('c')
                ];
            }
            $saved = saveSnapshot('spm_unit_highlights', $highlights, 'spm_unit_highlights');
            echo json_encode(['ok' => true, 'savedDb' => $saved, 'highlights' => $highlights]);
            exit;
        }

        if ($action === 'hide_sft') {
            $sftId = trim((string)($body['sftId'] ?? ''));
            if ($month === '' || $sftId === '') {
                http_response_code(400);
                echo json_encode(['ok' => false, 'error' => 'Bulan dan sftId wajib diisi']);
                exit;
            }
            $all = $loadAll();
            $all = array_values(array_filter($all, function ($it) use ($month, $sftId) {
                return !(strtolower((string)($it['month'] ?? '')) === $month && ((string)($it['hiddenSftId'] ?? '') === $sftId || (string)($it['replacesSftId'] ?? '') === $sftId));
            }));
            array_unshift($all, [
                'id' => 'hidden_' . $month . '_' . md5($sftId),
                'month' => $month,
                'hiddenSftId' => $sftId,
                'createdAt' => date('c')
            ]);
            $saved = $saveAll($all);
            echo json_encode(['ok' => true, 'savedDb' => $saved]);
            exit;
        }

        if ($action === 'update') {
            $targetId = trim((string)($body['id'] ?? ''));
            $replacesSftId = trim((string)($body['replacesSftId'] ?? ''));
            $fallbackUrl = trim((string)($body['existingUrl'] ?? ''));
            $all = $loadAll();

            $newUrl = $fallbackUrl;
            if ($imageData !== '') {
                [$savedImg, $err] = $saveUploadedImage($imageData, $month !== '' ? $month : 'spm');
                if ($err) {
                    http_response_code(400);
                    echo json_encode(['ok' => false, 'error' => $err]);
                    exit;
                }
                $newUrl = $savedImg['url'];
            }

            $updated = false;
            foreach ($all as &$it) {
                $matchId = ($targetId !== '' && (string)($it['id'] ?? '') === $targetId);
                $matchSft = ($replacesSftId !== '' && (string)($it['replacesSftId'] ?? '') === $replacesSftId && strtolower((string)($it['month'] ?? '')) === $month);
                if ($matchId || $matchSft) {
                    if ($imageData !== '' && !empty($it['url']) && strpos((string)$it['url'], 'uploads/spm/') === 0) {
                        $oldFile = $rootDir . '/' . $it['url'];
                        if (file_exists($oldFile)) @unlink($oldFile);
                    }
                    if ($newUrl !== '') $it['url'] = $newUrl;
                    if ($rowKey !== '') $it['rowKey'] = $rowKey;
                    if ($caption !== '') $it['caption'] = $caption;
                    if ($location !== '') $it['location'] = $location;
                    if ($activity !== '') $it['activity'] = $activity;
                    if ($dateText !== '') $it['dateText'] = $dateText;
                    $it['updatedAt'] = date('c');
                    $updated = true;
                    $savedItem = $it;
                    break;
                }
            }
            unset($it);

            if (!$updated) {
                if ($month === '' || $newUrl === '') {
                    http_response_code(400);
                    echo json_encode(['ok' => false, 'error' => 'Data foto tidak lengkap untuk disimpan']);
                    exit;
                }
                $savedItem = [
                    'id' => 'spm_edit_' . preg_replace('/[^a-z0-9]/', '', $month) . '_' . date('YmdHis') . '_' . bin2hex(random_bytes(3)),
                    'month' => $month,
                    'rowKey' => $rowKey,
                    'url' => $newUrl,
                    'caption' => $caption !== '' ? $caption : 'Dokumentasi Aktivitas Cabang',
                    'activity' => $activity !== '' ? $activity : 'RESIDENSIAL & FOA',
                    'location' => $location !== '' ? $location : 'Kiaracondong',
                    'dateText' => $dateText,
                    'replacesSftId' => $replacesSftId !== '' ? $replacesSftId : null,
                    'source' => 'spm_upload',
                    'createdAt' => date('c')
                ];
                array_unshift($all, $savedItem);
            }

            $saved = $saveAll($all);
            echo json_encode(['ok' => true, 'savedDb' => $saved, 'photo' => $savedItem]);
            exit;
        }

        if ($month === '' || $imageData === '') {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'Bulan dan foto wajib diisi']);
            exit;
        }

        [$savedImg, $err] = $saveUploadedImage($imageData, $month);
        if ($err) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => $err]);
            exit;
        }

        $item = [
            'id' => $savedImg['id'],
            'month' => $month,
            'rowKey' => $rowKey,
            'url' => $savedImg['url'],
            'caption' => $caption !== '' ? $caption : 'Dokumentasi Aktivitas Cabang',
            'activity' => $activity !== '' ? $activity : 'RESIDENSIAL & FOA',
            'location' => $location !== '' ? $location : 'Kiaracondong',
            'dateText' => $dateText,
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
