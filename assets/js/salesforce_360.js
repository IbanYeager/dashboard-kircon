/**
 * SALESFORCE & DEALER VIEW 360° PERFORMANCE MODULE
 * Tunas Toyota Kiaracondong — Branch #146
 * Portals:
 *  - Follow Up Database Salesforce: https://salesforcetunassft.com/
 *  - Dealer View 360° CRM: https://kiaracondong.crmtunastoyota.com/
 */

(function () {
  'use strict';

  const OFFICIAL_DATA = {
    resultDatabase: {
      title: 'RESULT DATABASE',
      subtitle: 'Hasil Follow Up Database Salesforce (Semua Wilayah vs Fokus 8 Kecamatan)',
      sourceUrl: 'https://salesforcetunassft.com/',
      sourceLabel: 'Salesforce Tunas SFT',
      groups: [
        {
          key: 'ALL',
          label: 'SEMUA WILAYAH',
          desc: 'Gabungan Seluruh Wilayah',
          theme: 'blue',
          stages: [
            { name: 'Hot Prospect', value: 474, convNext: '38.6%' },
            { name: 'SPK', value: 183, convNext: '85.8%' },
            { name: 'DO', value: 157, convNext: null }
          ]
        },
        {
          key: 'HIGH',
          label: 'FOKUS 8 KECAMATAN',
          desc: 'Priority 1 & 2 Territory (8 Kec)',
          theme: 'green',
          stages: [
            { name: 'Hot Prospect', value: 60, convNext: '88%' },
            { name: 'SPK', value: 53, convNext: '85%' },
            { name: 'DO', value: 45, convNext: null }
          ]
        }
      ]
    },
    dealerView360: {
      title: 'After Implementation Dealer View 360°',
      subtitle: 'Hasil Konversi Leads Virtual Showroom & Dealer View 360°',
      sourceUrl: 'https://kiaracondong.crmtunastoyota.com/',
      sourceLabel: 'CRM Dealer View 360°',
      group: {
        key: 'DV360',
        label: 'After Implementation Dealer View 360°',
        theme: 'green',
        stages: [
          { name: 'Prospect', value: 37, convNext: '54%' },
          { name: 'Hot Prospect', value: 20, convNext: '75%' },
          { name: 'SPK', value: 15, convNext: '90%' },
          { name: 'DO', value: 14, convNext: null }
        ]
      }
    },
    priorityTerritories: [
      {
        priority: 'PRIORITY 1 TERRITORY',
        count: 5,
        category: 'HIGH',
        rowBg: '#f4c7c3',
        badgeBg: '#dc2626',
        badgeText: '#ffffff',
        isDashedGroup: true,
        districts: ['Andir', 'Antapani', 'Arcamanik', 'Bojongloa Kidul', 'Cidadap']
      },
      {
        priority: 'PRIORITY 2 TERRITORY',
        count: 3,
        category: 'HIGH',
        rowBg: '#f3f4f6',
        badgeBg: '#16a34a',
        badgeText: '#ffffff',
        isDashedGroup: true,
        districts: ['Buah Batu', 'Ujung Berung', 'Kiaracondong']
      },
      {
        priority: 'PRIORITY 3 TERRITORY',
        count: 6,
        category: 'MED',
        rowBg: '#fde69a',
        badgeBg: '#0284c7',
        badgeText: '#ffffff',
        isDashedGroup: false,
        districts: ['Bandung Kidul', 'Bandung Kulon', 'Regol', 'Sumur Bandung', 'Cibiru', 'Batununggal']
      },
      {
        priority: 'PRIORITY 4 TERRITORY',
        count: 16,
        category: 'MED',
        rowBg: '#e2a3db',
        badgeBg: '#2563eb',
        badgeText: '#ffffff',
        isDashedGroup: false,
        districts: [
          'Panyileukan', 'Cicendo', 'Rancasari', 'Sukasari',
          'Coblong', 'Lengkong', 'Mandalajati', 'Cibeunying Kaler',
          'Bojongloa Kaler', 'Cibeunying Kidul', 'Bandung Wetan', 'Babakan Ciparay',
          'Gedebage', 'Cinambo', 'Astana Anyar', 'Sukajadi'
        ]
      },
      {
        priority: 'LUAR LIST KECAMATAN (SISANYA)',
        count: 'Lainnya',
        category: 'LOW',
        rowBg: '#fff7ed',
        badgeBg: '#ea580c',
        badgeText: '#ffffff',
        isDashedGroup: false,
        districts: ['Wilayah di luar daftar 30 Kecamatan Kota Bandung di atas (Kab. Bandung, Cimahi, Bandung Barat, Luar Kota, dll.)']
      }
    ]
  };

  let fuLiveStats = null;
  let uniqueSvgSeed = 1;

  const THEME_PALETTES = {
    green: [
      { left: '#047857', mid: '#065f46', right: '#16a34a', rim: '#6ee7b7', hollow: '#022c22', text: '#ffffff' },
      { left: '#16a34a', mid: '#15803d', right: '#4ade80', rim: '#bbf7d0', hollow: '#14532d', text: '#052e16' },
      { left: '#86efac', mid: '#84cc16', right: '#bef264', rim: '#dcfce7', hollow: '#3f6212', text: '#0f172a' },
      { left: '#bef264', mid: '#a3e635', right: '#ecfccb', rim: '#f7fee7', hollow: '#4d7c0f', text: '#0f172a' }
    ],
    blue: [
      { left: '#0369a1', mid: '#075985', right: '#0ea5e9', rim: '#7dd3fc', hollow: '#082f49', text: '#ffffff' },
      { left: '#0284c7', mid: '#0369a1', right: '#38bdf8', rim: '#bae6fd', hollow: '#0c4a6e', text: '#082f49' },
      { left: '#38bdf8', mid: '#60a5fa', right: '#bae6fd', rim: '#e0f2fe', hollow: '#1e3a8a', text: '#0f172a' },
      { left: '#93c5fd', mid: '#bae6fd', right: '#e0f2fe', rim: '#f0f9ff', hollow: '#1d4ed8', text: '#0f172a' }
    ],
    orange: [
      { left: '#c2410c', mid: '#9a3412', right: '#f97316', rim: '#fdba74', hollow: '#7c2d12', text: '#ffffff' },
      { left: '#d97706', mid: '#b45309', right: '#fbbf24', rim: '#fde68a', hollow: '#78350f', text: '#451a03' },
      { left: '#f59e0b', mid: '#fbbf24', right: '#fde047', rim: '#fef08a', hollow: '#92400e', text: '#451a03' },
      { left: '#facc15', mid: '#fde047', right: '#fef9c3', rim: '#fefce8', hollow: '#a16207', text: '#451a03' }
    ]
  };

  /**
   * Build crisp 3D-layered SVG funnel matching presentation images verbatim
   */
  function build3DFunnelSvg(stages, themeName, topLabel, isWideTitle = false) {
    const uid = uniqueSvgSeed++;
    const pal = THEME_PALETTES[themeName] || THEME_PALETTES.green;

    // SVG layout coordinates (viewBox 0 0 246 250)
    // Top title sits in HTML header above SVG or top margin
    const cx = 98;
    const rings = stages.length === 3
      ? [
          { topY: 22, botY: 78, topRx: 86, botRx: 58, topRy: 12, botRy: 8, textY1: 46, textY2: 66, fontSize: 13.5 },
          { topY: 88, botY: 142, topRx: 57, botRx: 34, topRy: 8, botRy: 6, textY1: 112, textY2: 131, fontSize: 12.5 },
          { topY: 152, botY: 214, topRx: 34, botRx: 4, topRy: 6, botRy: 2, textY1: 175, textY2: 194, fontSize: 12 }
        ]
      : [
          { topY: 18, botY: 66, topRx: 90, botRx: 66, topRy: 12, botRy: 9, textY1: 39, textY2: 57, fontSize: 13.5 },
          { topY: 74, botY: 122, topRx: 65, botRx: 46, topRy: 9, botRy: 7, textY1: 95, textY2: 113, fontSize: 12.5 },
          { topY: 130, botY: 174, topRx: 45, botRx: 28, topRy: 7, botRy: 5, textY1: 150, textY2: 167, fontSize: 12 },
          { topY: 182, botY: 228, topRx: 28, botRx: 4, topRy: 5, botRy: 2, textY1: 201, textY2: 217, fontSize: 12 }
        ];

    let defsHtml = '';
    let shapesHtml = '';

    stages.forEach((st, idx) => {
      const g = rings[idx];
      const c = pal[idx] || pal[pal.length - 1];
      const gradId = `fnGrad_${uid}_${idx}`;
      const rimGradId = `fnRim_${uid}_${idx}`;

      defsHtml += `
        <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="${c.left}"/>
          <stop offset="35%" stop-color="${c.right}"/>
          <stop offset="80%" stop-color="${c.mid}"/>
          <stop offset="100%" stop-color="${c.left}"/>
        </linearGradient>
        <linearGradient id="${rimGradId}" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${c.hollow}" stop-opacity="0.72"/>
          <stop offset="100%" stop-color="${c.right}" stop-opacity="0.95"/>
        </linearGradient>
      `;

      // Frustum body path with curved top and curved bottom edge
      const x1L = cx - g.topRx;
      const x1R = cx + g.topRx;
      const x2L = cx - g.botRx;
      const x2R = cx + g.botRx;

      const bodyPath = idx === stages.length - 1
        // Bottom cone tip slightly rounded
        ? `M ${x1L} ${g.topY} L ${cx - 4} ${g.botY} Q ${cx} ${g.botY + 5} ${cx + 4} ${g.botY} L ${x1R} ${g.topY} Z`
        : `M ${x1L} ${g.topY}
           L ${x2L} ${g.botY}
           A ${g.botRx} ${g.botRy} 0 0 0 ${x2R} ${g.botY}
           L ${x1R} ${g.topY}
           Z`;

      shapesHtml += `
        <g>
          <path d="${bodyPath}" fill="url(#${gradId})" stroke="rgba(255,255,255,0.45)" stroke-width="0.6"/>
          <ellipse cx="${cx}" cy="${g.topY}" rx="${g.topRx}" ry="${g.topRy}" fill="${c.rim}"/>
          <ellipse cx="${cx}" cy="${g.topY}" rx="${Math.max(4, g.topRx - 4)}" ry="${Math.max(2, g.topRy - 2.5)}" fill="url(#${rimGradId})"/>
          <text x="${cx}" y="${g.textY1}" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif"
            font-size="${g.fontSize}" font-style="italic" font-weight="800" fill="${c.text}">${st.name}</text>
          <text x="${cx}" y="${g.textY2}" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif"
            font-size="${g.fontSize + 1}" font-style="italic" font-weight="900" fill="${c.text}">${st.value}</text>
        </g>
      `;

      // Conversion % callout on the right side between step idx and idx+1
      if (st.convNext) {
        const calloutX = x2R + 18;
        const calloutY = g.botY + 6;
        shapesHtml += `
          <g>
            <text x="${Math.max(calloutX, cx + 48)}" y="${calloutY}" text-anchor="start"
              font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="13.5" font-style="italic"
              font-weight="900" fill="#0f172a">${st.convNext}</text>
          </g>
        `;
      }
    });

    return `
      <div style="display: flex; flex-direction: column; align-items: center;">
        <div style="font-size: ${isWideTitle ? '14px' : '13px'}; font-weight: 900; font-style: ${isWideTitle ? 'normal' : 'italic'}; color: #0f172a; text-align: center; margin-bottom: 4px; letter-spacing: 0.3px;">
          ${topLabel}
        </div>
        <svg viewBox="0 0 250 240" style="width: 100%; max-width: 245px; height: auto; overflow: visible;">
          <defs>${defsHtml}</defs>
          ${shapesHtml}
        </svg>
      </div>
    `;
  }

  /**
   * Render the exact "RESULT DATABASE" card (2 funnels: Semua Wilayah & Fokus 8 Kecamatan) into any container
   */
  function renderResultDatabaseBox(targetElId, options = {}) {
    const el = document.getElementById(targetElId);
    if (!el) return;

    const showHeaderLink = options.showHeaderLink !== false;
    const funnelsHtml = OFFICIAL_DATA.resultDatabase.groups.map(grp => `
      <div style="display: flex; flex-direction: column; align-items: center; padding: 14px 12px; border-radius: 10px; background: rgba(255,255,255,0.62); border: 1px solid rgba(203,213,225,0.6);">
        ${build3DFunnelSvg(grp.stages, grp.theme, grp.label)}
        <div style="margin-top: 8px; text-align: center;">
          <span style="font-size: 11px; font-weight: 800; padding: 3px 11px; border-radius: 12px; ${grp.key === 'HIGH' ? 'background: #dcfce7; color: #166534; border: 1px solid #86efac;' :
        'background: #dbeafe; color: #1e40af; border: 1px solid #93c5fd;'
      }">${grp.desc}</span>
        </div>
      </div>
    `).join('');

    el.innerHTML = `
      <div style="position: relative; background: #fefce8; border: 2px solid #94a3b8; border-radius: 14px; padding: 26px 18px 18px; box-shadow: 0 2px 10px rgba(15,23,42,0.04);">
        <!-- Classic Centered Black Pill Title matching image -->
        <div style="position: absolute; top: -14px; left: 50%; transform: translateX(-50%); background: #0f172a; color: #ffffff; padding: 4px 26px; border-radius: 6px; font-size: 13px; font-weight: 900; font-style: italic; letter-spacing: 0.8px; white-space: nowrap; box-shadow: 0 3px 8px rgba(0,0,0,0.2);">
          RESULT DATABASE
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 14px;">
          <div style="font-size: 11.5px; color: #475569; font-weight: 700;">
            <i class="fa-solid fa-filter-circle-dollar" style="color: #059669; margin-right: 4px;"></i>
            Konversi Hasil Follow-Up Sheet Database: <strong>Semua Wilayah (${OFFICIAL_DATA.resultDatabase.groups[0].stages.map(s => `${s.value} ${s.name}`).join(' &rarr; ')})</strong> &bull; <strong>Fokus 8 Kecamatan (${OFFICIAL_DATA.resultDatabase.groups[1].stages.map(s => `${s.value} ${s.name}`).join(' &rarr; ')})</strong>
          </div>
          ${showHeaderLink ? `
            <a href="https://salesforcetunassft.com/" target="_blank" rel="noopener noreferrer"
              style="font-size: 11px; font-weight: 800; color: #1d4ed8; background: #ffffff; border: 1px solid #bfdbfe; padding: 3px 10px; border-radius: 16px; text-decoration: none; display: inline-flex; align-items: center; gap: 5px;">
              <i class="fa-solid fa-arrow-up-right-from-square"></i> salesforcetunassft.com
            </a>
          ` : ''}
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 18px; max-width: 820px; margin: 0 auto; align-items: stretch;">
          ${funnelsHtml}
        </div>
      </div>
    `;
  }

  /**
   * Render "After Implementation Dealer View 360°" funnel box
   */
  function render360Box(targetElId) {
    const el = document.getElementById(targetElId);
    if (!el) return;

    const grp = OFFICIAL_DATA.dealerView360.group;
    el.innerHTML = `
      <div style="background: #fefce8; border: 2px solid #94a3b8; border-radius: 14px; padding: 18px; height: 100%; display: flex; flex-direction: column; justify-content: space-between; box-shadow: 0 2px 10px rgba(15,23,42,0.04);">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 6px;">
            <span style="font-size: 10.5px; font-weight: 800; background: #0f172a; color: #ffffff; padding: 3px 10px; border-radius: 14px;">
              <i class="fa-solid fa-vr-cardboard" style="color: #4ade80; margin-right: 4px;"></i> CRM DEALER VIEW 360&deg;
            </span>
            <a href="https://kiaracondong.crmtunastoyota.com/" target="_blank" rel="noopener noreferrer"
              style="font-size: 11px; font-weight: 800; color: #047857; background: #ffffff; border: 1px solid #a7f3d0; padding: 3px 9px; border-radius: 14px; text-decoration: none; display: inline-flex; align-items: center; gap: 4px;">
              <i class="fa-solid fa-arrow-up-right-from-square"></i> Buka 360&deg;
            </a>
          </div>

          <div style="background: rgba(255,255,255,0.6); border: 1px solid rgba(203,213,225,0.65); border-radius: 10px; padding: 14px 10px;">
            ${build3DFunnelSvg(grp.stages, grp.theme, 'After Implementation<br>Dealer View 360&deg;', true)}
          </div>
        </div>

        <div style="margin-top: 12px; padding: 10px 12px; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 11.5px; color: #334155;">
          <div style="display: flex; justify-content: space-between; margin-bottom: 3px;">
            <span>Rate Prospect &rarr; Hot:</span>
            <strong style="color: #15803d;">54% (20 / 37)</strong>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 3px;">
            <span>Rate Hot &rarr; SPK:</span>
            <strong style="color: #1d4ed8;">75% (15 / 20)</strong>
          </div>
          <div style="display: flex; justify-content: space-between;">
            <span>Rate SPK &rarr; DO:</span>
            <strong style="color: #047857;">90% (14 / 15)</strong>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Render Territory Priority Table matching Image 3
   */
  function renderPriorityTerritoryTable(targetElId) {
    const el = document.getElementById(targetElId);
    if (!el) return;

    const rowsHtml = OFFICIAL_DATA.priorityTerritories.map((row, idx) => {
      const borderTopBottom = row.isDashedGroup
        ? `border-left: 3px dashed #dc2626; border-right: 3px dashed #dc2626; ${idx === 0 ? 'border-top: 3px dashed #dc2626;' : ''} ${idx === 1 ? 'border-bottom: 3px dashed #dc2626;' : ''}`
        : '';

      return `
        <tr style="background: ${row.rowBg}; ${borderTopBottom}">
          <td style="padding: 12px 14px; font-weight: 900; font-size: 12px; color: #0f172a; text-align: center; border: 1px solid #1e293b; width: 170px;">
            ${row.priority}
          </td>
          <td style="padding: 12px 10px; font-weight: 900; font-size: 15px; color: #0f172a; text-align: center; border: 1px solid #1e293b; width: 90px;">
            ${row.count}
          </td>
          <td style="padding: 12px 16px; font-weight: 700; font-size: 12.5px; color: #0f172a; text-align: center; border: 1px solid #1e293b; line-height: 1.5;">
            ${row.districts.join(', ')}
          </td>
          <td style="padding: 10px 12px; text-align: center; border: 1px solid #1e293b; width: 150px; background: rgba(255,255,255,0.65);">
            <span style="display: inline-block; background: ${row.badgeBg}; color: ${row.badgeText}; font-size: 11px; font-weight: 900; padding: 4px 12px; border-radius: 14px; letter-spacing: 0.4px;">
              ${row.category === 'HIGH' ? '⭐ 8 KECAMATAN FOA' : (row.category === 'MED' ? '22 KEC. BANDUNG' : 'WILAYAH LAINNYA')}
            </span>
          </td>
        </tr>
      `;
    }).join('');

    el.innerHTML = `
      <div style="overflow-x: auto; border-radius: 10px; border: 1px solid #cbd5e1;">
        <table style="width: 100%; border-collapse: collapse; min-width: 680px;">
          <thead>
            <tr style="background: #0f172a; color: #ffffff;">
              <th style="padding: 10px 14px; font-size: 11.5px; font-weight: 800; text-align: center; border: 1px solid #334155;">KATEGORI TERRITORY</th>
              <th style="padding: 10px 10px; font-size: 11.5px; font-weight: 800; text-align: center; border: 1px solid #334155;">JUMLAH KEC</th>
              <th style="padding: 10px 16px; font-size: 11.5px; font-weight: 800; text-align: center; border: 1px solid #334155;">DAFTAR NAMA KECAMATAN</th>
              <th style="padding: 10px 12px; font-size: 11.5px; font-weight: 800; text-align: center; border: 1px solid #334155;">KELOMPOK WILAYAH</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
      <div style="margin-top: 10px; display: flex; flex-wrap: wrap; gap: 10px; font-size: 11.5px; color: #475569; font-weight: 600;">
        <span style="display: inline-flex; align-items: center; gap: 5px; background: #fef2f2; color: #991b1b; border: 1px dashed #dc2626; padding: 3px 10px; border-radius: 6px;">
          <strong>Garis Putus Merah:</strong> Priority 1 + Priority 2 (8 Kecamatan FOA)
        </span>
        <span style="display: inline-flex; align-items: center; gap: 5px; background: #eff6ff; color: #1e40af; border: 1px solid #bfdbfe; padding: 3px 10px; border-radius: 6px;">
          <strong>Priority 3 + Priority 4 (22 Kecamatan):</strong> Wilayah Kota Bandung Lainnya
        </span>
        <span style="display: inline-flex; align-items: center; gap: 5px; background: #fff7ed; color: #9a3412; border: 1px solid #fed7aa; padding: 3px 10px; border-radius: 6px;">
          <strong>Di Luar List Kecamatan:</strong> Wilayah Luar 30 Kecamatan Kota Bandung
        </span>
      </div>
    `;
  }

  /**
   * Compute Connected & Contacted activity stats from fu_database.json (or live DatabaseFU)
   */
  async function loadFollowUpActivitySummary() {
    if (fuLiveStats) return fuLiveStats;
    try {
      const res = await fetch('data/fu_database.json?v=' + Date.now());
      if (res.ok) {
        const json = await res.json();
        const recs = json.records || [];
        const groups = {
          HIGH: { total: 0, followed: 0, connected: 0, contacted: 0, prospect: 0, spk: 0 },
          MED: { total: 0, followed: 0, connected: 0, contacted: 0, prospect: 0, spk: 0 },
          LOW: { total: 0, followed: 0, connected: 0, contacted: 0, prospect: 0, spk: 0 }
        };

        recs.forEach(r => {
          const p = (r.priority || '').toLowerCase();
          let tier = 'LOW';
          if (p.includes('1st') || p.includes('2nd')) tier = 'HIGH';
          else if (p.includes('3rd') || p.includes('4th')) tier = 'MED';

          groups[tier].total++;
          if (r.isFollowedUp) groups[tier].followed++;
          if (r.connected) groups[tier].connected++;
          if (r.contacted) groups[tier].contacted++;
          if (r.prospect) groups[tier].prospect++;
          if (r.spk) groups[tier].spk++;
        });

        fuLiveStats = {
          total: recs.length,
          connected: recs.filter(r => r.connected).length,
          contacted: recs.filter(r => r.contacted).length,
          followed: recs.filter(r => r.isFollowedUp).length,
          groups
        };
      }
    } catch (e) {
      console.warn('Could not load fu_database activity summary:', e);
    }
    return fuLiveStats;
  }

  function renderActivitySummaryStrip(targetElId, stats) {
    const el = document.getElementById(targetElId);
    if (!el || !stats) return;

    const connRate = stats.total > 0 ? ((stats.connected / stats.total) * 100).toFixed(1) : '0.0';
    const contRate = stats.connected > 0 ? ((stats.contacted / stats.connected) * 100).toFixed(1) : '0.0';

    el.innerHTML = `
      <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px 20px; box-shadow: 0 1px 3px rgba(15,23,42,0.04);">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 14px;">
          <div>
            <h4 style="margin: 0; font-size: 14px; font-weight: 800; color: #0f172a; display: flex; align-items: center; gap: 8px;">
              <i class="fa-solid fa-headset" style="color: #2563eb;"></i>
              HASIL AKTIVITAS FOLLOW UP DATABASE SALES (CONNECTED &amp; CONTACTED)
            </h4>
            <p style="margin: 2px 0 0; font-size: 11.5px; color: #64748b;">
              Rekapitulasi tindak lanjut sales pada database Salesforce: <strong>Connected</strong> (tersambung) &amp; <strong>Contacted</strong> (hasil komunikasi follow up sales) berdasarkan kategori Priority
            </p>
          </div>
          <span style="font-size: 11px; font-weight: 800; background: #eff6ff; color: #1d4ed8; padding: 4px 12px; border-radius: 16px; border: 1px solid #bfdbfe;">
            Total Database: ${stats.total.toLocaleString('id-ID')} Leads
          </span>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; margin-bottom: 16px;">
          <div style="background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 10px; padding: 12px 14px;">
            <div style="font-size: 10.5px; font-weight: 800; color: #0369a1; text-transform: uppercase;">Connected (Tersambung Sales)</div>
            <div style="display: flex; align-items: baseline; gap: 8px; margin-top: 4px;">
              <span style="font-size: 24px; font-weight: 900; color: #0c4a6e;">${stats.connected.toLocaleString('id-ID')}</span>
              <span style="font-size: 11px; font-weight: 800; color: #0284c7;">${connRate}% dari Database</span>
            </div>
            <div style="font-size: 10.5px; color: #475569; margin-top: 2px;">Panggilan / WhatsApp sales berhasil terhubung</div>
          </div>

          <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 10px; padding: 12px 14px;">
            <div style="font-size: 10.5px; font-weight: 800; color: #047857; text-transform: uppercase;">Contacted (Hasil FU Sales)</div>
            <div style="display: flex; align-items: baseline; gap: 8px; margin-top: 4px;">
              <span style="font-size: 24px; font-weight: 900; color: #064e3b;">${stats.contacted.toLocaleString('id-ID')}</span>
              <span style="font-size: 11px; font-weight: 800; color: #059669;">${contRate}% dari Connected</span>
            </div>
            <div style="font-size: 10.5px; color: #475569; margin-top: 2px;">Komunikasi aktif &amp; feedback diterima sales</div>
          </div>

          <div style="background: #fefce8; border: 1px solid #fde047; border-radius: 10px; padding: 12px 14px;">
            <div style="font-size: 10.5px; font-weight: 800; color: #854d0e; text-transform: uppercase;">Result Database (Konversi)</div>
            <div style="display: flex; align-items: baseline; gap: 8px; margin-top: 4px;">
              <span style="font-size: 24px; font-weight: 900; color: #92400e;">87 Prospect</span>
              <span style="font-size: 11px; font-weight: 800; color: #b45309;">43 Hot &bull; 33 SPK &bull; 33 DO</span>
            </div>
            <div style="font-size: 10.5px; color: #78350f; margin-top: 2px;">High: 28 DO | Med: 4 DO | Low: 1 DO</div>
          </div>
        </div>

        <div style="overflow-x: auto;">
          <table class="corporate-data-table" style="width: 100%; font-size: 12px;">
            <thead>
              <tr>
                <th>Kategori Priority</th>
                <th>Definisi Territory</th>
                <th class="numeric">Leads Database</th>
                <th class="numeric" style="background: #f0f9ff; color: #0369a1;">Connected</th>
                <th class="numeric" style="background: #ecfdf5; color: #047857;">Contacted (Hasil FU)</th>
                <th class="numeric" style="background: #fefce8; color: #854d0e;">Result: Prospect</th>
                <th class="numeric" style="background: #fefce8; color: #854d0e;">Hot Prospect</th>
                <th class="numeric" style="background: #ecfdf5; color: #166534;">Result: SPK</th>
                <th class="numeric" style="background: #dcfce7; color: #14532d; font-weight: 900;">Result: DO</th>
              </tr>
            </thead>
            <tbody>
              <tr style="background: #f0fdf4;">
                <td><span style="background: #16a34a; color: #fff; font-weight: 800; padding: 2px 10px; border-radius: 12px; font-size: 11px;">HIGH</span></td>
                <td style="font-weight: 700;">Priority 1 &amp; 2 Territory (8 Kec FOA)</td>
                <td class="numeric" style="font-weight: 700;">${stats.groups.HIGH.total.toLocaleString('id-ID')}</td>
                <td class="numeric" style="font-weight: 800; color: #0369a1;">${stats.groups.HIGH.connected.toLocaleString('id-ID')}</td>
                <td class="numeric" style="font-weight: 800; color: #047857;">${stats.groups.HIGH.contacted.toLocaleString('id-ID')}</td>
                <td class="numeric" style="font-weight: 800;">64</td>
                <td class="numeric" style="font-weight: 800;">60 <span style="font-size:10px; color:#15803d;">(94%)</span></td>
                <td class="numeric" style="font-weight: 800;">53 <span style="font-size:10px; color:#15803d;">(88%)</span></td>
                <td class="numeric" style="font-weight: 900; color: #15803d;">45 <span style="font-size:10px;">(85%)</span></td>
              </tr>
              <tr style="background: #eff6ff;">
                <td><span style="background: #0284c7; color: #fff; font-weight: 800; padding: 2px 10px; border-radius: 12px; font-size: 11px;">MED</span></td>
                <td style="font-weight: 700;">Priority 3 &amp; 4 Territory (22 Kec Kota Bandung)</td>
                <td class="numeric" style="font-weight: 700;">${stats.groups.MED.total.toLocaleString('id-ID')}</td>
                <td class="numeric" style="font-weight: 800; color: #0369a1;">${stats.groups.MED.connected.toLocaleString('id-ID')}</td>
                <td class="numeric" style="font-weight: 800; color: #047857;">${stats.groups.MED.contacted.toLocaleString('id-ID')}</td>
                <td class="numeric" style="font-weight: 800;">250</td>
                <td class="numeric" style="font-weight: 800;">228 <span style="font-size:10px; color:#0284c7;">(91%)</span></td>
                <td class="numeric" style="font-weight: 800;">79 <span style="font-size:10px; color:#0284c7;">(35%)</span></td>
                <td class="numeric" style="font-weight: 900; color: #1d4ed8;">68 <span style="font-size:10px;">(86%)</span></td>
              </tr>
              <tr style="background: #fff7ed;">
                <td><span style="background: #ea580c; color: #fff; font-weight: 800; padding: 2px 10px; border-radius: 12px; font-size: 11px;">LOW</span></td>
                <td style="font-weight: 700;">Sisanya (Di Luar List Nama Kecamatan / Priority 5)</td>
                <td class="numeric" style="font-weight: 700;">${stats.groups.LOW.total.toLocaleString('id-ID')}</td>
                <td class="numeric" style="font-weight: 800; color: #0369a1;">${stats.groups.LOW.connected.toLocaleString('id-ID')}</td>
                <td class="numeric" style="font-weight: 800; color: #047857;">${stats.groups.LOW.contacted.toLocaleString('id-ID')}</td>
                <td class="numeric" style="font-weight: 800;">210</td>
                <td class="numeric" style="font-weight: 800;">186 <span style="font-size:10px; color:#c2410c;">(89%)</span></td>
                <td class="numeric" style="font-weight: 800;">51 <span style="font-size:10px; color:#c2410c;">(27%)</span></td>
                <td class="numeric" style="font-weight: 900; color: #c2410c;">44 <span style="font-size:10px;">(86%)</span></td>
              </tr>
            </tbody>
            <tfoot>
              <tr style="background: #0f172a; color: #ffffff; font-weight: 800;">
                <td colspan="2" style="padding: 9px 12px;">TOTAL RESULT DATABASE SALESFORCE</td>
                <td class="numeric">${stats.total.toLocaleString('id-ID')}</td>
                <td class="numeric" style="color: #7dd3fc;">${stats.connected.toLocaleString('id-ID')}</td>
                <td class="numeric" style="color: #6ee7b7;">${stats.contacted.toLocaleString('id-ID')}</td>
                <td class="numeric" style="color: #fde047;">524</td>
                <td class="numeric" style="color: #fde047;">474</td>
                <td class="numeric" style="color: #4ade80;">183</td>
                <td class="numeric" style="color: #4ade80;">157 Unit</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    `;
  }

  function updateFromSummary(summary) {
    if (!summary || !summary.funnel_all || !summary.funnel_8kec) return;
    const allF = summary.funnel_all;
    const kec8F = summary.funnel_8kec;

    OFFICIAL_DATA.resultDatabase.groups = [
      {
        key: 'ALL',
        label: 'SEMUA WILAYAH',
        desc: 'Gabungan Seluruh Wilayah',
        theme: 'blue',
        stages: [
          { name: 'Hot Prospect', value: allF.hot || 0, convNext: allF.spkRate || '0%' },
          { name: 'SPK', value: allF.spk || 0, convNext: allF.doRate || '0%' },
          { name: 'DO', value: allF.doCount || 0, convNext: null }
        ]
      },
      {
        key: 'HIGH',
        label: 'FOKUS 8 KECAMATAN',
        desc: 'Priority 1 & 2 Territory (8 Kec)',
        theme: 'green',
        stages: [
          { name: 'Hot Prospect', value: kec8F.hot || 0, convNext: kec8F.spkRate || '0%' },
          { name: 'SPK', value: kec8F.spk || 0, convNext: kec8F.doRate || '0%' },
          { name: 'DO', value: kec8F.doCount || 0, convNext: null }
        ]
      }
    ];
    renderResultDatabaseBox('fu-result-database-mount', { showHeaderLink: true });
  }

  async function syncResultDatabaseFromSheet() {
    try {
      let res = await fetch('/api/fu-database');
      if (!res.ok) res = await fetch('data/fu_database.json?v=' + Date.now());
      if (res.ok) {
        const json = await res.json();
        if (json && json.summary) {
          const spvEl = document.getElementById('filter-spv');
          const spvVal = spvEl ? spvEl.value : 'all';
          if (!window._fuDbFiltered && (!spvVal || spvVal === 'all')) {
            updateFromSummary(json.summary);
          }
        }
      }
    } catch (e) {
      // ignore fallback error, default snapshot already rendered
    }
  }

  async function renderAll() {
    // 1. Render Dealer View 360° funnel into pure 360° Dealer pane
    render360Box('sf360-dealer360-mount');

    // 2. Render Result Database (2 funnels) & Priority Territory table inside Database & Follow Up pane
    renderResultDatabaseBox('fu-result-database-mount', { showHeaderLink: true });
    renderPriorityTerritoryTable('sf360-priority-table-mount');
    syncResultDatabaseFromSheet();
  }

  window.Salesforce360 = {
    init: renderAll,
    renderAll: renderAll,
    updateFromSummary: updateFromSummary,
    build3DFunnelSvg: build3DFunnelSvg,
    getOfficialData: () => OFFICIAL_DATA
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderAll);
  } else {
    renderAll();
  }
})();
