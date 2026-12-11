# Data Accuracy Audit System (`/data-audit/`)

Sistem validasi otomatis terpisah (*read-only*) untuk mengaudit akurasi, integritas, dan konsistensi data pada **Dashboard Cabang Tunas Toyota Kiaracondong** tanpa mengubah kode produksi maupun data mentah.

## Cara Menjalankan Ulang Audit

Pastikan Node.js (v18+) terpasang, lalu jalankan dari root folder project:

```powershell
node data-audit/audit.js
```

> **Catatan Lingkungan:** Python tidak terpasang pada mesin ini, sehingga sesuai ketentuan Phase 6, sistem validasi otomatis dibangun menggunakan Node.js (`v22.21.1`) yang kompatibel dengan stack project.

## File Output yang Dihasilkan

Setiap kali `node data-audit/audit.js` dijalankan, file berikut akan diperbarui di folder `data-audit/`:

1. `audit_report.json` — Ringkasan eksekutif, hasil validasi per dataset, perbandingan KPI, konsistensi antar-halaman, dan daftar anomali dalam format terstruktur.
2. `audit_anomalies.csv` — Daftar seluruh temuan anomali/peringatan (`File`, `Row/ID`, `Column`, `Actual Value`, `Issue`, `Severity`) yang dapat dibuka di Excel.
3. `audit_report.html` — Laporan visual lengkap berformat HTML (dapat dibuka langsung di browser).

## Cakupan Pemeriksaan

- **Phase 2 (Raw Data Validation):** Jumlah baris, jumlah kolom, missing values, duplicate ID, konsistensi format tanggal, angka tidak valid/negatif, variasi skema, dan deteksi UTF-8 BOM.
- **Phase 3 (KPI Validation):** Perhitungan ulang independen untuk Total DO (2024, 2025, 2026), FOA 30 Kecamatan, Agregasi SPV, Market Share YoY, Target Cabang RS, M-Toyota, CR NPS, OC Score (Sales & GR), dan Pameran DO.
- **Phase 4 (Cross-Page Consistency):** Konsistensi metrik antar halaman (Executive Summary, FOA, Polreg, Market Share, Target, Pameran, CR, OC).

