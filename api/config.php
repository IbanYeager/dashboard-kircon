<?php
/**
 * Konfigurasi Database MySQL Hostinger
 * Isi db_name, db_user, dan db_pass sesuai database yang Anda buat di hPanel Hostinger.
 * Jika db_pass masih kosong, API otomatis memakai fallback file JSON lokal di folder data/.
 */
return [
    'db_host' => getenv('DB_HOST') ?: 'localhost',
    'db_name' => getenv('DB_NAME') ?: 'u943373079_kircon146',
    'db_user' => getenv('DB_USER') ?: 'u943373079_kircon146',
    'db_pass' => getenv('DB_PASS') ?: 'Kircon154',
    'db_charset' => 'utf8mb4',
    'auth_secret' => getenv('AUTH_SECRET') ?: 'tunas-toyota-kc-auth-secret-key-2026-secure',
    'default_pin' => getenv('DASHBOARD_PIN') ?: '1993',
];
