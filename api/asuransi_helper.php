<?php
/**
 * Live Google Sheet Asuransi (gid=138447456) parser & cache untuk Hostinger PHP
 */

function asuransiFetchCsv(string $url): string {
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS      => 5,
            CURLOPT_TIMEOUT        => 12,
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
        'http' => [
            'method' => 'GET',
            'timeout' => 12,
            'header' => "User-Agent: Mozilla/5.0\r\n",
        ],
    ]);
    $data = @file_get_contents($url, false, $ctx);
    if ($data === false) {
        throw new RuntimeException('Failed fetching Asuransi CSV');
    }
    return $data;
}

function asuransiParseCsv(string $csv): array {
    $fp = fopen('php://temp', 'r+');
    fwrite($fp, $csv);
    rewind($fp);
    $rows = [];
    while (($row = fgetcsv($fp)) !== false) {
        $rows[] = $row;
    }
    fclose($fp);
    return $rows;
}

function asuransiClassify(?string $raw): string {
    $s = strtoupper(trim((string)$raw));
    if ($s === '' || $s === '-' || strpos($s, 'TIDAK ASURANSI') !== false || $s === 'NO INSURANCE' || $s === 'NONE') {
        return 'Tidak Asuransi';
    }
    if (strpos($s, 'TOTAL BERSAMA') !== false) {
        return 'Total Bersama';
    }
    if ($s === 'AAB' || strpos($s, 'ASTRA BUANA') !== false || strpos($s, 'GARDA OTO') !== false) {
        return 'AAB';
    }
    return 'Other';
}

function asuransiExtractYearAndMonth(?string $dtStr): array {
    $s = trim((string)$dtStr);
    if (preg_match('/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/', $s, $m)) {
        $mIdx = (int)$m[2] - 1;
        return ['yr' => $m[3], 'mIdx' => ($mIdx >= 0 && $mIdx < 12) ? $mIdx : -1];
    }
    if (preg_match('/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/', $s, $m)) {
        $mIdx = (int)$m[2] - 1;
        return ['yr' => $m[1], 'mIdx' => ($mIdx >= 0 && $mIdx < 12) ? $mIdx : -1];
    }
    if (preg_match('/(\d{4})/', $s, $m)) {
        return ['yr' => $m[1], 'mIdx' => -1];
    }
    return ['yr' => '', 'mIdx' => -1];
}

function asuransiSummarizeYear(array $rows, int $iDate, int $iTxDate, int $iIns, string $targetYear): array {
    $monthsId = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    $counts = [
        'Total Bersama'  => 0,
        'AAB'            => 0,
        'Tidak Asuransi' => 0,
        'Other'          => 0,
    ];
    $monthly = [];
    foreach ($monthsId as $m) {
        $monthly[] = [
            'month'          => $m,
            'Total Bersama'  => 0,
            'AAB'            => 0,
            'Tidak Asuransi' => 0,
            'Other'          => 0,
            'total'          => 0,
        ];
    }
    $total = 0;

    $rowCount = count($rows);
    for ($i = 1; $i < $rowCount; $i++) {
        $r = $rows[$i];
        if (!is_array($r) || count($r) < 2) continue;
        $dt = '';
        if ($iDate >= 0 && !empty($r[$iDate])) {
            $dt = (string)$r[$iDate];
        } elseif ($iTxDate >= 0 && !empty($r[$iTxDate])) {
            $dt = (string)$r[$iTxDate];
        }
        $ym = asuransiExtractYearAndMonth($dt);
        if ($targetYear !== 'all' && $ym['yr'] !== $targetYear) continue;

        $insVal = ($iIns >= 0 && isset($r[$iIns])) ? $r[$iIns] : ($r[count($r) - 1] ?? '');
        $bucket = asuransiClassify($insVal);
        $counts[$bucket] = ($counts[$bucket] ?? 0) + 1;
        $total++;
        $mIdx = $ym['mIdx'];
        if ($mIdx >= 0 && isset($monthly[$mIdx])) {
            $monthly[$mIdx][$bucket]++;
            $monthly[$mIdx]['total']++;
        }
    }

    $pct = static function (int $n) use ($total): float {
        return $total > 0 ? round(($n / $total) * 100, 1) : 0.0;
    };
    $collaboratedUnits = $counts['Total Bersama'] + $counts['AAB'];

    return [
        'total'           => $total,
        'collaboratedPct' => $pct($collaboratedUnits),
        'monthly'         => $monthly,
        'breakdown'       => [
            ['id' => 'ins-tb',    'partner' => 'Total Bersama',  'category' => 'Collaborated',     'sharePct' => $pct($counts['Total Bersama']),  'unitEst' => $counts['Total Bersama'],  'note' => 'Total Bersama Insurance (Sheet Asuransi)'],
            ['id' => 'ins-aab',   'partner' => 'AAB',            'category' => 'Collaborated',     'sharePct' => $pct($counts['AAB']),            'unitEst' => $counts['AAB'],            'note' => 'Asuransi Astra Buana / AAB (Sheet Asuransi)'],
            ['id' => 'ins-none',  'partner' => 'Tidak Asuransi', 'category' => 'Non-Collaborated', 'sharePct' => $pct($counts['Tidak Asuransi']), 'unitEst' => $counts['Tidak Asuransi'], 'note' => 'Tanpa Asuransi / Kosong (Sheet Asuransi)'],
            ['id' => 'ins-other', 'partner' => 'Other',          'category' => 'Other',            'sharePct' => $pct($counts['Other']),          'unitEst' => $counts['Other'],          'note' => 'Perusahaan asuransi lainnya (Sheet Asuransi)'],
        ],
    ];
}

function handleAsuransiRequest(): void {
    $year  = (string)($_GET['year'] ?? '2026');
    $force = (($_GET['refresh'] ?? '') === '1');
    $cacheKey = 'asuransi_live_cache';

    $snap = getSnapshot($cacheKey);
    $cached = is_array($snap['payload'] ?? null) ? $snap['payload'] : null;
    $cachedTs = (int)($cached['_cached_at'] ?? 0);

    if (!$force && $cached && !empty($cached['byYear']) && (time() - $cachedTs < 300)) {
        $byYear = $cached['byYear'];
        $cur = $byYear[$year] ?? $byYear['2026'] ?? $byYear['all'];
        echo json_encode([
            'ok'                  => true,
            'source'              => 'Google Sheet Asuransi (gid=138447456)',
            'year'                => $year,
            'total'               => $cur['total'],
            'collaboratedPct'     => $cur['collaboratedPct'],
            'prevCollaboratedPct' => $byYear['2025']['collaboratedPct'] ?? 0,
            'breakdown'           => $cur['breakdown'],
            'byYear'              => $byYear,
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    try {
        $csvUrl = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/export?format=csv&gid=138447456';
        $csv    = asuransiFetchCsv($csvUrl);
        $rows   = asuransiParseCsv($csv);
        $hdrs   = array_map(static function ($h) {
            return strtolower(trim((string)$h));
        }, $rows[0] ?? []);

        $iDate   = -1;
        $iTxDate = -1;
        $iIns    = -1;
        foreach ($hdrs as $idx => $h) {
            if ($iDate < 0 && strpos($h, 'invoice posting') !== false) $iDate = $idx;
            if ($iTxDate < 0 && strpos($h, 'transaction date') !== false) $iTxDate = $idx;
            if ($iIns < 0 && strpos($h, 'insurance company') !== false) $iIns = $idx;
        }

        $byYear = [
            '2024' => asuransiSummarizeYear($rows, $iDate, $iTxDate, $iIns, '2024'),
            '2025' => asuransiSummarizeYear($rows, $iDate, $iTxDate, $iIns, '2025'),
            '2026' => asuransiSummarizeYear($rows, $iDate, $iTxDate, $iIns, '2026'),
            'all'  => asuransiSummarizeYear($rows, $iDate, $iTxDate, $iIns, 'all'),
        ];

        saveSnapshot($cacheKey, ['_cached_at' => time(), 'byYear' => $byYear], 'asuransi_csv_sync');

        $cur = $byYear[$year] ?? $byYear['2026'] ?? $byYear['all'];
        echo json_encode([
            'ok'                  => true,
            'source'              => 'Google Sheet Asuransi (gid=138447456)',
            'year'                => $year,
            'total'               => $cur['total'],
            'collaboratedPct'     => $cur['collaboratedPct'],
            'prevCollaboratedPct' => $byYear['2025']['collaboratedPct'] ?? 0,
            'breakdown'           => $cur['breakdown'],
            'byYear'              => $byYear,
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    } catch (Throwable $e) {
        if ($cached && !empty($cached['byYear'])) {
            $byYear = $cached['byYear'];
            $cur = $byYear[$year] ?? $byYear['2026'] ?? $byYear['all'];
            echo json_encode([
                'ok'                  => true,
                'source'              => 'Cached Asuransi Snapshot',
                'year'                => $year,
                'total'               => $cur['total'],
                'collaboratedPct'     => $cur['collaboratedPct'],
                'prevCollaboratedPct' => $byYear['2025']['collaboratedPct'] ?? 0,
                'breakdown'           => $cur['breakdown'],
                'byYear'              => $byYear,
            ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }
        http_response_code(500);
        echo json_encode(['ok' => false, 'error' => $e->getMessage()]);
        exit;
    }
}
