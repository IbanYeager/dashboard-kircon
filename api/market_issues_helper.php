<?php
/**
 * Unified /api/market-issues handler untuk Hostinger PHP + MySQL
 * Menyimpan & menyinkronkan __chart_issues__, __chart_targets__, __sheet_links__,
 * __action_plan__, __insurance_share__, __nps_improvement__, serta catatan market-issues.
 */

function loadMarketIssuesStore(string $rootDir): array {
    $snap = getSnapshot('market_issues');
    $store = is_array($snap['payload'] ?? null) ? $snap['payload'] : null;
    if ($store === null) {
        $local = readLocalFallback($rootDir, ['data/market_issues.json']);
        $store = is_array($local) ? $local : [];
    }

    // Auto-migrate legacy flat keys produced before structured handler
    $migrated = false;
    if (isset($store['chartIssues']) && is_array($store['chartIssues'])) {
        if (!isset($store['__chart_issues__']) || !is_array($store['__chart_issues__'])) {
            $store['__chart_issues__'] = [];
        }
        foreach ($store['chartIssues'] as $cid => $val) {
            $store['__chart_issues__'][$cid] = $val;
        }
        unset($store['chartIssues'], $store['action']);
        $migrated = true;
    }
    if (isset($store['chartTargets']) && is_array($store['chartTargets'])) {
        if (!isset($store['__chart_targets__']) || !is_array($store['__chart_targets__'])) {
            $store['__chart_targets__'] = [];
        }
        foreach ($store['chartTargets'] as $tk => $tv) {
            $store['__chart_targets__'][$tk] = $tv;
        }
        unset($store['chartTargets'], $store['action']);
        $migrated = true;
    }
    foreach (array_keys($store) as $k) {
        if (strpos((string)$k, '::') !== false && is_array($store[$k])) {
            if (!isset($store['__chart_targets__']) || !is_array($store['__chart_targets__'])) {
                $store['__chart_targets__'] = [];
            }
            if (!isset($store['__chart_targets__'][$k])) {
                $store['__chart_targets__'][$k] = $store[$k];
            }
            unset($store[$k]);
            $migrated = true;
        }
    }
    if ($migrated) {
        saveSnapshot('market_issues', $store, 'market_issues_migrated');
    }

    return $store;
}

function handleMarketIssuesRequest(string $rootDir, string $method): void {
    $hasDb = (getDbConnection() !== null);

    if ($method === 'GET') {
        $data = loadMarketIssuesStore($rootDir);
        echo json_encode([
            'success'     => true,
            'data'        => $data,
            'persistedDb' => $hasDb,
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    if ($method === 'POST') {
        $body   = readJsonBody();
        $action = trim((string)($body['action'] ?? 'save'));
        $year   = trim((string)($body['year'] ?? ''));
        $store  = loadMarketIssuesStore($rootDir);

        if ($action === 'reset') {
            if ($year !== '') unset($store[$year]);
            saveSnapshot('market_issues', $store, 'market_issues_reset');
            echo json_encode(['success' => true, 'data' => $store, 'persistedDb' => $hasDb], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }

        if ($action === 'delete') {
            $kind = trim((string)($body['kind'] ?? 'monthly'));
            $key  = trim((string)($body['key'] ?? ''));
            if ($year !== '' && isset($store[$year][$kind][$key])) {
                unset($store[$year][$kind][$key]);
                if (empty($store[$year]['quarterly']) && empty($store[$year]['monthly'])) {
                    unset($store[$year]);
                }
                saveSnapshot('market_issues', $store, 'market_issues_delete');
            }
            echo json_encode(['success' => true, 'data' => $store, 'persistedDb' => $hasDb], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }

        if ($action === 'chart_issues_save') {
            $store['__chart_issues__'] = (isset($body['chartIssues']) && is_array($body['chartIssues'])) ? $body['chartIssues'] : [];
            $ok = saveSnapshot('market_issues', $store, 'chart_issues_save');
            echo json_encode(['success' => $ok, 'data' => $store['__chart_issues__'], 'persistedDb' => $hasDb], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }

        if ($action === 'chart_issue_update') {
            $chartId  = trim((string)($body['chartId'] ?? ''));
            $monthKey = trim((string)($body['monthKey'] ?? ''));
            if ($chartId === '' || $monthKey === '') {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'chartId dan monthKey wajib diisi.']);
                exit;
            }
            if (!isset($store['__chart_issues__']) || !is_array($store['__chart_issues__'])) {
                $store['__chart_issues__'] = [];
            }
            if (!isset($store['__chart_issues__'][$chartId]) || !is_array($store['__chart_issues__'][$chartId])) {
                $store['__chart_issues__'][$chartId] = [];
            }
            if (!array_key_exists('value', $body) || $body['value'] === null) {
                unset($store['__chart_issues__'][$chartId][$monthKey]);
                if (empty($store['__chart_issues__'][$chartId])) {
                    unset($store['__chart_issues__'][$chartId]);
                }
            } else {
                $store['__chart_issues__'][$chartId][$monthKey] = $body['value'];
            }
            $ok = saveSnapshot('market_issues', $store, 'chart_issue_update');
            echo json_encode(['success' => $ok, 'data' => $store['__chart_issues__'], 'persistedDb' => $hasDb], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }

        if ($action === 'chart_targets_save') {
            $store['__chart_targets__'] = (isset($body['chartTargets']) && is_array($body['chartTargets'])) ? $body['chartTargets'] : [];
            $ok = saveSnapshot('market_issues', $store, 'chart_targets_save');
            echo json_encode(['success' => $ok, 'data' => $store['__chart_targets__'], 'persistedDb' => $hasDb], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }

        if ($action === 'chart_target_update') {
            $key = trim((string)($body['key'] ?? ''));
            if ($key === '') {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Parameter key wajib diisi.']);
                exit;
            }
            if (!isset($store['__chart_targets__']) || !is_array($store['__chart_targets__'])) {
                $store['__chart_targets__'] = [];
            }
            if (!array_key_exists('value', $body) || $body['value'] === null) {
                unset($store['__chart_targets__'][$key]);
            } else {
                $store['__chart_targets__'][$key] = $body['value'];
            }
            $ok = saveSnapshot('market_issues', $store, 'chart_target_update');
            echo json_encode(['success' => $ok, 'data' => $store['__chart_targets__'], 'persistedDb' => $hasDb], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }

        if ($action === 'sheet_link_update') {
            $key = trim((string)($body['key'] ?? ''));
            if ($key === '') {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Parameter key wajib diisi.']);
                exit;
            }
            if (!isset($store['__sheet_links__']) || !is_array($store['__sheet_links__'])) {
                $store['__sheet_links__'] = [];
            }
            if (empty($body['url'])) {
                unset($store['__sheet_links__'][$key]);
            } else {
                $store['__sheet_links__'][$key] = trim((string)$body['url']);
            }
            $ok = saveSnapshot('market_issues', $store, 'sheet_link_update');
            echo json_encode(['success' => $ok, 'data' => $store['__sheet_links__'], 'persistedDb' => $hasDb], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }

        if ($action === 'action_plan_save') {
            $store['__action_plan__'] = (isset($body['actionPlan']) && is_array($body['actionPlan'])) ? $body['actionPlan'] : [];
            $ok = saveSnapshot('market_issues', $store, 'action_plan_save');
            echo json_encode(['success' => $ok, 'data' => $store['__action_plan__'], 'persistedDb' => $hasDb], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }

        if ($action === 'insurance_share_save') {
            $store['__insurance_share__'] = (isset($body['insuranceShare']) && is_array($body['insuranceShare'])) ? $body['insuranceShare'] : [];
            $ok = saveSnapshot('market_issues', $store, 'insurance_share_save');
            echo json_encode(['success' => $ok, 'data' => $store['__insurance_share__'], 'persistedDb' => $hasDb], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }

        if ($action === 'nps_improvement_save') {
            $store['__nps_improvement__'] = (isset($body['npsImprovement']) && is_array($body['npsImprovement'])) ? $body['npsImprovement'] : [];
            $ok = saveSnapshot('market_issues', $store, 'nps_improvement_save');
            echo json_encode(['success' => $ok, 'data' => $store['__nps_improvement__'], 'persistedDb' => $hasDb], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }

        // Fallback key/value or standard save
        if (isset($body['key']) && array_key_exists('value', $body) && $year === '') {
            $store[(string)$body['key']] = $body['value'];
            $ok = saveSnapshot('market_issues', $store, 'hostinger_api_post');
            echo json_encode(['success' => $ok, 'ok' => $ok, 'data' => $store, 'persistedDb' => $hasDb], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }

        $kind      = (($body['kind'] ?? '') === 'quarterly') ? 'quarterly' : 'monthly';
        $key       = trim((string)($body['key'] ?? ''));
        $title     = trim((string)($body['title'] ?? ''));
        $desc      = trim((string)($body['desc'] ?? ''));
        $isDeleted = !empty($body['deleted']);

        if ($year === '' || $key === '' || ($desc === '' && !$isDeleted)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Parameter year, key, dan desc wajib diisi.']);
            exit;
        }
        if (!isset($store[$year]) || !is_array($store[$year])) {
            $store[$year] = ['quarterly' => [], 'monthly' => []];
        }
        if ($kind === 'quarterly') {
            $store[$year]['quarterly'][$key] = $isDeleted ? '' : $desc;
        } else {
            $store[$year]['monthly'][$key] = $isDeleted ? ['_deleted' => true] : ['title' => ($title ?: "Catatan {$key}"), 'desc' => $desc];
        }
        $ok = saveSnapshot('market_issues', $store, 'market_issues_save');
        echo json_encode(['success' => $ok, 'data' => $store, 'persistedDb' => $hasDb], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    if ($method === 'DELETE') {
        $body = readJsonBody();
        $delKey = trim((string)($_GET['key'] ?? $body['key'] ?? ''));
        $store = loadMarketIssuesStore($rootDir);
        if ($delKey !== '' && array_key_exists($delKey, $store)) {
            unset($store[$delKey]);
            saveSnapshot('market_issues', $store, 'hostinger_api_delete');
        }
        echo json_encode(['success' => true, 'ok' => true, 'persistedDb' => $hasDb]);
        exit;
    }
}
