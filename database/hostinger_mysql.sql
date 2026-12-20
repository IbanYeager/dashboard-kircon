-- ============================================================================
-- Tunas Toyota Kiaracondong (#146) — Hostinger MySQL / MariaDB Schema
-- Import file ini via phpMyAdmin di hPanel Hostinger
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '+07:00';

-- 1. Tabel utama penyimpan snapshot data JSON (Sales, Bengkel, Finance, CR, OC, TCO, dll.)
CREATE TABLE IF NOT EXISTS `dashboard_snapshots` (
  `snapshot_key` VARCHAR(100) NOT NULL,
  `payload` LONGTEXT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `source` VARCHAR(100) NOT NULL DEFAULT 'local_json',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`snapshot_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Tabel pengaturan dashboard (PIN otorisasi, dll.)
CREATE TABLE IF NOT EXISTS `dashboard_settings` (
  `setting_key` VARCHAR(100) NOT NULL,
  `setting_value` TEXT NOT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed PIN default (1993) jika belum ada
INSERT IGNORE INTO `dashboard_settings` (`setting_key`, `setting_value`)
VALUES ('dashboard_pin', '1993');
