<?php
/**
 * Live Google Sheet Care-X / Win Back / T-Care Xtra / Leads OLX + Retensi T-Care
 * (12MTilr_UnNUIS-mt7qMA_NAgUBInz2HT: gid=868811077, 1034879371, 57620963)
 */

function cxFetchCsv(string $url): string {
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

function cxParseCsvRows(string $csvText): array {
    $fp = fopen('php://temp', 'r+');
    fwrite($fp, $csvText);
    rewind($fp);
    $rows = [];
    while (($row = fgetcsv($fp)) !== false) {
        if (!is_array($row)) continue;
        $rows[] = array_map(static fn($v) => trim((string)$v), $row);
    }
    fclose($fp);
    return $rows;
}

function cxToNum($v): float {
    if ($v === null || $v === '') return 0.0;
    $s = preg_replace('/[^0-9.-]/', '', (string)$v);
    return ($s !== '' && is_numeric($s)) ? (float)$s : 0.0;
}

function cxToPctNum($v): ?float {
    if ($v === null || $v === '') return null;
    $s = preg_replace('/[^0-9.-]/', '', str_replace(',', '.', (string)$v));
    return ($s !== '' && is_numeric($s)) ? (float)$s : null;
}

function cxNormKecKey(string $val): string {
    return preg_replace('/[^A-Z0-9]/', '', strtoupper(trim($val)));
}

function cxParseRekap(string $csvText): array {
    $sheetId   = '12MTilr_UnNUIS-mt7qMA_NAgUBInz2HT';
    $gidRekap  = '868811077';
    $gidNotCai = '1034879371';

    $rows = cxParseCsvRows($csvText);
    $r0 = $rows[0] ?? [];
    $r1 = $rows[1] ?? [];

    $programsDef = [
        ['key' => 'carex',     'label' => 'Care-X',      'rx' => '/care-?x/i',      'fallbackStart' => 1],
        ['key' => 'winback',   'label' => 'Win Back',    'rx' => '/win\s*back/i',   'fallbackStart' => 21],
        ['key' => 'tcarextra', 'label' => 'T-Care Xtra', 'rx' => '/t-?care\s*xtra/i','fallbackStart' => 41],
        ['key' => 'leadsolx',  'label' => 'Leads OLX',   'rx' => '/leads\s*olx/i',  'fallbackStart' => 61],
    ];

    $programs = [];
    foreach ($programsDef as $p) {
        $startCol = $p['fallbackStart'];
        foreach ($r0 as $idx => $c) {
            if (preg_match($p['rx'], (string)$c)) {
                $startCol = $idx;
                break;
            }
        }
        $months = [];
        $maxC = min($startCol + 20, count($r1));
        for ($c = $startCol + 1; $c < $maxC; $c += 3) {
            $mName = trim((string)($r1[$c] ?? ''));
            if ($mName !== '' && !preg_match('/^kec/i', $mName)) {
                $months[] = ['name' => $mName, 'col' => $c];
            }
        }
        if (empty($months)) {
            foreach (['Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'] as $i => $m) {
                $months[] = ['name' => $m, 'col' => $startCol + 1 + $i * 3];
            }
        }

        $districtRows = [];
        $foaTotalRow  = null;
        $nRows = count($rows);

        for ($r = 3; $r < $nRows; $r++) {
            $row = $rows[$r] ?? [];
            $noRaw = trim((string)($row[0] ?? ''));
            $kec   = trim((string)($row[$startCol] ?? ''));
            if ($kec === '') continue;
            if (preg_match('/^(Fokus 8|by QTY|By Rasio)/i', $kec) || preg_match('/^(Care-X|Win Back|T-Care Xtra|Kec\.)$/i', $kec)) {
                break;
            }

            $isTotalFoa = (bool)preg_match('/TOTAL\s*8\s*TARGET\s*FOA/i', $kec);
            $monthsObj  = [];
            $totPot     = 0;
            $totCai     = 0;

            foreach ($months as $m) {
                $pot = (int)round(cxToNum($row[$m['col']] ?? 0));
                $cai = (int)round(cxToNum($row[$m['col'] + 1] ?? 0));
                $pct = $pot > 0 ? (int)round(($cai / $pot) * 100) : 0;
                $monthsObj[$m['name']] = ['potensi' => $pot, 'cai' => $cai, 'pct' => $pct];
                $totPot += $pot;
                $totCai += $cai;
            }

            $noNum = (int)cxToNum($noRaw);
            $entry = [
                'no'           => $isTotalFoa ? null : ($noNum > 0 ? $noNum : (count($districtRows) + 1)),
                'kecamatan'    => $kec,
                'isFoa'        => !$isTotalFoa && ($noNum >= 1 && $noNum <= 8),
                'isTotalFoa'   => $isTotalFoa,
                'months'       => $monthsObj,
                'totalPotensi' => $totPot,
                'totalCai'     => $totCai,
                'totalPct'     => $totPot > 0 ? (int)round(($totCai / $totPot) * 100) : 0,
            ];

            if ($isTotalFoa) $foaTotalRow = $entry;
            else $districtRows[] = $entry;
        }

        $grandMonths = [];
        $grandPot    = 0;
        $grandCai    = 0;
        foreach ($months as $m) {
            $mPot = 0; $mCai = 0;
            foreach ($districtRows as $d) {
                $mPot += $d['months'][$m['name']]['potensi'] ?? 0;
                $mCai += $d['months'][$m['name']]['cai'] ?? 0;
            }
            $grandMonths[$m['name']] = [
                'potensi' => $mPot,
                'cai'     => $mCai,
                'pct'     => $mPot > 0 ? (int)round(($mCai / $mPot) * 100) : 0,
            ];
            $grandPot += $mPot;
            $grandCai += $mCai;
        }

        $programs[$p['key']] = [
            'key'           => $p['key'],
            'label'         => $p['label'],
            'valueLabel'    => $p['key'] === 'leadsolx' ? 'Leads' : 'Potensi',
            'months'        => array_map(static fn($m) => $m['name'], $months),
            'foaTotalRow'   => $foaTotalRow,
            'grandTotalRow' => [
                'kecamatan'    => 'TOTAL KESELURUHAN (30 KECAMATAN)',
                'months'       => $grandMonths,
                'totalPotensi' => $grandPot,
                'totalCai'     => $grandCai,
                'totalPct'     => $grandPot > 0 ? (int)round(($grandCai / $grandPot) * 100) : 0,
            ],
            'rows' => $districtRows,
        ];
    }

    return [
        'source'      => 'Google Spreadsheet Live (REKAP Care-X / Win Back / T-Care Xtra)',
        'sheet_id'    => $sheetId,
        'gid'         => $gidRekap,
        'gid_not_cai' => $gidNotCai,
        'updated_at'  => gmdate('c'),
        'programs'    => $programs,
    ];
}

function cxAttachNotCai(array $payload, string $notCaiCsv): array {
    if (trim($notCaiCsv) === '') return $payload;
    $foaSet = array_flip(array_map('cxNormKecKey', [
        'CIDADAP', 'ARCAMANIK', 'ANDIR', 'BUAHBATU',
        'UJUNGBERUNG', 'ANTAPANI', 'KIARACONDONG', 'BOJONGLOA KIDUL'
    ]));

    $rows = cxParseCsvRows($notCaiCsv);
    $byProg = ['carex' => [], 'winback' => [], 'tcarextra' => [], 'leadsolx' => []];
    $nRows = count($rows);
    for ($i = 1; $i < $nRows; $i++) {
        $r = $rows[$i];
        if (!is_array($r) || count($r) < 11) continue;
        $kecRaw = trim((string)($r[5] ?? ''));
        $kecKey = cxNormKecKey($kecRaw);
        if (!isset($foaSet[$kecKey])) continue;
        if (strtoupper(trim((string)($r[10] ?? ''))) !== '#N/A') continue;

        $vin    = trim((string)($r[4] ?? ''));
        $potAtc = trim((string)($r[6] ?? ''));
        $potWb  = trim((string)($r[7] ?? ''));
        $potTx  = trim((string)($r[8] ?? ''));
        $bulan  = trim((string)($r[9] ?? ''));
        $hasil  = trim((string)($r[11] ?? '')) ?: 'Belum Ada Keterangan';
        $rawRsn = trim((string)($r[12] ?? ''));
        $reason = ($rawRsn === '' || $rawRsn === '0') ? '-' : $rawRsn;

        $matched = [];
        if (preg_match('/^care-?x$/i', $potAtc)) $matched[] = 'carex';
        if (preg_match('/^win\s*back$/i', $potWb)) $matched[] = 'winback';
        if (preg_match('/^t-?care\s*xtra$/i', $potTx)) $matched[] = 'tcarextra';

        foreach ($matched as $pk) {
            if (!isset($byProg[$pk][$kecKey])) {
                $byProg[$pk][$kecKey] = ['totalNotCai' => 0, 'hasilCounts' => [], 'records' => []];
            }
            $byProg[$pk][$kecKey]['totalNotCai']++;
            $byProg[$pk][$kecKey]['hasilCounts'][$hasil] = ($byProg[$pk][$kecKey]['hasilCounts'][$hasil] ?? 0) + 1;
            $byProg[$pk][$kecKey]['records'][] = [
                'vin'       => $vin,
                'kecamatan' => $kecRaw,
                'bulan'     => $bulan,
                'hasilFu'   => $hasil,
                'reasonFu'  => $reason,
            ];
        }
    }

    foreach ($payload['programs'] as $pk => &$prog) {
        $kecMap = $byProg[$pk] ?? [];
        $totFoaNotCai = 0;
        $totFoaHasil  = [];

        foreach ($prog['rows'] as &$row) {
            if (empty($row['isFoa'])) continue;
            $key = cxNormKecKey($row['kecamatan']);
            $bucket = $kecMap[$key] ?? null;
            if (!$bucket) {
                $row['notCaiCount'] = 0;
                $row['notCaiTopReasons'] = [];
                $row['notCaiRecords'] = [];
                continue;
            }
            arsort($bucket['hasilCounts']);
            $sortedHasil = [];
            foreach ($bucket['hasilCounts'] as $lbl => $cnt) {
                $sortedHasil[] = ['label' => $lbl, 'count' => $cnt];
                $totFoaHasil[$lbl] = ($totFoaHasil[$lbl] ?? 0) + $cnt;
            }
            $row['notCaiCount'] = $bucket['totalNotCai'];
            $row['notCaiTopReasons'] = $sortedHasil;
            $row['notCaiRecords'] = $bucket['records'];
            $totFoaNotCai += $bucket['totalNotCai'];
        }
        unset($row);

        if (!empty($prog['foaTotalRow'])) {
            arsort($totFoaHasil);
            $sortedTot = [];
            foreach ($totFoaHasil as $lbl => $cnt) {
                $sortedTot[] = ['label' => $lbl, 'count' => $cnt];
            }
            $prog['foaTotalRow']['notCaiCount'] = $totFoaNotCai;
            $prog['foaTotalRow']['notCaiTopReasons'] = $sortedTot;
        }
    }
    unset($prog);

    return $payload;
}

function cxParseRetensi(string $csvText): array {
    $rows = cxParseCsvRows($csvText);
    $visitLabels = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
    $sameOutletVisits = [];
    $ownSalesVisits = [];
    $districts = [];
    $totalFoa = null;
    $inCfamTam = false;
    $cfamTam = null;

    $nRows = count($rows);
    for ($i = 0; $i < $nRows; $i++) {
        $r = $rows[$i] ?? [];
        $c0 = trim((string)($r[0] ?? ''));
        $c1 = trim((string)($r[1] ?? ''));

        if (preg_match('/DATA\s+TARIKAN\s+CFAM\s+TAM/i', $c0)) {
            $inCfamTam = true;
            $periodCell = '';
            foreach (array_slice($r, 1) as $x) {
                if (trim((string)$x) !== '') { $periodCell = trim((string)$x); break; }
            }
            $cfamTam = [
                'period'   => $periodCell,
                'labels'   => ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'],
                'ownSales' => [],
            ];
            continue;
        }

        if (preg_match('/^1st$/i', $c1) && isset($rows[$i + 1])) {
            $lbls = array_values(array_filter(array_slice($r, 1, 8), static fn($x) => trim((string)$x) !== ''));
            $next = $rows[$i + 1] ?? [];
            $nextLabel = strtoupper(trim((string)($next[0] ?? '')));
            if ($inCfamTam && $cfamTam !== null) {
                if (!empty($lbls)) $cfamTam['labels'] = $lbls;
                if ($nextLabel === 'OWN SALES') {
                    foreach ($cfamTam['labels'] as $idx => $_) {
                        $cfamTam['ownSales'][] = cxToPctNum($next[1 + $idx] ?? null);
                    }
                }
            } else {
                if (!empty($lbls)) $visitLabels = $lbls;
                if ($nextLabel === 'SAME OUTLET') {
                    foreach ($visitLabels as $idx => $_) {
                        $sameOutletVisits[] = cxToPctNum($next[1 + $idx] ?? null);
                    }
                } elseif ($nextLabel === 'OWN SALES') {
                    foreach ($visitLabels as $idx => $_) {
                        $ownSalesVisits[] = cxToPctNum($next[1 + $idx] ?? null);
                    }
                }
            }
            continue;
        }

        if (preg_match('/^(1|2|3|4|5|6|7|8)$/', $c0) && $c1 !== '') {
            $districts[] = [
                'no'         => (int)$c0,
                'kecamatan'  => $c1,
                'sameOutlet' => [
                    'tcare'    => cxToPctNum($r[2] ?? null),
                    'lite'     => cxToPctNum($r[3] ?? null),
                    'litePlus' => cxToPctNum($r[4] ?? null),
                    'total'    => cxToPctNum($r[5] ?? null),
                ],
                'ownSales'   => [
                    'tcare'    => cxToPctNum($r[6] ?? null),
                    'lite'     => cxToPctNum($r[7] ?? null),
                    'litePlus' => cxToPctNum($r[8] ?? null),
                    'total'    => cxToPctNum($r[9] ?? null),
                ],
            ];
        } elseif (preg_match('/^TOTAL\s*8\s*TARGET\s*FOA/i', $c1)) {
            $totalFoa = [
                'kecamatan'  => $c1,
                'sameOutlet' => [
                    'tcare'    => cxToPctNum($r[2] ?? null),
                    'lite'     => cxToPctNum($r[3] ?? null),
                    'litePlus' => cxToPctNum($r[4] ?? null),
                    'total'    => cxToPctNum($r[5] ?? null),
                ],
                'ownSales'   => [
                    'tcare'    => cxToPctNum($r[6] ?? null),
                    'lite'     => cxToPctNum($r[7] ?? null),
                    'litePlus' => cxToPctNum($r[8] ?? null),
                    'total'    => cxToPctNum($r[9] ?? null),
                ],
            ];
        }
    }

    return [
        'gid'       => '57620963',
        'visits'    => [
            'labels'     => $visitLabels,
            'sameOutlet' => $sameOutletVisits,
            'ownSales'   => $ownSalesVisits,
        ],
        'districts' => $districts,
        'totalFoa'  => $totalFoa,
        'cfamTam'   => $cfamTam,
    ];
}

function handleCarexRekapRequest(string $rootDir): void {
    $force    = (($_GET['refresh'] ?? '') === '1' || ($_GET['sync'] ?? '') === 'true');
    $cacheKey = 'carex_rekap';

    $snap     = getSnapshot($cacheKey);
    $cached   = is_array($snap['payload'] ?? null) ? $snap['payload'] : null;
    $cachedTs = !empty($snap['updated_at']) ? strtotime((string)$snap['updated_at']) : 0;

    if (!$force && $cached && !empty($cached['programs']) && !empty($cached['retensiTcare']) && (time() - $cachedTs < 120)) {
        echo json_encode($cached, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    try {
        $sheetId    = '12MTilr_UnNUIS-mt7qMA_NAgUBInz2HT';
        $rekapCsv   = cxFetchCsv("https://docs.google.com/spreadsheets/d/{$sheetId}/export?format=csv&gid=868811077");
        $notCaiCsv  = cxFetchCsv("https://docs.google.com/spreadsheets/d/{$sheetId}/export?format=csv&gid=1034879371");
        $retensiCsv = cxFetchCsv("https://docs.google.com/spreadsheets/d/{$sheetId}/export?format=csv&gid=57620963");

        if (strlen(trim($rekapCsv)) > 100) {
            $payload = cxParseRekap($rekapCsv);
            $payload = cxAttachNotCai($payload, $notCaiCsv);
            if (strlen(trim($retensiCsv)) > 50) {
                $payload['retensiTcare'] = cxParseRetensi($retensiCsv);
            }
            saveSnapshot($cacheKey, $payload, 'google_sheets_carex');
            echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }
    } catch (Throwable $ignore) {}

    if ($cached && !empty($cached['programs'])) {
        echo json_encode($cached, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    serveSnapshotOrFallback($cacheKey, $rootDir, ['data/carex_rekap.json']);
}
