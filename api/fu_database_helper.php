<?php
/**
 * Live Google Sheet "Database" (gid=622548953) parser & cache untuk Hostinger PHP
 * Streaming CSV parser untuk efisiensi memori pada dataset besar (>15.000 baris).
 */

function fuResolveSpvName(string $salesName, string $rawSpv = ''): string {
    static $map = [
        'RAHMAWATI' => 'FERYANTO', 'REGYAWAN KURNIA' => 'FERYANTO', 'JAJANG NURJAMAN' => 'FERYANTO',
        'YANI ANDRIYANI' => 'FERYANTO', 'ERICK JANUAR LISAPALY' => 'FERYANTO', 'DENO' => 'FERYANTO',
        'DENI ALFIAN' => 'FERYANTO', 'GALIH HARISTIANTO' => 'FERYANTO', 'JUARNA KARMAN PUTRA' => 'FERYANTO',
        'DADAN DARMADI' => 'FERYANTO', 'FANI PERMANI' => 'FERYANTO', 'NOFIA NURIFAH' => 'FERYANTO',
        'REZA PAHLEVI PUTRA PRIBADI' => 'FERYANTO', 'SENOAJI' => 'FERYANTO', 'DEAN NUR IMAN' => 'FERYANTO',
        'ISNA NURHAYATI' => 'FERYANTO', 'AGTHY EIKA PRATIWI' => 'FERYANTO', 'FREDERICK NEO KAIAMAN' => 'FERYANTO',
        'DENI SETIAWAN' => 'FERYANTO', 'WENDI KANDAYAN' => 'FERYANTO', 'NAFIS' => 'FERYANTO',
        'EGY' => 'FERYANTO', 'RAHMA' => 'FERYANTO', 'ERIK' => 'FERYANTO',
        'YENI' => 'ALVIN', 'RIZKI RISMAWAN' => 'ALVIN', 'RIZKY' => 'ALVIN', 'INDAH PITALOKA' => 'ALVIN',
        'DERI NURSANDI' => 'ALVIN', 'ANDRI JAYA LAKSANA' => 'ALVIN', 'MUHAMMAD FADIL FAHMI RUSTANDI' => 'ALVIN',
        'TOPIK HIDAYAT' => 'ALVIN', 'DADI SOBARI' => 'ALVIN', 'ARDIAN PURNAMA' => 'ALVIN',
        'NOVA KHAIRUNNISA SUMARNA' => 'ALVIN', 'AHMAD MAULANA' => 'ALVIN', 'FADHIL MUHAMMAD' => 'ALVIN',
        'LUVITA DAMAYANTI' => 'ALVIN', 'RICO ADE SAPUTRA' => 'ALVIN', 'ARIEF PRABOWO' => 'ALVIN',
        'HINGKI ZULFIKAR' => 'ALVIN', 'INTAN OCTAVIA' => 'ALVIN', 'REVALDO PANJAITAN' => 'ALVIN',
        'KHARISMA GALIH PUTRA' => 'RIVA', 'RIDWAN MUSTOFA' => 'RIVA', 'GIYONO' => 'RIVA',
        'RIZAL SAEPUL ROHMAN' => 'RIVA', 'RIDWAN EFENDI' => 'RIVA', 'RIDWAN DWI AZHARI' => 'RIVA',
        'SYAFRIL AGUNG SEFILA' => 'RIVA', 'AGUS SUPARMAN' => 'RIVA', 'SINTA MUSTIKA' => 'RIVA',
        'NURI LESTARI KRISTIANTY' => 'RIVA', 'RENI NURBAYANI' => 'RIVA', 'BADII ADITIA' => 'RIVA',
        'DIAN SITI NURWENDAH' => 'RIVA', 'WULAN FITRI ANDRIYANI' => 'RIVA', 'SHOVIA SYAFANY' => 'RIVA',
    ];
    $s = strtoupper(trim($salesName));
    if ($s !== '') {
        if (isset($map[$s])) return $map[$s];
        foreach ($map as $k => $v) {
            if (strpos($s, $k) !== false || strpos($k, $s) !== false) return $v;
        }
    }
    $spv = strtoupper(trim($rawSpv));
    if (strpos($spv, 'FERYANTO') !== false || strpos($spv, 'RYAN') !== false) return 'FERYANTO';
    if (strpos($spv, 'ALVIN') !== false) return 'ALVIN';
    if (strpos($spv, 'RIVA') !== false || strpos($spv, 'CAISARIVA') !== false) return 'RIVA';
    return $spv;
}

function fuClassifyTerritory(string $kecRaw, string $kotaRaw): string {
    static $kec8 = [
        'ANDIR', 'ANTAPANI', 'ARCAMANIK', 'BOJONGLOA KIDUL',
        'CIDADAP', 'BUAH BATU', 'BUAHBATU', 'UJUNG BERUNG', 'UJUNGBERUNG',
        'KIARACONDONG', 'KIARA CONDONG'
    ];
    static $kec22 = [
        'BANDUNG KIDUL', 'BANDUNG KULON', 'REGOL', 'SUMUR BANDUNG',
        'CIBIRU', 'BATUNUNGGAL', 'PANYILEUKAN', 'CICENDO', 'RANCASARI',
        'SUKASARI', 'COBLONG', 'LENGKONG', 'MANDALAJATI', 'CIBEUNYING KALER',
        'BOJONGLOA KALER', 'CIBEUNYING KIDUL', 'BANDUNG WETAN', 'BABAKAN CIPARAY',
        'GEDEBAGE', 'CINAMBO', 'ASTANA ANYAR', 'ASTANAANYAR', 'SUKAJADI'
    ];
    $loc = strtoupper(trim($kecRaw . ' ' . $kotaRaw));
    $loc = preg_replace('/[^A-Z0-9 ]/', ' ', $loc);
    $loc = preg_replace('/\s+/', ' ', $loc);
    if ($loc !== '') {
        foreach ($kec8 as $d) {
            if (strpos($loc, $d) !== false) return 'kec8';
        }
        foreach ($kec22 as $d) {
            if (strpos($loc, $d) !== false) return 'med22';
        }
    }
    return 'other';
}

function fuFetchCsvToTemp(string $url) {
    $fp = fopen('php://temp', 'w+b');
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS      => 5,
            CURLOPT_TIMEOUT        => 25,
            CURLOPT_USERAGENT      => 'Mozilla/5.0',
        ]);
        $data = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err  = curl_error($ch);
        curl_close($ch);
        if ($data !== false && $code < 400) {
            fwrite($fp, (string)$data);
            unset($data);
            rewind($fp);
            return $fp;
        }
        fclose($fp);
        throw new RuntimeException($err ?: "HTTP $code");
    }
    $ctx = stream_context_create([
        'http' => ['method' => 'GET', 'timeout' => 25, 'header' => "User-Agent: Mozilla/5.0\r\n"]
    ]);
    $data = @file_get_contents($url, false, $ctx);
    if ($data === false) {
        fclose($fp);
        throw new RuntimeException("Failed fetching $url");
    }
    fwrite($fp, $data);
    unset($data);
    rewind($fp);
    return $fp;
}

function fuBuildPayloadFromStreams($rawFp, $doFp = null, bool $summaryOnly = false): array {
    $doByVin = [];
    $doByCust = [];
    if ($doFp) {
        $doHdr = fgetcsv($doFp);
        if (is_array($doHdr)) {
            $dh = array_map(function ($x) { return strtolower(trim((string)$x)); }, $doHdr);
            $iDoVin = array_search('chasis', $dh, true);
            $iDoCust = array_search('customer', $dh, true);
            $iDoSales = array_search('sales person2', $dh, true);
            if ($iDoSales === false) $iDoSales = array_search('sales person', $dh, true);
            $iDoSpv = array_search('supervisor', $dh, true);
            while (($dr = fgetcsv($doFp)) !== false) {
                $v = $iDoVin !== false ? strtoupper(trim((string)($dr[$iDoVin] ?? ''))) : '';
                $c = $iDoCust !== false ? strtoupper(trim((string)($dr[$iDoCust] ?? ''))) : '';
                $sl = $iDoSales !== false ? strtoupper(trim((string)($dr[$iDoSales] ?? ''))) : '';
                $sv = fuResolveSpvName($sl, $iDoSpv !== false ? (string)($dr[$iDoSpv] ?? '') : '');
                if ($sl !== '') {
                    if ($v !== '') $doByVin[$v] = ['sales' => $sl, 'spv' => $sv];
                    if ($c !== '') $doByCust[$c] = ['sales' => $sl, 'spv' => $sv];
                }
            }
        }
        fclose($doFp);
    }

    $hdrRow = fgetcsv($rawFp);
    if (!is_array($hdrRow) || count($hdrRow) < 3) {
        fclose($rawFp);
        throw new RuntimeException('Header sheet Database tidak valid');
    }

    $hdr = array_map(function ($h) { return trim((string)$h); }, $hdrRow);
    $col = function (string $name) use ($hdr): int {
        $idx = array_search($name, $hdr, true);
        if ($idx !== false) return $idx;
        $lower = strtolower($name);
        foreach ($hdr as $k => $h) {
            if (strtolower($h) === $lower) return $k;
        }
        return -1;
    };

    $iVin = $col('no rangka');
    $iEquip = $col('Equipment No.');
    $iNopol = $col('Police Reg No.');
    if ($iNopol < 0) $iNopol = $col('Police Reg No');
    $iPkbNo = $col('PKB No.');
    $iPkbDate = $col('PKB Date');
    $iCust = $col('Customer Name');
    $iPhone1 = $col('No Tlp/Hp');
    $iPhone2 = $col('Decision Maker Phone');
    $iPhone3 = $col('Contact Person Phone');
    $iModel = $col('Tipe Kendaraan');
    if ($iModel < 0) $iModel = $col('Operation Description');
    $iProdYr = $col('Tahun Produksi');
    $iAddr = $col('Customer Address');
    $iKec = $col('Kecamatan');
    $iKota = $col('Kota/Kabupaten');
    $iTahun = $col('TAHUN');
    $iConn = $col('Connected');
    $iCont = $col('Contacted');
    $iPros = $col('Prospect');
    $iSpk = $col('SPK');
    $iRem = $col('Remarks');
    $iStat = $col('Status FU');
    $iRea = $col('Reason Follow up');
    $iSales = $col('Sales FU');

    $iAllDo = -1;
    $iAllSpk = -1;
    foreach ($hdr as $k => $h) {
        if ($iAllDo < 0 && preg_match('/^all\s*do$/i', $h)) $iAllDo = $k;
        if ($iAllSpk < 0 && preg_match('/^all\s*spk$/i', $h)) $iAllSpk = $k;
    }

    $get = function (array $r, int $idx): string {
        return ($idx >= 0 && isset($r[$idx])) ? trim((string)$r[$idx]) : '';
    };
    $isTrue = function (string $v): bool {
        return ($v === 'TRUE' || $v === '1' || $v === 'YA' || $v === 'YES');
    };

    $salesMap = [];
    $statusMap = [];
    $reasonMap = [];
    $remarksMap = [];
    $soldModelMap = [];

    $funnelAll = ['total_sheet' => 0, 'total' => 0, 'followed' => 0, 'connected' => 0, 'contacted' => 0, 'prospect' => 0, 'hot' => 0, 'spk' => 0, 'doCount' => 0];
    $funnel8   = ['total_sheet' => 0, 'total' => 0, 'followed' => 0, 'connected' => 0, 'contacted' => 0, 'prospect' => 0, 'hot' => 0, 'spk' => 0, 'doCount' => 0];
    $tierCounts2026 = ['all' => 0, 'kec8' => 0, 'med22' => 0, 'other' => 0];

    $spvFunnels = [
        'FERYANTO' => ['potency' => 0, 'cust_fu' => 0, 'connected' => 0, 'contacted' => 0, 'hot_prospect' => 0, 'spk' => 0, 'do_unit' => 0],
        'ALVIN'    => ['potency' => 0, 'cust_fu' => 0, 'connected' => 0, 'contacted' => 0, 'hot_prospect' => 0, 'spk' => 0, 'do_unit' => 0],
        'RIVA'     => ['potency' => 0, 'cust_fu' => 0, 'connected' => 0, 'contacted' => 0, 'hot_prospect' => 0, 'spk' => 0, 'do_unit' => 0],
    ];
    $byStatus = [
        'Belum Dihubungi' => 0,
        'Menunggu Respon' => 0,
        'Tertarik / Jadwal Servis' => 0,
        'Deal / Selesai' => 0,
        'Tidak Tertarik' => 0,
    ];
    $unassignedSpv = 0;

    $records = [];
    $rowIndex = 0;
    while (($r = fgetcsv($rawFp)) !== false) {
        $rowIndex++;
        if (!is_array($r) || count($r) < 5) continue;

        $vin = $get($r, $iVin) ?: $get($r, $iEquip);
        $nama = $get($r, $iCust);
        if ($vin === '' && $nama === '') continue;

        $tahun = $get($r, $iTahun);
        $kecamatan = $get($r, $iKec);
        $city = $get($r, $iKota);
        $group = fuClassifyTerritory($kecamatan, $city);

        $salesFu = $get($r, $iSales);
        $statusFu = $get($r, $iStat);
        $reasonFu = $get($r, $iRea);
        $remarks = $get($r, $iRem);
        $remUpper = strtoupper($remarks);
        $statUpper = strtoupper($statusFu);

        $connected = $isTrue(strtoupper($get($r, $iConn)));
        $contacted = $isTrue(strtoupper($get($r, $iCont)));
        $prospect  = $isTrue(strtoupper($get($r, $iPros)));
        $isDo      = $isTrue(strtoupper($get($r, $iAllDo))) || $remUpper === 'SUDAH DO';
        $spk       = $isTrue(strtoupper($get($r, $iSpk))) || $isTrue(strtoupper($get($r, $iAllSpk))) || $remUpper === 'BARU SPK' || $isDo;
        $isHot     = $prospect || strpos($remUpper, 'JANJIAN') !== false || strpos($remUpper, 'TERTARIK') !== false || $spk;
        $isFollowedUp = ($salesFu !== '' || $statusFu !== '' || $connected || $contacted || $prospect || $spk);

        $doMatch = ($vin !== '' && isset($doByVin[strtoupper($vin)])) ? $doByVin[strtoupper($vin)]
            : (($nama !== '' && isset($doByCust[strtoupper($nama)])) ? $doByCust[strtoupper($nama)] : null);

        $effectiveSalesFu = $salesFu !== '' ? $salesFu : ($doMatch['sales'] ?? '');
        $effectiveSpv = fuResolveSpvName($effectiveSalesFu, $doMatch['spv'] ?? '');

        $funnelAll['total_sheet']++;
        $funnelAll['total']++;
        if ($isFollowedUp) $funnelAll['followed']++;
        if ($connected) $funnelAll['connected']++;
        if ($contacted) $funnelAll['contacted']++;
        if ($prospect) $funnelAll['prospect']++;
        if ($isHot) $funnelAll['hot']++;
        if ($spk) $funnelAll['spk']++;
        if ($isDo) $funnelAll['doCount']++;

        if ($group === 'kec8') {
            $funnel8['total_sheet']++;
            $funnel8['total']++;
            if ($isFollowedUp) $funnel8['followed']++;
            if ($connected) $funnel8['connected']++;
            if ($contacted) $funnel8['contacted']++;
            if ($prospect) $funnel8['prospect']++;
            if ($isHot) $funnel8['hot']++;
            if ($spk) $funnel8['spk']++;
            if ($isDo) $funnel8['doCount']++;
        }

        if ($tahun === '2026') {
            $tierCounts2026['all']++;
            if (isset($tierCounts2026[$group])) $tierCounts2026[$group]++;
        }

        if ($effectiveSpv !== '' && isset($spvFunnels[$effectiveSpv])) {
            $spvFunnels[$effectiveSpv]['potency']++;
            if ($isFollowedUp) $spvFunnels[$effectiveSpv]['cust_fu']++;
            if ($connected) $spvFunnels[$effectiveSpv]['connected']++;
            if ($contacted) $spvFunnels[$effectiveSpv]['contacted']++;
            if ($isHot) $spvFunnels[$effectiveSpv]['hot_prospect']++;
            if ($spk) $spvFunnels[$effectiveSpv]['spk']++;
            if ($isDo) $spvFunnels[$effectiveSpv]['do_unit']++;
        } else {
            $unassignedSpv++;
        }

        if (!$isFollowedUp) {
            $byStatus['Belum Dihubungi']++;
        } elseif ($spk || $isDo) {
            $byStatus['Deal / Selesai']++;
        } elseif ($isHot) {
            $byStatus['Tertarik / Jadwal Servis']++;
        } elseif (strpos($statUpper, 'TIDAK') !== false || strpos($statUpper, 'REJECT') !== false || strpos($statUpper, 'CANCEL') !== false) {
            $byStatus['Tidak Tertarik']++;
        } else {
            $byStatus['Menunggu Respon']++;
        }

        $latestModel = strtoupper($get($r, $iModel) ?: 'NO DATA');
        if ($spk || $isDo) {
            $mKey = ($latestModel !== '' && $latestModel !== '-' && $latestModel !== 'NO DATA') ? $latestModel : 'LAINNYA';
            if (!isset($soldModelMap[$mKey])) $soldModelMap[$mKey] = ['model' => $mKey, 'spk' => 0, 'do' => 0];
            if ($spk) $soldModelMap[$mKey]['spk']++;
            if ($isDo) $soldModelMap[$mKey]['do']++;
        }

        if ($effectiveSalesFu !== '') {
            if (!isset($salesMap[$effectiveSalesFu])) {
                $salesMap[$effectiveSalesFu] = ['name' => $effectiveSalesFu, 'spv' => $effectiveSpv, 'total' => 0, 'connected' => 0, 'contacted' => 0, 'prospect' => 0, 'spk' => 0, 'doCount' => 0];
            }
            $salesMap[$effectiveSalesFu]['total']++;
            if ($connected) $salesMap[$effectiveSalesFu]['connected']++;
            if ($contacted) $salesMap[$effectiveSalesFu]['contacted']++;
            if ($prospect) $salesMap[$effectiveSalesFu]['prospect']++;
            if ($spk) $salesMap[$effectiveSalesFu]['spk']++;
            if ($isDo) $salesMap[$effectiveSalesFu]['doCount']++;
        }
        if ($statusFu !== '') $statusMap[$statusFu] = ($statusMap[$statusFu] ?? 0) + 1;
        if ($reasonFu !== '') $reasonMap[$reasonFu] = ($reasonMap[$reasonFu] ?? 0) + 1;
        if ($remarks !== '')  $remarksMap[$remarks] = ($remarksMap[$remarks] ?? 0) + 1;

        if (!$summaryOnly) {
            $phone = $get($r, $iPhone1) ?: ($get($r, $iPhone2) ?: $get($r, $iPhone3));
            $rec = [
                'id'           => $rowIndex + 1,
                'vin'          => $vin,
                'nopol'        => $get($r, $iNopol),
                'nama'         => $nama ?: '-',
                'alamat'       => $get($r, $iAddr),
                'kecamatan'    => $kecamatan,
                'city'         => $city,
                'group'        => $group,
                'latestModel'  => $latestModel,
                'prodYear'     => $get($r, $iProdYr),
                'pkbNo'        => $get($r, $iPkbNo),
                'pkbDate'      => $get($r, $iPkbDate),
                'tahun'        => $tahun,
            ];
            if ($phone !== '') $rec['phone'] = $phone;
            if ($connected) $rec['connected'] = true;
            if ($contacted) $rec['contacted'] = true;
            if ($prospect) $rec['prospect'] = true;
            if ($spk) { $rec['spk'] = true; $rec['modelSPK'] = $latestModel; }
            if ($isHot) $rec['isHot'] = true;
            if ($isDo) $rec['isDo'] = true;
            if ($remarks !== '') $rec['remarks'] = $remarks;
            if ($statusFu !== '') $rec['statusFU'] = $statusFu;
            if ($reasonFu !== '') $rec['reasonFU'] = $reasonFu;
            if ($effectiveSalesFu !== '') $rec['salesFU'] = $effectiveSalesFu;
            if ($effectiveSpv !== '') $rec['spv'] = $effectiveSpv;
            if ($isFollowedUp) $rec['isFollowedUp'] = true;

            $records[] = $rec;
        }
    }
    fclose($rawFp);

    if ($funnelAll['total'] < 5) {
        throw new RuntimeException('Data sheet Database terlalu sedikit');
    }

    $soldModels = array_values($soldModelMap);
    usort($soldModels, function ($a, $b) {
        $sa = $a['spk'] + $a['do'];
        $sb = $b['spk'] + $b['do'];
        return $sb === $sa ? 0 : ($sb > $sa ? 1 : -1);
    });

    $salesPerf = [];
    foreach ($salesMap as $sm) {
        $spvLabel = $sm['spv'] === 'FERYANTO' ? 'Pak Ryan' : ($sm['spv'] === 'ALVIN' ? 'Pak Alvin' : ($sm['spv'] === 'RIVA' ? 'Pak Riva' : 'Cabang'));
        $salesPerf[] = [
            'name'            => $sm['name'],
            'spv'             => $spvLabel,
            'total_assigned'  => $sm['total'],
            'processed_count' => $sm['total'],
            'success_count'   => $sm['spk'],
        ];
    }
    usort($salesPerf, function ($a, $b) {
        return $b['processed_count'] === $a['processed_count'] ? 0 : ($b['processed_count'] > $a['processed_count'] ? 1 : -1);
    });

    $spvPerf = [
        ['name' => 'Pak Ryan',  'sales_count' => 24, 'total_allocated' => $spvFunnels['FERYANTO']['potency'], 'processed_count' => $spvFunnels['FERYANTO']['cust_fu'], 'deal_count' => $spvFunnels['FERYANTO']['spk'], 'do_count' => $spvFunnels['FERYANTO']['do_unit']],
        ['name' => 'Pak Alvin', 'sales_count' => 24, 'total_allocated' => $spvFunnels['ALVIN']['potency'],    'processed_count' => $spvFunnels['ALVIN']['cust_fu'],    'deal_count' => $spvFunnels['ALVIN']['spk'],    'do_count' => $spvFunnels['ALVIN']['do_unit']],
        ['name' => 'Pak Riva',  'sales_count' => 9,  'total_allocated' => $spvFunnels['RIVA']['potency'],     'processed_count' => $spvFunnels['RIVA']['cust_fu'],     'deal_count' => $spvFunnels['RIVA']['spk'],     'do_count' => $spvFunnels['RIVA']['do_unit']],
    ];

    $sftSummary = [
        'total'            => $funnelAll['total'],
        'unassigned_spv'   => $unassignedSpv,
        'do_count'         => $funnelAll['doCount'],
        'byStatus'         => $byStatus,
        'funnel'           => [
            'potency'      => $funnelAll['total'],
            'cust_fu'      => $funnelAll['followed'],
            'connected'    => $funnelAll['connected'],
            'contacted'    => $funnelAll['contacted'],
            'hot_prospect' => $funnelAll['hot'],
            'spk'          => $funnelAll['spk'],
            'do_unit'      => $funnelAll['doCount'],
        ],
        'spvFunnels'       => $spvFunnels,
        'spvPerformance'   => $spvPerf,
        'salesPerformance' => array_slice($salesPerf, 0, 30),
        'soldModels'       => $soldModels,
    ];

    $totalRec = count($records);
    $fuRate = $totalRec > 0 ? round(($funnelAll['followed'] / $totalRec) * 100, 1) : 0;
    $spkConv = $funnelAll['followed'] > 0 ? round(($funnelAll['spk'] / $funnelAll['followed']) * 100, 1) : 0;

    return [
        'meta' => [
            'source'           => 'Google Spreadsheet Master: Sheet Database',
            'spreadsheetId'    => '1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4',
            'gid'              => '622548953',
            'url'              => 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit?gid=622548953#gid=622548953',
            'last_updated'     => gmdate('c'),
            'total_sheet_rows' => $funnelAll['total_sheet'],
            'total_records'    => $totalRec,
        ],
        'summary' => [
            'total_sheet_rows'       => $funnelAll['total_sheet'],
            'total_records'          => $totalRec,
            'total_followed_up'      => $funnelAll['followed'],
            'total_unassigned'       => $totalRec - $funnelAll['followed'],
            'follow_up_rate_percent' => $fuRate,
            'total_connected'        => $funnelAll['connected'],
            'total_contacted'        => $funnelAll['contacted'],
            'total_prospect'         => $funnelAll['prospect'],
            'total_hot_prospect'     => $funnelAll['hot'],
            'total_spk'              => $funnelAll['spk'],
            'total_do'               => $funnelAll['doCount'],
            'spk_conversion_percent' => $spkConv,
            'funnel_all'             => $funnelAll,
            'funnel_8kec'            => $funnel8,
            'territory_counts'       => $tierCounts2026,
            'sales_breakdown'        => $salesMap,
            'status_breakdown'       => $statusMap,
            'remarks_breakdown'      => $remarksMap,
            'reason_breakdown'       => $reasonMap,
            'sft_summary'            => $sftSummary,
        ],
        'records' => $records,
    ];
}

function handleFuDatabaseRequest(string $rootDir): void {
    @ini_set('memory_limit', '512M');
    @set_time_limit(60);
    $debug = (($_GET['debug'] ?? '') === '1');
    if ($debug) {
        @ini_set('display_errors', '1');
        @error_reporting(E_ALL);
        while (ob_get_level() > 0) { @ob_end_flush(); }
        @ob_implicit_flush(true);
        echo "STEP1:start\n";
    }
    register_shutdown_function(function () {
        $err = error_get_last();
        if ($err && in_array($err['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true)) {
            if (!headers_sent()) {
                http_response_code(500);
                header('Content-Type: application/json; charset=utf-8');
            }
            echo json_encode(['error' => $err['message'], 'line' => $err['line'], 'file' => basename($err['file'])]);
        }
    });

    $action = (string)($_GET['action'] ?? '');
    $force  = (($_GET['refresh'] ?? '') === '1' || ($_GET['force'] ?? '') === '1' || ($_GET['sync'] ?? '') === 'true');

    if ($action === 'sft_summary') {
        if (!$force) {
            $sftSnap = getSnapshot('fu_database_sft_summary');
            $sftCached = is_array($sftSnap['payload'] ?? null) ? $sftSnap['payload'] : null;
            $sftTs = !empty($sftSnap['updated_at']) ? strtotime((string)$sftSnap['updated_at']) : 0;
            if ($sftCached && (time() - $sftTs < 300)) {
                echo json_encode([
                    'success' => true,
                    'source'  => 'Google Sheet Database (Live)',
                    'summary' => $sftCached,
                ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                exit;
            }
            unset($sftSnap);
        }
        try {
            $sheetId = '1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4';
            $rawFp = fuFetchCsvToTemp("https://docs.google.com/spreadsheets/d/{$sheetId}/export?format=csv&gid=622548953");
            if ($debug) echo "STEP2:raw_fetched\n";
            $doFp = null;
            try {
                $doFp = fuFetchCsvToTemp("https://docs.google.com/spreadsheets/d/{$sheetId}/export?format=csv&gid=0");
            } catch (Throwable $ignore) {}
            if ($debug) echo "STEP3:do_fetched\n";
            $payload = fuBuildPayloadFromStreams($rawFp, $doFp, true);
            if ($debug) echo "STEP4:built\n";
            $sft = $payload['summary']['sft_summary'] ?? null;
            if ($sft) {
                saveSnapshot('fu_database_sft_summary', $sft, 'google_sheets_database');
                echo json_encode([
                    'success' => true,
                    'source'  => 'Google Sheet Database (Live)',
                    'summary' => $sft,
                ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                exit;
            }
        } catch (Throwable $e) {
            $sftSnap = getSnapshot('fu_database_sft_summary');
            if (is_array($sftSnap['payload'] ?? null)) {
                echo json_encode([
                    'success' => true,
                    'source'  => 'Google Sheet Database (Cached)',
                    'summary' => $sftSnap['payload'],
                ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                exit;
            }
            http_response_code(500);
            echo json_encode(['success' => false, 'error' => $e->getMessage()]);
            exit;
        }
    }

    $cacheKey = 'fu_database';
    $snap = getSnapshot($cacheKey);
    $cached = is_array($snap['payload'] ?? null) ? $snap['payload'] : null;
    $cachedTs = !empty($snap['updated_at']) ? strtotime((string)$snap['updated_at']) : 0;
    $hasCached = ($cached && !empty($cached['records']));
    $hasSftSummary = ($hasCached && !empty($cached['summary']['sft_summary']));
    unset($snap);

    $payload = null;
    if (!$force && $hasCached && $hasSftSummary && (time() - $cachedTs < 300)) {
        $payload = $cached;
        unset($cached);
    } else {
        unset($cached);
        try {
            $sheetId = '1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4';
            $rawFp = fuFetchCsvToTemp("https://docs.google.com/spreadsheets/d/{$sheetId}/export?format=csv&gid=622548953");
            $doFp = null;
            try {
                $doFp = fuFetchCsvToTemp("https://docs.google.com/spreadsheets/d/{$sheetId}/export?format=csv&gid=0");
            } catch (Throwable $ignore) {}
            $payload = fuBuildPayloadFromStreams($rawFp, $doFp);
            if (!empty($payload['summary']['sft_summary'])) {
                saveSnapshot('fu_database_sft_summary', $payload['summary']['sft_summary'], 'google_sheets_database');
            }
            saveSnapshot($cacheKey, $payload, 'google_sheets_database');
        } catch (Throwable $e) {
            $fallbackSnap = getSnapshot($cacheKey);
            if (is_array($fallbackSnap['payload'] ?? null) && !empty($fallbackSnap['payload']['records'])) {
                $payload = $fallbackSnap['payload'];
            }
            unset($fallbackSnap);
        }
    }

    if (!$payload) {
        http_response_code(500);
        echo json_encode(['error' => 'Gagal memuat Sheet Database']);
        exit;
    }

    if ($action === 'sft_summary') {
        $sft = $payload['summary']['sft_summary'] ?? null;
        if ($sft) {
            echo json_encode([
                'success' => true,
                'source'  => 'Google Sheet Database (Live)',
                'summary' => $sft,
            ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }
    }

    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
