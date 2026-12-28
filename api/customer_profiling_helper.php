<?php
/**
 * Live Google Sheet Customer Profiling (1OZfxVhWvgGo2HVI8RQ8PwTiNXKcAnHp3SKCoSdCdeCQ)
 * parser & cache untuk Hostinger PHP
 */

function cpFetchCsv(string $url): string {
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS      => 5,
            CURLOPT_TIMEOUT        => 15,
            CURLOPT_USERAGENT      => 'Mozilla/5.0',
        ]);
        $data = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err  = curl_error($ch);
        curl_close($ch);
        if ($data !== false && $code < 400) {
            return (string)$data;
        }
        throw new RuntimeException($err ?: "HTTP $code");
    }
    $ctx = stream_context_create([
        'http' => ['method' => 'GET', 'timeout' => 15, 'header' => "User-Agent: Mozilla/5.0\r\n"]
    ]);
    $data = @file_get_contents($url, false, $ctx);
    if ($data === false) {
        throw new RuntimeException('Gagal mengambil sheet Customer Profiling');
    }
    return $data;
}

function handleCustomerProfilingRequest(): void {
    $spreadsheetId = '1OZfxVhWvgGo2HVI8RQ8PwTiNXKcAnHp3SKCoSdCdeCQ';
    $spreadsheetUrl = "https://docs.google.com/spreadsheets/d/{$spreadsheetId}/edit?usp=sharing";
    $force = (($_GET['refresh'] ?? '') === '1' || ($_GET['sync'] ?? '') === 'true');
    $cacheKey = 'customer_profiling';

    $snap = getSnapshot($cacheKey);
    $cached = is_array($snap['payload'] ?? null) ? $snap['payload'] : null;
    $cachedTs = !empty($snap['updated_at']) ? strtotime((string)$snap['updated_at']) : 0;

    if (!$force && $cached && !empty($cached['ok']) && isset($cached['records']) && (time() - $cachedTs < 300)) {
        echo json_encode($cached, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    try {
        $csvUrl = "https://docs.google.com/spreadsheets/d/{$spreadsheetId}/export?format=csv";
        $csv = cpFetchCsv($csvUrl);

        $fp = fopen('php://temp', 'r+');
        fwrite($fp, $csv);
        rewind($fp);
        $rows = [];
        while (($row = fgetcsv($fp)) !== false) {
            if (!is_array($row)) continue;
            $hasNonEmpty = false;
            foreach ($row as $cell) {
                if (trim((string)$cell) !== '') { $hasNonEmpty = true; break; }
            }
            if ($hasNonEmpty) $rows[] = $row;
        }
        fclose($fp);

        if (count($rows) < 2) {
            echo json_encode(['ok' => true, 'records' => [], 'total' => 0], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }

        $records = [];
        $nRows = count($rows);
        for ($i = 1; $i < $nRows; $i++) {
            $c = $rows[$i];
            $customer = trim((string)($c[2] ?? ''));
            $sales    = trim((string)($c[1] ?? ''));
            if ($customer === '' && $sales === '') continue;

            $records[] = [
                'no'              => count($records) + 1,
                'timestamp'       => trim((string)($c[0] ?? '')),
                'sales'           => $sales,
                'customer'        => $customer,
                'age'             => trim((string)($c[3] ?? '')),
                'job'             => trim((string)($c[4] ?? '')),
                'income'          => trim((string)($c[5] ?? '')),
                'expense'         => trim((string)($c[6] ?? '')),
                'gender'          => trim((string)($c[7] ?? '')),
                'phone'           => trim((string)($c[8] ?? '')),
                'distance'        => trim((string)($c[9] ?? '')),
                'address'         => trim((string)($c[10] ?? '')),
                'district'        => trim((string)($c[11] ?? '')),
                'hasNonToyota'    => trim((string)($c[12] ?? '')),
                'carCount'        => trim((string)($c[13] ?? '')),
                'car1Brand'       => trim((string)($c[14] ?? '')),
                'car1UserGen'     => trim((string)($c[15] ?? '')),
                'interestedModel' => trim((string)($c[16] ?? '')),
                'payment'         => trim((string)($c[17] ?? '')),
                'motive'          => trim((string)($c[18] ?? '')),
                'spkStatus'       => trim((string)($c[19] ?? '')),
                'spkNo'           => trim((string)($c[20] ?? '')),
                'car1User'        => trim((string)($c[21] ?? '')),
                'car2UserGen'     => trim((string)($c[22] ?? '')),
                'car2Brand'       => trim((string)($c[23] ?? '')),
                'car2User'        => trim((string)($c[24] ?? '')),
            ];
        }

        $payload = [
            'ok'             => true,
            'spreadsheetUrl' => $spreadsheetUrl,
            'syncedAt'       => gmdate('c'),
            'total'          => count($records),
            'records'        => $records,
        ];
        saveSnapshot($cacheKey, $payload, 'google_sheets_customer_profiling');
        echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    } catch (Throwable $e) {
        if ($cached && !empty($cached['ok']) && isset($cached['records'])) {
            echo json_encode($cached, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }
        http_response_code(500);
        echo json_encode(['ok' => false, 'error' => $e->getMessage()]);
        exit;
    }
}
