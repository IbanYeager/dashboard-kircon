<?php
/**
 * Live Google Sheet "list BOOKING" (1b60d-JO50LU4KyywuULokmDIU7z3Ts_1, gid=1751906512)
 * parser & cache untuk Kalender Jadwal Booking Servis di Hostinger PHP
 */

function bkFetchCsv(string $url): string {
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS      => 5,
            CURLOPT_TIMEOUT        => 20,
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
        'http' => ['method' => 'GET', 'timeout' => 20, 'header' => "User-Agent: Mozilla/5.0\r\n"]
    ]);
    $data = @file_get_contents($url, false, $ctx);
    if ($data === false) throw new RuntimeException("Failed fetching $url");
    return $data;
}

function bkParseCsv(string $csv): array {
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

function bkParseBookingDate(?string $rawStr, $tglHint = null, $blnHint = null, $thnHint = null): ?string {
    static $monthMap = [
        'januari' => 1, 'jan' => 1, 'january' => 1,
        'februari' => 2, 'feb' => 2, 'february' => 2,
        'maret' => 3, 'mar' => 3, 'march' => 3,
        'april' => 4, 'apr' => 4,
        'mei' => 5, 'may' => 5,
        'juni' => 6, 'jun' => 6, 'june' => 6,
        'juli' => 7, 'jul' => 7, 'july' => 7,
        'agustus' => 8, 'agt' => 8, 'ags' => 8, 'aug' => 8, 'august' => 8,
        'september' => 9, 'sep' => 9,
        'oktober' => 10, 'okt' => 10, 'oct' => 10, 'october' => 10,
        'november' => 11, 'nov' => 11,
        'desember' => 12, 'des' => 12, 'dec' => 12, 'december' => 12,
    ];
    $s = trim((string)$rawStr);
    if ($s === '') return null;

    if (preg_match('/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/', $s, $m)) {
        $p1 = (int)$m[1];
        $p2 = (int)$m[2];
        $yr = (int)$m[3];
        if ($yr < 100) $yr += 2000;

        if ($p1 > 12) {
            $day = $p1;
            $month = $p2;
        } elseif ($p2 > 12) {
            $month = $p1;
            $day = $p2;
        } else {
            $tHintNum = (int)$tglHint;
            $blnKey = strtolower(trim((string)$blnHint));
            $bHintNum = $monthMap[$blnKey] ?? (int)$blnHint;
            if ($bHintNum && $tHintNum && $p1 === $tHintNum && $p2 === $bHintNum && $p1 !== $p2) {
                $day = $p1;
                $month = $p2;
            } else {
                // Default DD/MM/YYYY if tgl/bln hint unavailable, or MM/DD/YYYY if p1<=12
                $month = $p1;
                $day = $p2;
            }
        }
        if ($month >= 1 && $month <= 12 && $day >= 1 && $day <= 31 && $yr >= 2020) {
            return sprintf('%04d-%02d-%02d', $yr, $month, $day);
        }
    }

    if (preg_match('/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/', $s, $m)) {
        return sprintf('%04d-%02d-%02d', (int)$m[1], (int)$m[2], (int)$m[3]);
    }
    return null;
}

function handleBookingCalendarRequest(): void {
    $force = (($_GET['refresh'] ?? '') === '1' || ($_GET['sync'] ?? '') === 'true');
    $cacheKey = 'booking_calendar_cache';

    $snap = getSnapshot($cacheKey);
    $cached = is_array($snap['payload'] ?? null) ? $snap['payload'] : null;
    $cachedTs = (int)($cached['_cached_at'] ?? 0);

    if (!$force && $cached && isset($cached['records']) && (time() - $cachedTs < 60)) {
        unset($cached['_cached_at']);
        echo json_encode($cached, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    try {
        $url = 'https://docs.google.com/spreadsheets/d/1b60d-JO50LU4KyywuULokmDIU7z3Ts_1/export?format=csv&gid=1751906512';
        $csv = bkFetchCsv($url);
        $rows = bkParseCsv($csv);

        $headerIdx = -1;
        foreach ($rows as $idx => $r) {
            if (!is_array($r)) continue;
            $hasNopol = false;
            $hasTglBook = false;
            foreach ($r as $c) {
                $lc = strtolower((string)$c);
                if (strpos($lc, 'no polisi') !== false) $hasNopol = true;
                if (strpos($lc, 'tanggal booking') !== false) $hasTglBook = true;
            }
            if ($hasNopol && $hasTglBook) {
                $headerIdx = $idx;
                break;
            }
        }
        if ($headerIdx < 0) $headerIdx = 1;

        $headers = array_map(static function ($h) {
            return strtolower(trim(preg_replace('/\s+/', ' ', (string)$h)));
        }, $rows[$headerIdx] ?? []);

        $col = static function (string $kw) use ($headers): int {
            foreach ($headers as $k => $h) {
                if (strpos($h, $kw) !== false) return $k;
            }
            return -1;
        };
        $lastCol = static function (string $exact) use ($headers): int {
            $found = -1;
            foreach ($headers as $k => $h) {
                if ($h === $exact) $found = $k;
            }
            return $found;
        };

        $iPic       = $col('pic booking');
        $iTipe      = $col('tipe booking');
        $iNopol     = $col('no polisi');
        $iFrom      = $col('booking from');
        $iNama      = $col('nama pelanggan');
        $iModel     = $col('tipe kendaraan');
        $iPerbaikan = $col('tipe perbaikan');
        $iKeluhan   = $col('keluhan');
        $iTglBook   = $col('tanggal booking');
        $iJam       = $col('jam booking');
        $iResched   = $col('tanggal reschedule');
        $iCancel    = $col('cancel/ reschedule');
        $iStatus    = $col('status kedatangan');
        $iWa        = $col('nomer wa');
        $iTgl       = $lastCol('tgl');
        $iBln       = $lastCol('bulan');
        $iThn       = $lastCol('tahun');

        $records = [];
        $nRows = count($rows);
        for ($i = $headerIdx + 1; $i < $nRows; $i++) {
            $r = $rows[$i];
            if (!is_array($r)) continue;
            $nopol = $iNopol >= 0 ? trim((string)($r[$iNopol] ?? '')) : '';
            $nama  = $iNama >= 0 ? trim((string)($r[$iNama] ?? '')) : '';
            if ($nopol === '' && $nama === '') continue;

            $rawResched = $iResched >= 0 ? trim((string)($r[$iResched] ?? '')) : '';
            $rawTglBook = $iTglBook >= 0 ? trim((string)($r[$iTglBook] ?? '')) : '';
            $tHint = $iTgl >= 0 ? ($r[$iTgl] ?? null) : null;
            $bHint = $iBln >= 0 ? ($r[$iBln] ?? null) : null;
            $yHint = $iThn >= 0 ? ($r[$iThn] ?? null) : null;

            $dateStr = bkParseBookingDate($rawResched, $tHint, $bHint, $yHint)
                ?: bkParseBookingDate($rawTglBook, $tHint, $bHint, $yHint);
            if (!$dateStr) continue;
            $yr = (int)substr($dateStr, 0, 4);
            if ($yr < 2026) continue;

            $records[] = [
                'date'      => $dateStr,
                'jam'       => $iJam >= 0 ? trim((string)($r[$iJam] ?? '')) : '',
                'nopol'     => $nopol !== '' ? $nopol : '-',
                'nama'      => $nama !== '' ? $nama : '-',
                'model'     => $iModel >= 0 ? trim((string)($r[$iModel] ?? '')) : '',
                'tipe'      => $iTipe >= 0 ? trim((string)($r[$iTipe] ?? '')) : '',
                'from'      => $iFrom >= 0 ? trim((string)($r[$iFrom] ?? '')) : '',
                'pic'       => $iPic >= 0 ? trim((string)($r[$iPic] ?? '')) : '',
                'perbaikan' => $iPerbaikan >= 0 ? trim((string)($r[$iPerbaikan] ?? '')) : '',
                'keluhan'   => $iKeluhan >= 0 ? trim((string)($r[$iKeluhan] ?? '')) : '',
                'cancel'    => $iCancel >= 0 ? trim((string)($r[$iCancel] ?? '')) : '',
                'status'    => $iStatus >= 0 ? trim((string)($r[$iStatus] ?? '')) : '',
                'wa'        => $iWa >= 0 ? trim((string)($r[$iWa] ?? '')) : '',
            ];
        }

        $payload = [
            'success'       => true,
            'source'        => 'Google Sheet Booking Service (GID: 1751906512)',
            'last_updated'  => gmdate('c'),
            'total_records' => count($records),
            'records'       => $records,
        ];
        saveSnapshot($cacheKey, $payload + ['_cached_at' => time()], 'booking_calendar_sync');
        echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    } catch (Throwable $e) {
        if ($cached && isset($cached['records'])) {
            unset($cached['_cached_at']);
            echo json_encode($cached, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }
        http_response_code(500);
        echo json_encode(['success' => false, 'error' => $e->getMessage()]);
        exit;
    }
}
