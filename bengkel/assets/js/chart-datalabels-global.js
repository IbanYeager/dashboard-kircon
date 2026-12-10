/**
 * Tunas Toyota Kiaracondong — Universal Chart DataLabels Plugin
 * Menampilkan data angka secara langsung, bersih, proporsional, & permanen di atas/di dalam SEMUA grafik Chart.js
 * tanpa perlu pengguna mengarahkan kursor (hover/ditunjuk).
 * Didesain rapi tanpa tabrakan angka dan tanpa desimal berlebihan.
 */
(function () {
  'use strict';

  if (typeof Chart === 'undefined') {
    console.warn('[ChartDataLabels] Chart.js belum dimuat.');
    return;
  }

  const universalDataLabelsPlugin = {
    id: 'universalDataLabels',
    afterDatasetsDraw(chart, args, options) {
      if (options && options.display === false) return;
      if (chart.config.plugins && chart.config.plugins.some(p => p && (p.id === 'bookingDataLabels' || p.id === 'saDataLabels' || p.id === 'thsDataLabels' || p.id === 'funnelDataLabels' || p.id === 'donutSliceLabelPlugin' || p.id === 'barTopLabelPlugin'))) {
        return;
      }

      const { ctx } = chart;
      const chartType = chart.config.type;
      const isHorizontalBar = chartType === 'bar' && chart.config.options && chart.config.options.indexAxis === 'y';

      // Jangan gambar di gauge setengah lingkaran NPS
      if (chartType === 'doughnut' && chart.config.options && chart.config.options.circumference === 180) {
        if (!options || !options.forceDisplay) return;
      }

      ctx.save();

      chart.data.datasets.forEach((dataset, datasetIndex) => {
        const meta = chart.getDatasetMeta(datasetIndex);
        if (!meta || meta.hidden) return;

        // Cek dataset options override
        if (dataset.isTarget || (dataset.datalabels && dataset.datalabels.display === false)) return;

        const isLineInBar = chartType === 'bar' && dataset.type === 'line';

        // PENTING: Untuk garis target/LY di dalam combo bar chart (misal CPUS & Revenue),
        // sembunyikan label angka garis agar tidak menabrak angka bar utama di bawahnya
        if (isLineInBar) {
          if (!dataset.datalabels || dataset.datalabels.display !== true) {
            return;
          }
        }

        meta.data.forEach((element, index) => {
          const val = dataset.data[index];
          if (val === undefined || val === null || val === 0) return;

          // 1. Tipe DOUGHNUT & PIE
          if (chartType === 'doughnut' || chartType === 'pie') {
            const total = dataset.data.reduce((a, b) => a + (typeof b === 'number' ? b : 0), 0);
            if (!total) return;
            const pct = (val / total) * 100;
            // Abaikan irisan yang terlalu tipis (< 4%) agar tidak berdesakan
            if (pct < 4) return;

            const pos = element.tooltipPosition ? element.tooltipPosition() : { x: element.x, y: element.y };
            const pctStr = pct.toFixed(0) + '%';
            let labelText = val >= 10 ? `${val} (${pctStr})` : `${val}`;
            if (options && options.formatDoughnut) {
              labelText = options.formatDoughnut(val, pct, datasetIndex, index);
            }

            ctx.font = 'bold 10px "Plus Jakarta Sans", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            // Background shadow / stroke untuk keterbacaan tinggi
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
            ctx.lineWidth = 2.5;
            ctx.strokeText(labelText, pos.x, pos.y);

            ctx.fillStyle = '#ffffff';
            ctx.fillText(labelText, pos.x, pos.y);
            return;
          }

          // 2. Tipe RADAR (8 Pilar SPV)
          if (chartType === 'radar') {
            const pos = { x: element.x, y: element.y };
            const labelText = typeof val === 'number' ? `${Math.round(val)}%` : String(val);

            ctx.font = 'bold 9px "Plus Jakarta Sans", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            // Kotak badge kecil agar angka radar sangat kontras dan rapi
            const textWidth = ctx.measureText(labelText).width;
            const padX = 3;
            const padY = 2;
            const boxW = textWidth + padX * 2;
            const boxH = 14;

            ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
            ctx.strokeStyle = dataset.borderColor || '#2563eb';
            ctx.lineWidth = 1.2;

            const boxX = pos.x - boxW / 2;
            const boxY = pos.y - boxH / 2;

            if (ctx.roundRect) {
              ctx.beginPath();
              ctx.roundRect(boxX, boxY, boxW, boxH, 3);
              ctx.fill();
              ctx.stroke();
            } else {
              ctx.fillRect(boxX, boxY, boxW, boxH);
              ctx.strokeRect(boxX, boxY, boxW, boxH);
            }

            ctx.fillStyle = dataset.borderColor || '#0f172a';
            ctx.fillText(labelText, pos.x, pos.y);
            return;
          }

          // 3. Tipe BAR HORIZONTAL (Top 10 Models)
          if (isHorizontalBar) {
            const x = element.x + 6;
            const y = element.y;
            const labelText = `${Math.round(val).toLocaleString('id-ID')} Unit`;

            ctx.font = 'bold 10.5px "Plus Jakarta Sans", sans-serif';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';

            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3;
            ctx.strokeText(labelText, x, y);

            ctx.fillStyle = '#0f172a';
            ctx.fillText(labelText, x, y);
            return;
          }

          // 4. Tipe STANDALONE LINE CHART
          if (chartType === 'line') {
            const x = element.x;
            const y = element.y - 7;
            let labelText = '';

            if (typeof val === 'number') {
              if (dataset.label && dataset.label.includes('%')) {
                labelText = `${val.toFixed(1).replace('.', ',')}%`;
              } else if (dataset.label && dataset.label.includes('Target')) {
                labelText = `${Math.round(val).toLocaleString('id-ID')} Tgt`;
              } else if (val >= 100) {
                labelText = Math.round(val).toLocaleString('id-ID');
              } else {
                labelText = Number.isInteger(val) ? String(val) : val.toFixed(1).replace('.', ',');
              }
            } else {
              labelText = String(val);
            }

            ctx.font = 'bold 9.5px "Plus Jakarta Sans", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';

            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.5;
            ctx.strokeText(labelText, x, y);

            ctx.fillStyle = dataset.borderColor || '#dc2626';
            ctx.fillText(labelText, x, y);
            return;
          }

          // 5. Tipe BAR VERTIKAL (Standar & Stacked)
          if (chartType === 'bar') {
            const isStacked = (chart.config.options?.scales?.y?.stacked === true) || 
                              (chart.config.options?.scales?.x?.stacked === true) ||
                              (dataset.stack !== undefined);

            // A. Handle Stacked Bars (seperti GR Revenue & SBE Revenue)
            if (isStacked) {
              const barH = Math.abs((element.base || 0) - element.y);
              // Jika tinggi segmen batang terlalu tipis (< 22px), jangan tampilkan teks agar tidak bertumpuk
              if (barH < 22) return;

              let labelText = '';
              if (typeof val === 'number') {
                if (val >= 1000000000) {
                  labelText = (val / 1000000000).toFixed(1).replace('.', ',') + ' M';
                } else if (val >= 1000000) {
                  labelText = (val / 1000000).toFixed(1).replace('.', ',') + ' Jt';
                } else if (val >= 1000) {
                  labelText = Math.round(val).toLocaleString('id-ID');
                } else {
                  labelText = String(Math.round(val));
                }
              } else {
                labelText = String(val);
              }

              const centerY = (element.y + element.base) / 2;

              ctx.font = 'bold 9.5px "Plus Jakarta Sans", sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';

              ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
              ctx.lineWidth = 2.5;
              ctx.strokeText(labelText, element.x, centerY);

              ctx.fillStyle = '#ffffff';
              ctx.fillText(labelText, element.x, centerY);
              return;
            }

            // B. Handle Normal Vertical Bars (seperti CPUS, Revenue, NPS)
            const x = element.x;
            const topLimit = (chart.chartArea ? chart.chartArea.top : 10) + 12;
            const y = Math.max(element.y - 4, topLimit);

            let labelText = '';
            if (chart.canvas && chart.canvas.id === 'chart-revenue') {
              // Format omset bulanan bengkel (Juta IDR) menjadi angka bulat rapi tanpa desimal panjang
              labelText = Math.round(val).toLocaleString('id-ID');
            } else if (chart.canvas && chart.canvas.id === 'chart-nps-monthly' && typeof val === 'number') {
              labelText = val.toFixed(1);
            } else if (typeof val === 'number') {
              if (val >= 1000000000) {
                labelText = (val / 1000000000).toFixed(1).replace('.', ',') + ' M';
              } else if (val >= 1000000) {
                labelText = (val / 1000000).toFixed(1).replace('.', ',') + ' Jt';
              } else if (val >= 100) {
                labelText = Math.round(val).toLocaleString('id-ID');
              } else if (Number.isInteger(val)) {
                labelText = String(val);
              } else {
                labelText = val.toFixed(1).replace('.', ',');
              }
            } else {
              labelText = String(val);
            }

            ctx.font = 'bold 10.5px "Plus Jakarta Sans", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';

            // Putih stroke di belakang teks untuk kontras maksimal
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3;
            ctx.strokeText(labelText, x, y);

            const barBg = (element.options && element.options.backgroundColor) || dataset.backgroundColor;
            if (barBg === '#059669' || barBg === '#16a34a') {
              ctx.fillStyle = '#047857';
            } else if (barBg === '#ef4444' || barBg === '#dc2626') {
              ctx.fillStyle = '#dc2626';
            } else if (typeof barBg === 'string' && barBg.startsWith('#')) {
              ctx.fillStyle = barBg;
            } else {
              ctx.fillStyle = '#1e293b';
            }
            ctx.fillText(labelText, x, y);
          }
        });
      });

      ctx.restore();
    }
  };

  // Daftarkan plugin secara global ke Chart.js
  Chart.register(universalDataLabelsPlugin);
  window.UniversalDataLabelsPlugin = universalDataLabelsPlugin;

  console.log('[UniversalDataLabels] Plugin terdaftar sukses — Label data grafik bersih dan terformat rapi.');
})();
