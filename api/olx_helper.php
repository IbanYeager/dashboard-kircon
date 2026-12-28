<?php
/**
 * Live Google Sheet Trade-In OLX (gid=1623989443 + Desember gid=945597631)
 * parser & cache untuk Hostinger PHP
 */

function olxFetchCsv(string $url): string {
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
        curl_close($ch);
        if ($data !== false && $code < 400) {
            return (string)$data;
        }
        return '';
    }
    $ctx = stream_context_create([
        'http' => ['method' => 'GET', 'timeout' => 12, 'header' => "User-Agent: Mozilla/5.0\r\n"]
    ]);
    $data = @file_get_contents($url, false, $ctx);
    return $data !== false ? (string)$data : '';
}

function olxParseCsvLine(string $line): array {
    return array_map(static function ($v) {
        return trim((string)$v);
    }, str_getcsv($line));
}

function olxParsePayload(string $csvText, string $csvDesText = ''): array {
    $monthNamesId = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    $monthMap = [];
    $items = [];
    $brandCounts = [];
    $statusCounts = [];

    $processCsv = static function (string $text, bool $skipDesember = false, ?string $defaultMonth = null) use (
        &$monthMap, &$items, &$brandCounts, &$statusCounts
    ): void {
        if (trim($text) === '') return;
        $lines = preg_split('/\r?\n/', $text);
        $currentMonth = $defaultMonth;
        $colOffset = 0;

        if ($currentMonth && !isset($monthMap[$currentMonth])) {
            $monthMap[$currentMonth] = [
                'bulan'      => $currentMonth,
                'year'       => 2026,
                'alvin'      => 0,
                'ryan'       => 0,
                'riva'       => 0,
                'other'      => 0,
                'total'      => 0,
                'appraisals' => 0,
            ];
        }

        foreach ($lines as $line) {
            if (trim($line) === '') continue;
            $cols = olxParseCsvLine($line);
            $rowText = implode(' ', $cols);

            $nonEmptyCols = count(array_filter($cols, static fn($c) => $c !== ''));
            $brandCheck = (string)($cols[$colOffset + 2] ?? '');
            $isBrand = (bool)preg_match('/^(Toyota|Daihatsu|Honda|Mitsubishi|Nissan|Hyundai|Wuling|Suzuki|Kia|Mazda)/i', $brandCheck);

            if (preg_match('/(Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember)\s*(\d{4})?/i', $rowText, $m)
                && ($nonEmptyCols <= 4 || stripos($rowText, 'Hasil') !== false)
                && !$isBrand
            ) {
                $rawM = $m[1];
                $normMonth = ucfirst(strtolower($rawM));
                $currentMonth = $normMonth;
                if ($skipDesember && $currentMonth === 'Desember') continue;
                if (!isset($monthMap[$currentMonth])) {
                    $monthMap[$currentMonth] = [
                        'bulan'      => $currentMonth,
                        'year'       => !empty($m[2]) ? (int)$m[2] : 2026,
                        'alvin'      => 0,
                        'ryan'       => 0,
                        'riva'       => 0,
                        'other'      => 0,
                        'total'      => 0,
                        'appraisals' => 0,
                    ];
                }
                continue;
            }

            if ($skipDesember && $currentMonth === 'Desember') continue;

            // Auto-detect column offset from header row ("Sales", "Spv")
            $salesIdx = -1;
            foreach ($cols as $idx => $c) {
                if (preg_match('/^Sales$/i', $c)) {
                    $salesIdx = $idx;
                    break;
                }
            }
            if ($salesIdx >= 0 && preg_match('/^Spv$/i', (string)($cols[$salesIdx + 1] ?? ''))) {
                $colOffset = $salesIdx;
                continue;
            }

            $sales = trim((string)($cols[$colOffset] ?? ''));
            $spv   = trim((string)($cols[$colOffset + 1] ?? ''));
            $merk  = trim((string)($cols[$colOffset + 2] ?? ''));
            $type  = trim((string)($cols[$colOffset + 3] ?? ''));

            if ($currentMonth && $sales !== '' && $spv !== '' && ($merk !== '' || $type !== '')) {
                $tahun    = trim((string)($cols[$colOffset + 4] ?? ''));
                $warna    = trim((string)($cols[$colOffset + 5] ?? ''));
                $rawPrice = (string)($cols[$colOffset + 6] ?? '0');
                $cleanPrice = (float)preg_replace('/[^0-9]/', '', str_replace('.', '', $rawPrice));
                $km       = trim((string)($cols[$colOffset + 7] ?? ''));
                $pajak    = trim((string)($cols[$colOffset + 8] ?? ''));
                $ket      = trim((string)($cols[$colOffset + 10] ?? ''));
                $hasil    = trim((string)($cols[$colOffset + 11] ?? ''));
                $note     = trim((string)($cols[$colOffset + 12] ?? ''));

                $normSpv = 'OTHER';
                $uSpv = strtoupper($spv);
                if (strpos($uSpv, 'RYAN') !== false || strpos($uSpv, 'FERY') !== false) $normSpv = 'RYAN';
                elseif (strpos($uSpv, 'ALVIN') !== false) $normSpv = 'ALVIN';
                elseif (strpos($uSpv, 'RIVA') !== false || strpos($uSpv, 'CAISARIVA') !== false) $normSpv = 'RIVA';

                $statusLower = strtolower($ket);
                $hasilLower  = strtolower($hasil);
                $hasDeal     = (strpos($statusLower, 'deal') !== false || strpos($hasilLower, 'deal') !== false);
                $isNegated   = (strpos($statusLower, 'tidak') !== false || strpos($hasilLower, 'tidak') !== false || strpos($statusLower, 'cancel') !== false || strpos($hasilLower, 'cancel') !== false);
                $isDeal      = ($hasDeal && !$isNegated);

                $normMerk = strtoupper($merk);
                if (strpos($normMerk, 'TOYOTA') !== false) $normMerk = 'TOYOTA';
                elseif (strpos($normMerk, 'DAIHATSU') !== false || strpos($normMerk, 'DHAIHATSU') !== false) $normMerk = 'DAIHATSU';
                elseif (strpos($normMerk, 'HONDA') !== false) $normMerk = 'HONDA';
                elseif (strpos($normMerk, 'MITSUBISHI') !== false || strpos($normMerk, 'MITSUBSHI') !== false) $normMerk = 'MITSUBISHI';
                elseif (strpos($normMerk, 'HYUNDAI') !== false) $normMerk = 'HYUNDAI';
                elseif (strpos($normMerk, 'NISSAN') !== false) $normMerk = 'NISSAN';
                elseif (strpos($normMerk, 'SUZUKI') !== false || strpos($normMerk, 'SUZUKLI') !== false) $normMerk = 'SUZUKI';
                elseif (strpos($normMerk, 'WULING') !== false) $normMerk = 'WULING';
                elseif (strpos($normMerk, 'KIA') !== false) $normMerk = 'KIA';
                elseif (strpos($normMerk, 'MAZDA') !== false) $normMerk = 'MAZDA';

                $brandCounts[$normMerk] = ($brandCounts[$normMerk] ?? 0) + 1;
                $st = $isDeal ? 'Deal' : ($hasil !== '' ? $hasil : ($ket !== '' ? $ket : 'Appraisal'));
                $statusCounts[$st] = ($statusCounts[$st] ?? 0) + 1;

                $monthMap[$currentMonth]['appraisals']++;
                if ($isDeal) {
                    $monthMap[$currentMonth]['total']++;
                    if ($normSpv === 'ALVIN') $monthMap[$currentMonth]['alvin']++;
                    elseif ($normSpv === 'RYAN') $monthMap[$currentMonth]['ryan']++;
                    elseif ($normSpv === 'RIVA') $monthMap[$currentMonth]['riva']++;
                    else $monthMap[$currentMonth]['other']++;
                }

                $items[] = [
                    'id'              => count($items) + 1,
                    'bulan'           => $currentMonth,
                    'sales'           => $sales,
                    'spv'             => $normSpv,
                    'spv_display'     => $normSpv === 'RYAN' ? 'Pak Ryan' : ($normSpv === 'ALVIN' ? 'Pak Alvin' : ($normSpv === 'RIVA' ? 'Pak Riva' : $spv)),
                    'merk'            => $normMerk,
                    'type'            => $type,
                    'tahun'           => $tahun,
                    'warna'           => $warna,
                    'harga'           => $cleanPrice,
                    'harga_formatted' => $cleanPrice > 0 ? 'Rp ' . number_format($cleanPrice, 0, ',', '.') : '-',
                    'km'              => $km,
                    'pajak'           => $pajak,
                    'status'          => $ket,
                    'hasil'           => $hasil,
                    'keterangan'      => $note,
                    'is_deal'         => $isDeal,
                ];
            }
        }
    };

    $hasDesOverride = strlen(trim($csvDesText)) > 50;
    $processCsv($csvText, $hasDesOverride, null);
    if ($hasDesOverride) {
        $processCsv($csvDesText, false, 'Desember');
    }

    $TARGET_SPV = 2;
    $TARGET_CABANG = 6;

    $sortedMonths = array_keys($monthMap);
    usort($sortedMonths, static function ($a, $b) use ($monthNamesId) {
        $ia = array_search($a, $monthNamesId, true);
        $ib = array_search($b, $monthNamesId, true);
        return ($ia === false ? 99 : $ia) <=> ($ib === false ? 99 : $ib);
    });

    $totAlvin = 0; $totRyan = 0; $totRiva = 0; $totAll = 0;
    $alvinMetCount = 0; $ryanMetCount = 0; $rivaMetCount = 0;
    $scoreAlvin = 0; $scoreRyan = 0; $scoreRiva = 0;
    $monthsTargetCount = 0; $cabangMetCount = 0; $totCabangTargetPeriod = 0;
    $monthlyTrend = [];

    foreach ($sortedMonths as $mKey) {
        $m = $monthMap[$mKey];
        $isPreTarget = ($mKey === 'Januari' || $mKey === 'Februari');

        $totAlvin += $m['alvin'];
        $totRyan  += $m['ryan'];
        $totRiva  += $m['riva'];
        $totAll   += $m['total'];

        $sAlvin = 0; $sRyan = 0; $sRiva = 0;
        $cabangStatus = 'pre-target';

        if (!$isPreTarget) {
            $monthsTargetCount++;
            $totCabangTargetPeriod += $m['total'];

            $aPass  = $m['alvin'] >= $TARGET_SPV;
            $ryPass = $m['ryan'] >= $TARGET_SPV;
            $rvPass = $m['riva'] >= $TARGET_SPV;
            $cPass  = $m['total'] >= $TARGET_CABANG;

            if ($aPass) { $scoreAlvin++; $alvinMetCount++; $sAlvin = 1; } else { $scoreAlvin--; $sAlvin = -1; }
            if ($ryPass) { $scoreRyan++; $ryanMetCount++; $sRyan = 1; } else { $scoreRyan--; $sRyan = -1; }
            if ($rvPass) { $scoreRiva++; $rivaMetCount++; $sRiva = 1; } else { $scoreRiva--; $sRiva = -1; }
            if ($cPass) { $cabangMetCount++; $cabangStatus = 'tercapai'; } else { $cabangStatus = 'kurang'; }
        }

        $monthlyTrend[] = [
            'bulan'         => $mKey,
            'alvin'         => $m['alvin'],
            'ryan'          => $m['ryan'],
            'riva'          => $m['riva'],
            'other'         => $m['other'],
            'total'         => $m['total'],
            'appraisals'    => $m['appraisals'],
            'target_spv'    => $TARGET_SPV,
            'target_cabang' => $TARGET_CABANG,
            'score_alvin'   => $sAlvin,
            'score_ryan'    => $sRyan,
            'score_riva'    => $sRiva,
            'cabang_status' => $cabangStatus,
            'is_pre_target' => $isPreTarget,
        ];
    }

    $totalDealVal = 0;
    foreach ($items as $it) {
        if (!empty($it['is_deal'])) $totalDealVal += ($it['harga'] ?? 0);
    }

    $totalItems = count($items);
    $kpi = [
        'total_deal_ytd'         => $totAll,
        'total_deal_alvin'       => $totAlvin,
        'total_deal_ryan'        => $totRyan,
        'total_deal_riva'        => $totRiva,
        'spv_monthly_target'     => $TARGET_SPV,
        'branch_monthly_target'  => $TARGET_CABANG,
        'target_start_month'     => 'Maret',
        'target_months_count'    => $monthsTargetCount,
        'score_alvin'            => $scoreAlvin,
        'score_ryan'             => $scoreRyan,
        'score_riva'             => $scoreRiva,
        'alvin_met_count'        => $alvinMetCount,
        'ryan_met_count'         => $ryanMetCount,
        'riva_met_count'         => $rivaMetCount,
        'cabang_met_count'       => $cabangMetCount,
        'cabang_target_period'   => $totCabangTargetPeriod,
        'cabang_total_target'    => $monthsTargetCount * $TARGET_CABANG,
        'total_appraisals_sheet' => $totalItems,
        'deals_in_sheet'         => $totAll,
        'win_rate_sheet'         => $totalItems > 0 ? round(($totAll / $totalItems) * 100, 1) : 0,
        'total_deal_value_sheet' => $totalDealVal,
        'avg_deal_value_sheet'   => $totAll > 0 ? (int)round($totalDealVal / $totAll) : 0,
    ];

    return [
        'source'        => 'Google Spreadsheet Live (Trade-In OLX)',
        'sheet_id'      => '1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4',
        'gid'           => '1623989443',
        'updated_at'    => gmdate('c'),
        'kpi'           => $kpi,
        'monthly_trend' => $monthlyTrend,
        'brand_counts'  => $brandCounts,
        'status_counts' => $statusCounts,
        'items'         => $items,
    ];
}

function handleOlxDataRequest(string $rootDir): void {
    $force = (($_GET['refresh'] ?? '') === '1' || ($_GET['refresh'] ?? '') === 'true' || ($_GET['sync'] ?? '') === 'true');
    $cacheKey = 'olx_tradein_analytics';

    $snap = getSnapshot($cacheKey);
    $cached = is_array($snap['payload'] ?? null) ? $snap['payload'] : null;
    $cachedTs = !empty($snap['updated_at']) ? strtotime((string)$snap['updated_at']) : 0;

    if (!$force && $cached && !empty($cached['items']) && (time() - $cachedTs < 120)) {
        echo json_encode($cached, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    try {
        $csvMain = olxFetchCsv('https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/export?format=csv&gid=1623989443');
        $csvDes  = olxFetchCsv('https://docs.google.com/spreadsheets/d/1mYMEPVXSJidgDAf7no-k5Nm-yMwhDtLwiWCgKIk88UA/export?format=csv&gid=945597631');

        if (strlen(trim($csvMain)) > 100) {
            $parsed = olxParsePayload($csvMain, $csvDes);
            saveSnapshot($cacheKey, $parsed, 'google_sheets_olx');
            echo json_encode($parsed, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }
    } catch (Throwable $ignore) {}

    if ($cached && !empty($cached['items'])) {
        echo json_encode($cached, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    $localPath = $rootDir . DIRECTORY_SEPARATOR . 'data' . DIRECTORY_SEPARATOR . 'olx_tradein_analytics.json';
    if (file_exists($localPath)) {
        $raw = @file_get_contents($localPath);
        if ($raw) {
            echo $raw;
            exit;
        }
    }

    http_response_code(500);
    echo json_encode(['error' => 'Gagal memuat data Trade-In OLX Autos']);
    exit;
}
