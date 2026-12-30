<?php
/**
 * Live Google Sheets Sync Helper untuk sales-data (Total DO 2026, gid=0)
 * dan spm-data (SPM 2026, gid=1018079446) agar dashboard & MySQL selalu sinkron.
 */

function sssFetchCsv(string $url): string {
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
        curl_close($ch);
        if ($data !== false && $code < 400) {
            return (string)$data;
        }
        return '';
    }
    $ctx = stream_context_create([
        'http' => ['method' => 'GET', 'timeout' => 15, 'header' => "User-Agent: Mozilla/5.0\r\n"]
    ]);
    $data = @file_get_contents($url, false, $ctx);
    return $data !== false ? (string)$data : '';
}

function sssParseCsvRows(string $csv): array {
    $csv = preg_replace('/^\xEF\xBB\xBF/', '', $csv);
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

function sssParseNum($v): float {
    $s = trim((string)$v);
    if ($s === '' || $s === '-') return 0.0;
    $s = preg_replace('/[^0-9,.\-]/', '', $s);
    if (strpos($s, ',') !== false && strpos($s, '.') !== false) {
        $s = str_replace('.', '', $s);
        $s = str_replace(',', '.', $s);
    } elseif (strpos($s, ',') !== false) {
        $parts = explode(',', $s);
        if (count($parts) === 2 && strlen($parts[1]) <= 2) {
            $s = str_replace(',', '.', $s);
        } else {
            $s = str_replace(',', '', $s);
        }
    }
    return is_numeric($s) ? (float)$s : 0.0;
}

function sssIsCacheFresh(?array $snap, int $ttlSeconds = 120): bool {
    if (!$snap || empty($snap['updated_at'])) return false;
    if (!empty($_GET['sync']) || !empty($_GET['refresh'])) return false;
    $ts = strtotime((string)$snap['updated_at']);
    if (!$ts) return false;
    return (time() - $ts) < $ttlSeconds;
}

function handleSalesDataSyncRequest(string $rootDir): void {
    $snap = getSnapshot('sales_data');
    if (sssIsCacheFresh($snap, 120) && isset($snap['payload']['transactions'])) {
        header('X-Cache: MYSQL-FRESH');
        echo json_encode($snap['payload'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    $base = ($snap && is_array($snap['payload']))
        ? $snap['payload']
        : readLocalFallback($rootDir, ['data/sales_data.json']);

    $sheetUrl = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/export?format=csv&gid=0';
    $csv = sssFetchCsv($sheetUrl);

    if ($csv !== '') {
        $rows = sssParseCsvRows($csv);
        if (count($rows) > 10) {
            $tx2026 = [];
            $monthShort = ['jan'=>'Jan','feb'=>'Feb','mar'=>'Mar','apr'=>'Apr','may'=>'May','mei'=>'May','jun'=>'Jun','jul'=>'Jul','aug'=>'Aug','agu'=>'Aug','sep'=>'Sep','oct'=>'Oct','okt'=>'Oct','nov'=>'Nov','dec'=>'Dec','des'=>'Dec'];
            for ($i = 1; $i < count($rows); $i++) {
                $r = $rows[$i];
                $invNo = trim((string)($r[3] ?? ''));
                $cust = trim((string)($r[29] ?? ''));
                if ($invNo === '' && $cust === '') continue;

                $mRaw = strtolower(trim((string)($r[5] ?? '')));
                $mon = $monthShort[$mRaw] ?? ucfirst(substr($mRaw, 0, 3));
                $yr = trim((string)($r[6] ?? '2026'));
                if ($yr === '') $yr = '2026';

                $qtyRaw = sssParseNum($r[51] ?? '1');
                $qty = $qtyRaw > 0 ? $qtyRaw : 1;

                $tx2026[] = [
                    'no' => count($tx2026) + 1,
                    'inv_no' => $invNo,
                    'inv_date' => trim((string)($r[4] ?? '')),
                    'month' => $mon,
                    'year' => $yr,
                    'model' => strtoupper(trim((string)($r[7] ?? ($r[8] ?? '')))),
                    'variant' => trim((string)($r[9] ?? '')),
                    'chassis_no' => trim((string)($r[23] ?? '')),
                    'leasing' => strtoupper(trim((string)($r[10] ?? ''))),
                    'cust_class' => strtoupper(trim((string)($r[11] ?? 'INDIVIDU'))),
                    'mop' => strtoupper(trim((string)($r[12] ?? ''))),
                    'customer' => $cust,
                    'sales_person' => strtoupper(trim((string)($r[18] ?? ''))),
                    'spv' => strtoupper(trim((string)($r[19] ?? ''))),
                    'city' => strtoupper(trim((string)($r[13] ?? ''))),
                    'owner_city' => strtoupper(trim((string)($r[34] ?? ''))),
                    'owner_district' => strtoupper(trim((string)($r[33] ?? ''))),
                    'source_prospek' => strtoupper(trim((string)($r[15] ?? ''))),
                    'sheet_qty' => $qty,
                    'otr' => sssParseNum($r[38] ?? 0),
                    'unit_price' => sssParseNum($r[39] ?? 0),
                    'discount' => sssParseNum($r[44] ?? 0),
                    'total_ar' => sssParseNum($r[45] ?? 0),
                    'qty' => $qty,
                ];
            }

            if (count($tx2026) > 0 && is_array($base)) {
                $hist = array_values(array_filter($base['transactions'] ?? [], static function ($t) {
                    return (string)($t['year'] ?? '') !== '2026';
                }));
                $allTx = array_merge($tx2026, $hist);

                $units2026 = 0; $units2025 = 0; $units2024 = 0;
                $cashU = 0; $creditU = 0;
                $spvBk = []; $monBk = [];
                foreach ($allTx as $t) {
                    $q = (float)($t['qty'] ?? 1);
                    $y = (string)($t['year'] ?? '');
                    if ($y === '2026') $units2026 += $q;
                    elseif ($y === '2025') $units2025 += $q;
                    elseif ($y === '2024') $units2024 += $q;

                    $mop = strtoupper((string)($t['mop'] ?? ''));
                    if ($mop === 'CASH') $cashU += $q; else $creditU += $q;

                    $sp = strtoupper((string)($t['spv'] ?? ''));
                    if ($sp !== '') $spvBk[$sp] = ($spvBk[$sp] ?? 0) + $q;

                    $mo = (string)($t['month'] ?? '');
                    if ($mo !== '') $monBk[$mo] = ($monBk[$mo] ?? 0) + $q;
                }

                $totU = $units2026 + $units2025 + $units2024;
                $base['transactions'] = $allTx;
                $base['meta']['last_updated'] = gmdate('c');
                $base['meta']['total_records'] = count($allTx);
                $base['meta']['units_2026'] = $units2026;
                $base['meta']['units_2025'] = $units2025;
                $base['meta']['units_2024'] = $units2024;
                $base['meta']['sync_mode'] = 'live_google_sheets_auto';
                $base['summary']['total_units'] = $totU;
                $base['summary']['units_2026'] = $units2026;
                $base['summary']['units_2025'] = $units2025;
                $base['summary']['units_2024'] = $units2024;
                $base['summary']['cash_units'] = $cashU;
                $base['summary']['credit_units'] = $creditU;
                $base['summary']['cash_percent'] = $totU > 0 ? round(($cashU / $totU) * 100) : 0;
                $base['summary']['credit_percent'] = $totU > 0 ? round(($creditU / $totU) * 100) : 0;
                $base['summary']['spv_breakdown'] = $spvBk;
                $base['summary']['monthly_breakdown'] = $monBk;
                $base['summary']['year_breakdown'] = ['2024' => $units2024, '2025' => $units2025, '2026' => $units2026];

                saveSnapshot('sales_data', $base, 'live_google_sheets_auto');
                header('X-Cache: LIVE-SHEET-SYNCED');
                echo json_encode($base, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                exit;
            }
        }
    }

    if ($base !== null) {
        header('X-Cache: FALLBACK-SNAPSHOT');
        echo json_encode($base, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }
    http_response_code(500);
    echo json_encode(['error' => 'Failed to load sales_data']);
    exit;
}

function handleSpmDataSyncRequest(string $rootDir): void {
    $snap = getSnapshot('spm_activity_data');
    if (sssIsCacheFresh($snap, 120) && isset($snap['payload']['Jan'])) {
        header('X-Cache: MYSQL-FRESH');
        echo json_encode($snap['payload'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    $sheetUrl = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/export?format=csv&gid=1018079446';
    $csv = sssFetchCsv($sheetUrl);

    if ($csv !== '') {
        $rows = sssParseCsvRows($csv);
        $months = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
        $lastDay = ['Jan'=>31,'Feb'=>28,'Mar'=>31,'Apr'=>30,'Mei'=>31,'Jun'=>30,'Jul'=>31,'Agu'=>31,'Sep'=>30,'Okt'=>31,'Nov'=>30,'Des'=>31];
        $out = [];
        foreach ($months as $m) {
            $ld = $lastDay[$m];
            $periods = ["1-5 $m", "6-10 $m", "11-15 $m", "16-20 $m", "21-25 $m", "26-$ld $m"];
            $out[$m] = [
                'isEmpty' => false,
                'targetPeriods' => $periods,
                'actualPeriods' => $periods,
                'rowCount' => 0,
                'rows' => []
            ];
        }

        for ($i = 1; $i < count($rows); $i++) {
            $r = $rows[$i];
            $mon = trim((string)($r[0] ?? ''));
            if (!isset($out[$mon])) continue;
            $act = (string)($r[1] ?? '');
            $sub = trim((string)($r[2] ?? ''));
            $fun = trim((string)($r[3] ?? ''));
            if ($act === '' && $fun === '') continue;

            $s = static function ($idx) use ($r) {
                return isset($r[$idx]) ? (string)$r[$idx] : '';
            };

            $out[$mon]['rows'][] = [
                'activity' => $act,
                'activityRaw' => $act,
                'subActivity' => $sub,
                'funnel' => $fun,
                'target' => ['p1'=>$s(4),'p2'=>$s(5),'p3'=>$s(6),'p4'=>$s(7),'p5'=>$s(8),'p6'=>$s(9),'total'=>$s(10)],
                'actual' => ['p1'=>$s(11),'p2'=>$s(12),'p3'=>$s(13),'p4'=>$s(14),'p5'=>$s(15),'p6'=>$s(16),'total'=>$s(17)],
            ];
        }

        $totalRows = 0;
        foreach ($months as $m) {
            $cnt = count($out[$m]['rows']);
            $out[$m]['rowCount'] = $cnt;
            $out[$m]['isEmpty'] = ($cnt === 0);
            $totalRows += $cnt;
        }

        if ($totalRows > 100) {
            saveSnapshot('spm_activity_data', $out, 'live_google_sheets_auto');
            header('X-Cache: LIVE-SHEET-SYNCED');
            echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }
    }

    serveSnapshotOrFallback('spm_activity_data', $rootDir, ['data/spm_activity_data.json']);
}
