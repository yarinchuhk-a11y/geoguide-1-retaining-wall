// HK GEO Geoguide 1 (Guide to Retaining Wall Design, 2nd Ed.) — Interactive Web App Controller
// 4 Modules: RC Cantilever Wall, Mass Concrete Gravity Wall, Stepped Gabion Wall & Geotech Reference Toolbox

import { I18N } from './i18n.js';
import { checkCantileverWallGG1 } from './cantileverEngine.js';
import { checkGravityWallGG1 } from './gravityEngine.js';
import { checkGabionWallGG1 } from './gabionEngine.js';
import { checkGeotechReferenceGG1 } from './referenceEngine.js';
import {
  renderCantileverSVG,
  renderGravitySVG,
  renderGabionSVG,
  renderReferenceSVG
} from './geoSvg.js';
import { exportGeoguide1CalcToExcel } from './exportExcel.js';
import { exportActiveCalcToPdf } from './exportPdf.js';

const PRESETS = {
  cantilever: [
    {
      labelEn: 'CDG Cut Slope Wall (H=4.5m)', labelZh: '香港 CDG 削坡懸臂牆 (4.5m)',
      data: {
        ref: 'RW-1 — CDG Slope Wall', H_m: 4.5, tBase_m: 0.55, tTop_m: 0.30, tBot_m: 0.45,
        Btoe_m: 1.00, Bheel_m: 2.25, Df_m: 1.00, keyDepth_m: 0.0, keyWidth_m: 0.45,
        beta_deg: 10, frontSlope_deg: 0, gammaBack: 19.0, gammaSatBack: 20.5, phiBack_deg: 36, cBack_kPa: 0,
        gammaFound: 19.5, phiFound_deg: 36, cFound_kPa: 5, deltaBaseRatio: 0.90,
        Hw_m: 0.8, qSurcharge_kPa: 10.0,
        epMethod: 'rankine', deltaBackRatio: 0.5, gammaM: 1.2, gammaF_q: 1.5, includePassive: false,
        fcu: 35, fy: 500, cover_mm: 50, stemDia: 20, stemSpacing: 150, toeDia: 16, toeSpacing: 150, heelDia: 16, heelSpacing: 150
      }
    },
    {
      labelEn: 'Tall Roadside Wall + Key (H=6.0m)', labelZh: '高身路邊懸臂牆 + 抗滑鍵 (6.0m)',
      data: {
        ref: 'RW-2 — Roadside Wall', H_m: 6.0, tBase_m: 0.70, tTop_m: 0.35, tBot_m: 0.60,
        Btoe_m: 1.35, Bheel_m: 3.10, Df_m: 1.20, keyDepth_m: 0.60, keyWidth_m: 0.60,
        beta_deg: 5, frontSlope_deg: 0, gammaBack: 19.0, gammaSatBack: 20.5, phiBack_deg: 36, cBack_kPa: 2,
        gammaFound: 20.0, phiFound_deg: 38, cFound_kPa: 5, deltaBaseRatio: 0.90,
        Hw_m: 1.2, qSurcharge_kPa: 15.0,
        epMethod: 'coulomb', deltaBackRatio: 0.5, gammaM: 1.2, gammaF_q: 1.5, includePassive: true,
        fcu: 40, fy: 500, cover_mm: 50, stemDia: 25, stemSpacing: 125, toeDia: 20, toeSpacing: 150, heelDia: 20, heelSpacing: 125
      }
    },
    {
      labelEn: 'Low Estate Boundary Wall (H=3.0m)', labelZh: '屋苑地界懸臂擋土牆 (3.0m)',
      data: {
        ref: 'RW-3 — Boundary Wall', H_m: 3.0, tBase_m: 0.40, tTop_m: 0.25, tBot_m: 0.35,
        Btoe_m: 0.70, Bheel_m: 1.50, Df_m: 0.80, keyDepth_m: 0.0, keyWidth_m: 0.35,
        beta_deg: 0, frontSlope_deg: 0, gammaBack: 19.0, gammaSatBack: 20.5, phiBack_deg: 35, cBack_kPa: 0,
        gammaFound: 19.5, phiFound_deg: 35, cFound_kPa: 5, deltaBaseRatio: 0.85,
        Hw_m: 0.0, qSurcharge_kPa: 10.0,
        epMethod: 'rankine', deltaBackRatio: 0.5, gammaM: 1.2, gammaF_q: 1.5, includePassive: false,
        fcu: 35, fy: 500, cover_mm: 50, stemDia: 16, stemSpacing: 150, toeDia: 12, toeSpacing: 150, heelDia: 12, heelSpacing: 150
      }
    }
  ],
  gravity: [
    {
      labelEn: 'Mass Concrete Wall (H=3.5m)', labelZh: '標準重力式混凝土牆 (3.5m)',
      data: {
        ref: 'GW-1 — Mass Concrete Wall', H_m: 3.5, bTop_m: 0.60, B_m: 2.30, frontBatter_m: 0.40,
        Df_m: 0.80, baseTilt_deg: 0, beta_deg: 10, frontSlope_deg: 0, gammaWall: 23.5, fcu: 25,
        gammaBack: 19.0, gammaSatBack: 20.5, phiBack_deg: 36, cBack_kPa: 0,
        gammaFound: 19.5, phiFound_deg: 36, cFound_kPa: 5, deltaWallRatio: 0.67, deltaBaseRatio: 0.90,
        Hw_m: 0.5, qSurcharge_kPa: 10.0,
        epMethod: 'coulomb', gammaM: 1.2, gammaF_q: 1.5, includePassive: false
      }
    },
    {
      labelEn: 'Back-Tilted Hillside Gravity (H=4.0m)', labelZh: '後傾基底山坡重力牆 (4.0m)',
      data: {
        ref: 'GW-2 — Tilted Base Wall', H_m: 4.0, bTop_m: 0.70, B_m: 2.60, frontBatter_m: 0.45,
        Df_m: 0.90, baseTilt_deg: 6.0, beta_deg: 15, frontSlope_deg: 5, gammaWall: 23.5, fcu: 30,
        gammaBack: 19.0, gammaSatBack: 20.5, phiBack_deg: 36, cBack_kPa: 2,
        gammaFound: 20.0, phiFound_deg: 38, cFound_kPa: 5, deltaWallRatio: 0.67, deltaBaseRatio: 0.90,
        Hw_m: 0.6, qSurcharge_kPa: 10.0,
        epMethod: 'caquot_kerisel', gammaM: 1.2, gammaF_q: 1.5, includePassive: false
      }
    },
    {
      labelEn: 'Low Masonry Retaining Wall (H=2.4m)', labelZh: '低矮砌石重力擋土牆 (2.4m)',
      data: {
        ref: 'GW-3 — Masonry Wall', H_m: 2.4, bTop_m: 0.50, B_m: 1.55, frontBatter_m: 0.25,
        Df_m: 0.60, baseTilt_deg: 0, beta_deg: 5, frontSlope_deg: 0, gammaWall: 22.0, fcu: 20,
        gammaBack: 19.0, gammaSatBack: 20.5, phiBack_deg: 35, cBack_kPa: 0,
        gammaFound: 19.5, phiFound_deg: 35, cFound_kPa: 5, deltaWallRatio: 0.67, deltaBaseRatio: 0.85,
        Hw_m: 0.0, qSurcharge_kPa: 10.0,
        epMethod: 'coulomb', gammaM: 1.2, gammaF_q: 1.5, includePassive: false
      }
    }
  ],
  gabion: [
    {
      labelEn: '4-Tier Back-Tilted Gabion (H=4.0m)', labelZh: '4 層後傾 6° 石籠牆 (4.0m)',
      data: {
        ref: 'GAB-1 — 4-Tier Slope Wall', nTiers: 4, tierH_m: 1.0, baseWidth_m: 2.8, topWidth_m: 1.2,
        stepFace: 'front', baseTilt_deg: 6.0, Df_m: 0.60, beta_deg: 10, frontSlope_deg: 0,
        gammaGabion: 17.5, phiGabion_deg: 38, cGabion_kPa: 10,
        gammaBack: 19.0, gammaSatBack: 20.5, phiBack_deg: 35, cBack_kPa: 0,
        gammaFound: 19.5, phiFound_deg: 35, cFound_kPa: 5, deltaBaseRatio: 0.90, deltaWallRatio: 0.75,
        Hw_m: 0.0, qSurcharge_kPa: 10.0, gammaM: 1.2, gammaF_q: 1.5
      }
    },
    {
      labelEn: '3-Tier Roadside Gabion (H=3.0m)', labelZh: '3 層路邊石籠擋土牆 (3.0m)',
      data: {
        ref: 'GAB-2 — 3-Tier Roadside', nTiers: 3, tierH_m: 1.0, baseWidth_m: 2.2, topWidth_m: 1.0,
        stepFace: 'front', baseTilt_deg: 6.0, Df_m: 0.50, beta_deg: 5, frontSlope_deg: 0,
        gammaGabion: 17.5, phiGabion_deg: 38, cGabion_kPa: 10,
        gammaBack: 19.0, gammaSatBack: 20.5, phiBack_deg: 35, cBack_kPa: 0,
        gammaFound: 19.5, phiFound_deg: 35, cFound_kPa: 5, deltaBaseRatio: 0.90, deltaWallRatio: 0.75,
        Hw_m: 0.0, qSurcharge_kPa: 10.0, gammaM: 1.2, gammaF_q: 1.5
      }
    },
    {
      labelEn: '5-Tier Rear-Stepped Gabion (H=5.0m)', labelZh: '5 層背台階高石籠牆 (5.0m)',
      data: {
        ref: 'GAB-3 — 5-Tier Rear-Step', nTiers: 5, tierH_m: 1.0, baseWidth_m: 3.5, topWidth_m: 1.5,
        stepFace: 'rear', baseTilt_deg: 6.0, Df_m: 0.75, beta_deg: 10, frontSlope_deg: 0,
        gammaGabion: 17.5, phiGabion_deg: 40, cGabion_kPa: 12,
        gammaBack: 19.0, gammaSatBack: 20.5, phiBack_deg: 36, cBack_kPa: 0,
        gammaFound: 20.0, phiFound_deg: 36, cFound_kPa: 8, deltaBaseRatio: 0.90, deltaWallRatio: 0.75,
        Hw_m: 0.0, qSurcharge_kPa: 10.0, gammaM: 1.2, gammaF_q: 1.5
      }
    }
  ],
  reference: [
    {
      labelEn: 'CDG Slope + Strip Footing', labelZh: 'CDG 土壓力與條形基礎承載力',
      data: {
        ref: 'GEO-REF-1 — CDG', phi_deg: 36, c_kPa: 5, gamma_kN3: 19.0, gammaSat_kN3: 20.5,
        beta_deg: 15, alpha_deg: 0, deltaRatio: 0.67, ocr: 1.0, H_m: 4.5, Hw_m: 1.0,
        qSurcharge_kPa: 10.0, gammaM: 1.2, gammaF_q: 1.5,
        B_m: 3.0, L_m: 30.0, Df_m: 1.0, V_kN: 320, H_load_kN: 95, eB_m: 0.35, groundSlope_deg: 0, baseTilt_deg: 0
      }
    },
    {
      labelEn: 'Sloping Toe Bearing Check (15°)', labelZh: '臨坡基礎承載力驗算 (前坡 15°)',
      data: {
        ref: 'GEO-REF-2 — Slope Toe', phi_deg: 38, c_kPa: 8, gamma_kN3: 19.5, gammaSat_kN3: 21.0,
        beta_deg: 10, alpha_deg: 5, deltaRatio: 0.67, ocr: 1.5, H_m: 4.0, Hw_m: 0.0,
        qSurcharge_kPa: 10.0, gammaM: 1.2, gammaF_q: 1.5,
        B_m: 2.8, L_m: 25.0, Df_m: 1.2, V_kN: 260, H_load_kN: 70, eB_m: 0.25, groundSlope_deg: 15, baseTilt_deg: 5
      }
    },
    {
      labelEn: 'Cohesive Fill + Tension Crack', labelZh: '黏性回填土張拉裂縫驗算',
      data: {
        ref: 'GEO-REF-3 — Cohesive', phi_deg: 32, c_kPa: 12, gamma_kN3: 18.5, gammaSat_kN3: 20.0,
        beta_deg: 0, alpha_deg: 0, deltaRatio: 0.50, ocr: 2.0, H_m: 5.0, Hw_m: 1.5,
        qSurcharge_kPa: 15.0, gammaM: 1.2, gammaF_q: 1.5,
        B_m: 3.2, L_m: 40.0, Df_m: 1.0, V_kN: 290, H_load_kN: 80, eB_m: 0.30, groundSlope_deg: 0, baseTilt_deg: 0
      }
    }
  ]
};

const state = {
  lang: 'en',
  activeModule: 'cantilever',
  cantilever: { ...PRESETS.cantilever[0].data },
  gravity: { ...PRESETS.gravity[0].data },
  gabion: { ...PRESETS.gabion[0].data },
  reference: { ...PRESETS.reference[0].data }
};

const $ = id => document.getElementById(id);
const t = key => I18N[state.lang][key] || key;

function getLocalDateStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function urClass(ur) {
  if (ur > 1.0) return 'fail';
  if (ur > 0.85) return 'warn';
  return 'pass';
}

function badgeHtml(pass, warnOnly = false) {
  if (!pass) return `<span class="badge badge-fail">${state.lang === 'zh' ? '不合格 FAIL' : 'FAIL'}</span>`;
  if (warnOnly) return `<span class="badge badge-warn">${state.lang === 'zh' ? '注意 CHECK' : 'CHECK'}</span>`;
  return `<span class="badge badge-pass">${state.lang === 'zh' ? '合格 PASS' : 'PASS'}</span>`;
}

function urBarHtml(ur) {
  const cls = urClass(ur);
  const pct = Math.min(100, Math.max(0, ur * 100));
  return `
    <div class="ur-row">
      <div class="ur-track"><div class="ur-fill ${cls}" style="width:${pct.toFixed(1)}%"></div></div>
      <div class="ur-val ${cls}">UR = ${Number(ur).toFixed(3)}</div>
    </div>
  `;
}

function formulaBlockHtml(steps) {
  if (!steps || !steps.length) return '';
  return `
    <div class="formula-block">
      ${steps.map(s => `
        <div class="f-step">
          <div class="f-label">${s.label}</div>
          <div class="f-eq">${s.formula}</div>
          <div class="f-sub">⇒ ${s.sub}</div>
        </div>
      `).join('')}
    </div>
  `;
}

function numField(key, label, val, step = 0.1, min = '', max = '') {
  return `
    <div class="field">
      <label>${label}</label>
      <input type="number" data-key="${key}" value="${val}" step="${step}" ${min !== '' ? `min="${min}"` : ''} ${max !== '' ? `max="${max}"` : ''} />
    </div>
  `;
}

function txtField(key, label, val) {
  return `
    <div class="field">
      <label>${label}</label>
      <input type="text" data-key="${key}" value="${val}" />
    </div>
  `;
}

function selField(key, label, val, options) {
  return `
    <div class="field">
      <label>${label}</label>
      <select data-key="${key}">
        ${options.map(([ov, ol]) => `<option value="${ov}" ${String(ov) === String(val) ? 'selected' : ''}>${ol}</option>`).join('')}
      </select>
    </div>
  `;
}

function chkField(key, label, checked) {
  return `
    <div class="field" style="display:flex;align-items:center;gap:8px;margin-top:6px;">
      <input type="checkbox" id="chk_${key}" data-key="${key}" ${checked ? 'checked' : ''} style="width:15px;height:15px;cursor:pointer;" />
      <label for="chk_${key}" style="margin:0;cursor:pointer;font-weight:600;color:#0f766e;">${label}</label>
    </div>
  `;
}

function presetsHtml(mod) {
  const list = PRESETS[mod];
  return `
    <div class="input-group-card">
      <h3 class="input-group-title">${t('presetsTitle')}</h3>
      <div class="preset-chips">
        ${list.map((p, i) => `<button class="preset-chip" data-preset="${i}">${state.lang === 'zh' ? p.labelZh : p.labelEn}</button>`).join('')}
      </div>
    </div>
  `;
}

// ==================== SIDEBAR FORMS ====================
function buildSidebar() {
  const mod = state.activeModule;
  const d = state[mod];
  const zh = state.lang === 'zh';
  let html = presetsHtml(mod);

  if (mod === 'cantilever') {
    html += `
      <div class="input-group-card">
        <h3 class="input-group-title">${t('secGeometry')}</h3>
        ${txtField('ref', zh ? '擋土牆編號' : 'Wall Reference', d.ref)}
        <div class="field-row">
          ${numField('H_m', zh ? '總高 H (m)' : 'Total H (m)', d.H_m, 0.1, 1.5, 12)}
          ${numField('tBase_m', zh ? '底板厚 t_base (m)' : 'Base t_base (m)', d.tBase_m, 0.05, 0.25, 2.0)}
        </div>
        <div class="field-row">
          ${numField('tTop_m', zh ? '牆頂厚 t_top (m)' : 'Stem Top (m)', d.tTop_m, 0.05, 0.2, 1.5)}
          ${numField('tBot_m', zh ? '牆底厚 t_bot (m)' : 'Stem Base (m)', d.tBot_m, 0.05, 0.25, 2.0)}
        </div>
        <div class="field-row">
          ${numField('Btoe_m', zh ? '前趾 B_toe (m)' : 'Toe B_toe (m)', d.Btoe_m, 0.05, 0, 5)}
          ${numField('Bheel_m', zh ? '後踵 B_heel (m)' : 'Heel B_heel (m)', d.Bheel_m, 0.05, 0.3, 8)}
        </div>
        <div class="field-row">
          ${numField('Df_m', zh ? '前趾埋深 Df (m)' : 'Front Df (m)', d.Df_m, 0.1, 0, 4)}
          ${numField('keyDepth_m', zh ? '抗滑鍵深 (m)' : 'Shear Key D (m)', d.keyDepth_m, 0.1, 0, 2.5)}
        </div>
        <div class="field-row">
          ${numField('beta_deg', zh ? '回填坡角 β (°)' : 'Backfill β (°)', d.beta_deg, 1, 0, 32)}
          ${numField('frontSlope_deg', zh ? '前坡角 ω_g (°)' : 'Front Slope (°)', d.frontSlope_deg, 1, 0, 30)}
        </div>
      </div>

      <div class="input-group-card">
        <h3 class="input-group-title">${t('secSoil')}</h3>
        <div class="field-row">
          ${numField('phiBack_deg', zh ? '回填土 φ\' (°)' : 'Backfill φ\' (°)', d.phiBack_deg, 1, 20, 45)}
          ${numField('cBack_kPa', zh ? '回填土 c\' (kPa)' : 'Backfill c\' (kPa)', d.cBack_kPa, 1, 0, 30)}
        </div>
        <div class="field-row">
          ${numField('gammaBack', zh ? '回填重度 γ (kN/m³)' : 'Backfill γ (kN/m³)', d.gammaBack, 0.5, 14, 24)}
          ${numField('gammaSatBack', zh ? '飽和重度 γ_sat' : 'Backfill γ_sat', d.gammaSatBack, 0.5, 16, 25)}
        </div>
        <div class="field-row">
          ${numField('phiFound_deg', zh ? '地基土 φ\'_f (°)' : 'Found. φ\'_f (°)', d.phiFound_deg, 1, 20, 45)}
          ${numField('cFound_kPa', zh ? '地基土 c\'_f (kPa)' : 'Found. c\'_f (kPa)', d.cFound_kPa, 1, 0, 50)}
        </div>
        <div class="field-row">
          ${numField('gammaFound', zh ? '地基重度 γ_f' : 'Found. γ_f', d.gammaFound, 0.5, 15, 24)}
          ${numField('deltaBaseRatio', zh ? '基底摩擦比 δ_b/φ\'' : 'Base δ_b/φ\' Ratio', d.deltaBaseRatio, 0.05, 0.5, 1.0)}
        </div>
      </div>

      <div class="input-group-card">
        <h3 class="input-group-title">${t('secWaterSurcharge')} &amp; ${t('secFactors')}</h3>
        <div class="field-row">
          ${numField('Hw_m', zh ? '地下水位 Hw (m)' : 'Water Hw (m)', d.Hw_m, 0.1, 0, 10)}
          ${numField('qSurcharge_kPa', zh ? '超載 q (≥10 kPa)' : 'Surcharge q (kPa)', d.qSurcharge_kPa, 1, 0, 100)}
        </div>
        ${selField('epMethod', zh ? '土壓力理論 (第 6 章)' : 'Earth Pressure Theory (Ch. 6)', d.epMethod, [
          ['rankine', zh ? 'Rankine 朗肯理論 (虛擬牆背 δ = 0)' : 'Rankine (Virtual Back, δ = 0)'],
          ['coulomb', zh ? 'Coulomb 庫倫理論 (平面土楔)' : 'Coulomb (Planar Wedge)'],
          ['caquot_kerisel', zh ? 'Caquot–Kerisel (Geoguide 1 對數螺旋)' : 'Caquot–Kerisel (Geoguide 1 Log-Spiral)']
        ])}
        <div class="field-row">
          ${numField('gammaM', zh ? '材料係數 γm (表 7)' : 'Table 7 γm', d.gammaM, 0.05, 1.0, 1.5)}
          ${numField('gammaF_q', zh ? '超載係數 γf,q (表 6)' : 'Table 6 γf,q', d.gammaF_q, 0.1, 1.0, 2.0)}
        </div>
        <div class="mini-note">${zh ? 'Geoguide 1 第 7 章：當 Hw > 0 時，牆背及基底均按全靜水壓計算（如設永久排水系統完全消散水壓，請設 Hw = 0）。' : 'Geoguide 1 Ch. 7: Full hydrostatic water pressure & uplift apply when Hw > 0 (set Hw = 0 if permanent drainage eliminates groundwater).'}</div>
        ${chkField('includePassive', zh ? '計入 50% 前趾／抗滑鍵被動土壓力 (Cl. 9.3.1)' : 'Include 50% Passive Toe/Key Resistance (Cl. 9.3.1)', d.includePassive)}
      </div>

      <div class="input-group-card">
        <h3 class="input-group-title">${t('secRCDesign')}</h3>
        <div class="field-row">
          ${selField('fcu', zh ? '混凝土強度 fcu (MPa)' : 'Concrete fcu (MPa)', d.fcu, [[30, 'C30'], [35, 'C35'], [40, 'C40'], [45, 'C45'], [50, 'C50']])}
          ${numField('cover_mm', zh ? '保護層 c (mm)' : 'Cover c (mm)', d.cover_mm, 5, 30, 75)}
        </div>
        <div class="field-row">
          ${selField('stemDia', zh ? '牆身主筋 Ø' : 'Stem Bar Ø', d.stemDia, [[12,'T12'],[16,'T16'],[20,'T20'],[25,'T25'],[32,'T32']])}
          ${numField('stemSpacing', zh ? '牆身間距 (mm)' : 'Stem Spacing', d.stemSpacing, 25, 75, 300)}
        </div>
        <div class="field-row">
          ${selField('toeDia', zh ? '牆趾底筋 Ø' : 'Toe Bar Ø', d.toeDia, [[12,'T12'],[16,'T16'],[20,'T20'],[25,'T25']])}
          ${numField('toeSpacing', zh ? '牆趾間距 (mm)' : 'Toe Spacing', d.toeSpacing, 25, 75, 300)}
        </div>
        <div class="field-row">
          ${selField('heelDia', zh ? '牆踵頂筋 Ø' : 'Heel Bar Ø', d.heelDia, [[12,'T12'],[16,'T16'],[20,'T20'],[25,'T25']])}
          ${numField('heelSpacing', zh ? '牆踵間距 (mm)' : 'Heel Spacing', d.heelSpacing, 25, 75, 300)}
        </div>
      </div>
    `;
  } else if (mod === 'gravity') {
    html += `
      <div class="input-group-card">
        <h3 class="input-group-title">${t('secGeometry')}</h3>
        ${txtField('ref', zh ? '重力牆編號' : 'Wall Reference', d.ref)}
        <div class="field-row">
          ${numField('H_m', zh ? '總高 H (m)' : 'Height H (m)', d.H_m, 0.1, 1.0, 8.0)}
          ${numField('B_m', zh ? '底寬 B (m)' : 'Base Width B (m)', d.B_m, 0.05, 0.8, 6.0)}
        </div>
        <div class="field-row">
          ${numField('bTop_m', zh ? '頂寬 b_top (m)' : 'Crest b_top (m)', d.bTop_m, 0.05, 0.3, 2.5)}
          ${numField('frontBatter_m', zh ? '前坡收分 (m)' : 'Front Batter (m)', d.frontBatter_m, 0.05, 0, 2.0)}
        </div>
        <div class="field-row">
          ${numField('Df_m', zh ? '前趾埋深 Df (m)' : 'Front Df (m)', d.Df_m, 0.1, 0, 3.0)}
          ${numField('baseTilt_deg', zh ? '基底後傾角 ω (°)' : 'Base Tilt ω (°)', d.baseTilt_deg, 1, 0, 15)}
        </div>
        <div class="field-row">
          ${numField('beta_deg', zh ? '回填坡角 β (°)' : 'Backfill β (°)', d.beta_deg, 1, 0, 30)}
          ${numField('frontSlope_deg', zh ? '前坡角 ω_g (°)' : 'Front Slope (°)', d.frontSlope_deg, 1, 0, 25)}
        </div>
        <div class="field-row">
          ${numField('gammaWall', zh ? '牆體重度 γ_w (kN/m³)' : 'Wall γ (kN/m³)', d.gammaWall, 0.5, 18, 25)}
          ${numField('fcu', zh ? '混凝土強度 fcu (MPa)' : 'Concrete fcu (MPa)', d.fcu, 5, 15, 45)}
        </div>
      </div>

      <div class="input-group-card">
        <h3 class="input-group-title">${t('secSoil')} &amp; ${t('secWaterSurcharge')}</h3>
        <div class="field-row">
          ${numField('phiBack_deg', zh ? '回填 φ\' (°)' : 'Backfill φ\' (°)', d.phiBack_deg, 1, 20, 45)}
          ${numField('cBack_kPa', zh ? '回填 c\' (kPa)' : 'Backfill c\' (kPa)', d.cBack_kPa, 1, 0, 30)}
        </div>
        <div class="field-row">
          ${numField('phiFound_deg', zh ? '地基 φ\'_f (°)' : 'Found. φ\'_f (°)', d.phiFound_deg, 1, 20, 45)}
          ${numField('cFound_kPa', zh ? '地基 c\'_f (kPa)' : 'Found. c\'_f (kPa)', d.cFound_kPa, 1, 0, 50)}
        </div>
        <div class="field-row">
          ${numField('deltaWallRatio', zh ? '牆背摩擦比 δ/φ\'' : 'Wall δ/φ\' Ratio', d.deltaWallRatio, 0.05, 0, 1.0)}
          ${numField('deltaBaseRatio', zh ? '基底摩擦比 δ_b/φ\'' : 'Base δ_b/φ\' Ratio', d.deltaBaseRatio, 0.05, 0.5, 1.0)}
        </div>
        <div class="field-row">
          ${numField('Hw_m', zh ? '地下水位 Hw (m)' : 'Water Hw (m)', d.Hw_m, 0.1, 0, 6)}
          ${numField('qSurcharge_kPa', zh ? '超載 q (kPa)' : 'Surcharge q (kPa)', d.qSurcharge_kPa, 1, 0, 80)}
        </div>
        ${selField('epMethod', zh ? '土壓力理論 (第 6 章)' : 'Earth Pressure Theory', d.epMethod, [
          ['coulomb', zh ? 'Coulomb 庫倫理論 (含牆背摩擦 δ)' : 'Coulomb (Wall Friction δ)'],
          ['caquot_kerisel', zh ? 'Caquot–Kerisel (Geoguide 1 對數螺旋)' : 'Caquot–Kerisel (Geoguide 1)'],
          ['rankine', zh ? 'Rankine 朗肯理論 (δ = 0)' : 'Rankine (δ = 0)']
        ])}
        <div class="field-row">
          ${numField('gammaM', zh ? '材料係數 γm (表 7)' : 'Table 7 γm', d.gammaM, 0.05, 1.0, 1.5)}
          ${numField('gammaF_q', zh ? '超載係數 γf,q (表 6)' : 'Table 6 γf,q', d.gammaF_q, 0.1, 1.0, 2.0)}
        </div>
        <div class="mini-note">${zh ? 'Geoguide 1 第 7 章：Hw > 0 時按全靜水揚壓力計算；如設有效排水消散水壓，請設 Hw = 0。' : 'Geoguide 1 Ch. 7: Full hydrostatic uplift applies when Hw > 0; set Hw = 0 if drained.'}</div>
      </div>
    `;
  } else if (mod === 'gabion') {
    html += `
      <div class="input-group-card">
        <h3 class="input-group-title">${t('secGabion')}</h3>
        ${txtField('ref', zh ? '石籠牆編號' : 'Wall Reference', d.ref)}
        <div class="field-row">
          ${selField('nTiers', zh ? '石籠層數' : 'Number of Tiers', d.nTiers, [
            [2, zh ? '2 層' : '2 Tiers'], [3, zh ? '3 層' : '3 Tiers'], [4, zh ? '4 層' : '4 Tiers'],
            [5, zh ? '5 層' : '5 Tiers'], [6, zh ? '6 層' : '6 Tiers']
          ])}
          ${numField('tierH_m', zh ? '單層高 (m)' : 'Tier Height (m)', d.tierH_m, 0.1, 0.5, 1.5)}
        </div>
        <div class="field-row">
          ${numField('baseWidth_m', zh ? '底層寬 B (m)' : 'Base Width B (m)', d.baseWidth_m, 0.1, 1.0, 6.0)}
          ${numField('topWidth_m', zh ? '頂層寬 (m)' : 'Top Width (m)', d.topWidth_m, 0.1, 0.5, 3.0)}
        </div>
        <div class="field-row">
          ${selField('stepFace', zh ? '台階形式' : 'Stepped Face', d.stepFace, [
            ['front', zh ? '前台階 (直背)' : 'Front-Stepped (Vertical Back)'],
            ['rear', zh ? '背台階 (直面)' : 'Rear-Stepped (Vertical Front)']
          ])}
          ${numField('baseTilt_deg', zh ? '後傾角 ω (°)' : 'Base Tilt ω (°)', d.baseTilt_deg, 1, 0, 12)}
        </div>
        <div class="field-row">
          ${numField('gammaGabion', zh ? '石籠重度 γ_g (kN/m³)' : 'Gabion γ (kN/m³)', d.gammaGabion, 0.5, 15, 20)}
          ${numField('phiGabion_deg', zh ? '層間摩擦 φ_g (°)' : 'Joint φ_g (°)', d.phiGabion_deg, 1, 28, 45)}
        </div>
        <div class="field-row">
          ${numField('cGabion_kPa', zh ? '鐵絲網 c_g (kPa)' : 'Mesh c_g (kPa)', d.cGabion_kPa, 1, 0, 25)}
          ${numField('Df_m', zh ? '前趾埋深 Df (m)' : 'Front Df (m)', d.Df_m, 0.1, 0, 2.0)}
        </div>
      </div>

      <div class="input-group-card">
        <h3 class="input-group-title">${t('secSoil')} &amp; ${t('secFactors')}</h3>
        <div class="field-row">
          ${numField('beta_deg', zh ? '回填坡角 β (°)' : 'Backfill β (°)', d.beta_deg, 1, 0, 30)}
          ${numField('frontSlope_deg', zh ? '前坡角 ω_g (°)' : 'Front Slope (°)', d.frontSlope_deg, 1, 0, 25)}
        </div>
        <div class="field-row">
          ${numField('phiBack_deg', zh ? '回填 φ\' (°)' : 'Backfill φ\' (°)', d.phiBack_deg, 1, 20, 45)}
          ${numField('phiFound_deg', zh ? '地基 φ\'_f (°)' : 'Found. φ\'_f (°)', d.phiFound_deg, 1, 20, 45)}
        </div>
        <div class="field-row">
          ${numField('cFound_kPa', zh ? '地基 c\'_f (kPa)' : 'Found. c\'_f (kPa)', d.cFound_kPa, 1, 0, 40)}
          ${numField('qSurcharge_kPa', zh ? '超載 q (kPa)' : 'Surcharge q (kPa)', d.qSurcharge_kPa, 1, 0, 60)}
        </div>
        <div class="field-row">
          ${numField('Hw_m', zh ? '水位 Hw (透水石籠常設 0)' : 'Water Hw (m)', d.Hw_m, 0.1, 0, 4)}
          ${numField('gammaM', zh ? '材料係數 γm (表 7)' : 'Table 7 γm', d.gammaM, 0.05, 1.0, 1.5)}
        </div>
      </div>
    `;
  } else {
    html += `
      <div class="input-group-card">
        <h3 class="input-group-title">${t('secRefEP')}</h3>
        ${txtField('ref', zh ? '參考編號' : 'Reference', d.ref)}
        <div class="field-row">
          ${numField('phi_deg', zh ? '有效內摩擦角 φ\' (°)' : 'Soil φ\' (°)', d.phi_deg, 1, 15, 45)}
          ${numField('c_kPa', zh ? '有效黏聚力 c\' (kPa)' : 'Soil c\' (kPa)', d.c_kPa, 1, 0, 50)}
        </div>
        <div class="field-row">
          ${numField('gamma_kN3', zh ? '土體重度 γ (kN/m³)' : 'γ_bulk (kN/m³)', d.gamma_kN3, 0.5, 14, 24)}
          ${numField('gammaSat_kN3', zh ? '飽和重度 γ_sat (kN/m³)' : 'γ_sat (kN/m³)', d.gammaSat_kN3, 0.5, 16, 25)}
        </div>
        <div class="field-row">
          ${numField('beta_deg', zh ? '回填坡角 β (°)' : 'Backfill β (°)', d.beta_deg, 1, 0, 35)}
          ${numField('alpha_deg', zh ? '牆背傾角 α (°)' : 'Wall Tilt α (°)', d.alpha_deg, 1, -15, 25)}
        </div>
        <div class="field-row">
          ${numField('deltaRatio', zh ? '牆背摩擦比 δ / φ\'' : 'δ / φ\' Ratio', d.deltaRatio, 0.05, 0, 1.0)}
          ${numField('ocr', zh ? '超固結比 OCR (計 K0)' : 'OCR (for K0)', d.ocr, 0.2, 1.0, 6.0)}
        </div>
        <div class="field-row">
          ${numField('H_m', zh ? '牆高 H (m)' : 'Wall H (m)', d.H_m, 0.2, 1, 12)}
          ${numField('Hw_m', zh ? '地下水位 Hw (m)' : 'Water Hw (m)', d.Hw_m, 0.2, 0, 10)}
        </div>
        <div class="field-row">
          ${numField('qSurcharge_kPa', zh ? '地表超載 q (kPa)' : 'Surcharge q (kPa)', d.qSurcharge_kPa, 1, 0, 80)}
          ${numField('gammaM', zh ? '材料係數 γm (表 7)' : 'Table 7 γm', d.gammaM, 0.05, 1.0, 1.5)}
        </div>
      </div>

      <div class="input-group-card">
        <h3 class="input-group-title">${t('secRefBear')}</h3>
        <div class="field-row">
          ${numField('B_m', zh ? '基礎寬度 B (m)' : 'Base Width B (m)', d.B_m, 0.1, 0.5, 10)}
          ${numField('L_m', zh ? '基礎長度 L (m)' : 'Base Length L (m)', d.L_m, 1, 0.5, 100)}
        </div>
        <div class="field-row">
          ${numField('Df_m', zh ? '基礎埋深 Df (m)' : 'Embedment Df (m)', d.Df_m, 0.1, 0, 5)}
          ${numField('eB_m', zh ? '偏心距 eB (m)' : 'Eccentricity eB (m)', d.eB_m, 0.05, 0, 3)}
        </div>
        <div class="field-row">
          ${numField('V_kN', zh ? '每米豎向力 V (kN/m)' : 'Vertical V (kN/m)', d.V_kN, 10, 10, 3000)}
          ${numField('H_load_kN', zh ? '每米水平力 H (kN/m)' : 'Horizontal H (kN/m)', d.H_load_kN, 5, 0, 1500)}
        </div>
        <div class="field-row">
          ${numField('groundSlope_deg', zh ? '前坡角 ω_g (°)' : 'Front Slope ω_g (°)', d.groundSlope_deg, 1, 0, 30)}
          ${numField('baseTilt_deg', zh ? '基底傾角 α_b (°)' : 'Base Tilt α_b (°)', d.baseTilt_deg, 1, 0, 20)}
        </div>
      </div>
    `;
  }

  $('sidebarPanel').innerHTML = html;

  $('sidebarPanel').querySelectorAll('[data-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.preset);
      state[mod] = { ...PRESETS[mod][idx].data };
      buildSidebar();
      renderResults();
    });
  });

  $('sidebarPanel').querySelectorAll('input, select').forEach(el => {
    const handler = () => {
      const k = el.dataset.key;
      if (!k) return;
      if (el.type === 'checkbox') state[mod][k] = el.checked;
      else if (el.type === 'number') {
        const num = el.value.trim() === '' ? NaN : parseFloat(el.value);
        state[mod][k] = num;
      } else {
        const num = Number(el.value);
        state[mod][k] = (el.tagName === 'SELECT' && !Number.isNaN(num) && el.value !== '') ? num : el.value;
      }
      renderResults();
    };
    el.addEventListener('input', handler);
    el.addEventListener('change', handler);
  });
}

// ==================== RESULTS RENDERING ====================
function renderBanner(title, res, kpis) {
  const pass = res.summary.pass;
  const maxUR = res.summary.maxUR;
  $('statusBannerWrap').innerHTML = `
    <div class="status-banner ${pass ? 'pass' : 'fail'}">
      <div class="status-left">
        <div class="status-pill">${pass ? t('statusPass') : t('statusFail')}</div>
        <div class="status-meta">
          <div class="status-title">${title}</div>
          <div class="status-sub">${t('governingCheck')}: <strong>${res.summary.governingCheck}</strong>${res.surchargeWarn ? ' &nbsp;·&nbsp; <span style="color:#b45309;font-weight:700;">⚠ q &lt; 10 kPa (Geoguide 1 Cl. 5.5 min)</span>' : ''}</div>
          <div class="status-sub" style="font-size:11px;color:#475569;margin-top:3px;">${t('acceptanceBasis')}</div>
        </div>
      </div>
      <div class="status-kpis">
        <div class="kpi"><div class="kpi-label">${t('maxUr')}</div><div class="kpi-val ${urClass(maxUR)}">${maxUR.toFixed(3)}</div></div>
        ${kpis.map(([kl, kv]) => `<div class="kpi"><div class="kpi-label">${kl}</div><div class="kpi-val">${kv}</div></div>`).join('')}
      </div>
    </div>
  `;
}

function renderInvalidView(d, res) {
  const zh = state.lang === 'zh';
  $('statusBannerWrap').innerHTML = `
    <div class="status-banner fail">
      <div class="status-left">
        <div class="status-pill">${t('statusInvalid')}</div>
        <div class="status-meta">
          <div class="status-title">${d.ref || state.activeModule.toUpperCase()} — ${zh ? '輸入幾何或土體參數無效' : 'Invalid Geometry or Geotechnical Inputs'}</div>
          <div class="status-sub">${zh ? '系統已阻止計算並拒絕輸出 PASS，請修正以下錯誤：' : 'Calculation halted — correct the invalid inputs below:'}</div>
        </div>
      </div>
      <div class="status-kpis">
        <div class="kpi"><div class="kpi-label">${t('maxUr')}</div><div class="kpi-val fail">ERR</div></div>
      </div>
    </div>
  `;
  $('overviewGrid').innerHTML = '';
  $('checksGrid').innerHTML = `
    <div class="check-card full-span fail-card">
      <div class="check-top"><div class="check-title-wrap"><h3>${zh ? '輸入檢核錯誤清單' : 'Input Validation Errors'}</h3><div class="check-clause">${zh ? '不會自動改寫無效幾何尺寸' : 'Invalid geometry is rejected instead of silently clamped'}</div></div>${badgeHtml(false)}</div>
      <ul style="margin:6px 0 0 18px;padding:0;color:#991b1b;font-weight:600;line-height:1.7;">
        ${res.validationErrors.map(err => `<li>${err}</li>`).join('')}
      </ul>
    </div>
  `;
}

function runCurrentEngine() {
  const mod = state.activeModule;
  const d = state[mod];
  switch (mod) {
    case 'cantilever': return checkCantileverWallGG1(d);
    case 'gravity':    return checkGravityWallGG1(d);
    case 'gabion':     return checkGabionWallGG1(d);
    case 'reference':  return checkGeotechReferenceGG1(d);
  }
}

function renderResults() {
  const mod = state.activeModule;
  const d = state[mod];
  const res = runCurrentEngine();
  $('printMeta').innerHTML = `Ref: <strong>${d.ref}</strong><br/>Date: ${getLocalDateStr()} · Module: ${mod.toUpperCase()}`;

  const exportBtn = $('btnExportExcel');
  if (exportBtn) exportBtn.disabled = Boolean(res.invalid);
  const printBtn = $('btnPrint');
  if (printBtn) printBtn.disabled = Boolean(res.invalid);

  if (res.invalid) {
    renderInvalidView(d, res);
    return;
  }

  if (mod === 'cantilever') renderCantileverView(d, res);
  else if (mod === 'gravity') renderGravityView(d, res);
  else if (mod === 'gabion') renderGabionView(d, res);
  else renderReferenceView(d, res);
}

function renderCantileverView(d, res) {
  const g = res.geometry, u = res.uls, sls = res.sls, lp = res.lumped, st = res.structural, fs = res.formulaSheets;
  renderBanner(
    `${d.ref} — H=${g.H_m}m × B=${g.B_m}m (${d.epMethod.toUpperCase()}, γm=${d.gammaM})`,
    res,
    [['ULS Slide / OT', `${u.urSlide} / ${u.urOverturn}`], ['ULS Bearing', `${u.urBearing}`], ['Ref. FOS (Non-gov)', `${lp.fosSlide} / ${lp.fosOverturn} / ${lp.fosBearing}`]]
  );

  const summaryBoxes = [
    ['Factored φ\'_bf', `${u.backSoil.phiF_deg}°`, `γm=${d.gammaM}`],
    ['Active Ka / Kah', `${u.epActive.Ka}`, `Kah=${u.epActive.Kah}`],
    ['ULS Driving H_d', u.H_drive, 'kN/m'],
    ['ULS Slide UR', u.urSlide, `Ref FOS ${lp.fosSlide}`],
    ['ULS Overturn UR', u.urOverturn, `Ref FOS ${lp.fosOverturn}`],
    ['ULS Bearing q_d/q_ult', `${u.qUniform_kPa}/${u.vesic.qUlt_kPa}`, 'kPa'],
    ['SLS Toe / Heel', `${sls.qToe_kPa} / ${sls.qHeel_kPa}`, `e=${sls.ecc_m}m`],
    ['Stem Steel (CoP 13)', `${st.stem.AsDesign}/${st.stem.AsProv}`, 'mm²/m'],
    ['Heel / Toe UR', `${Math.max(st.heel.urFlex, st.heel.urShear).toFixed(2)} / ${Math.max(st.toe.urFlex, st.toe.urShear).toFixed(2)}`, 'CoP 2013']
  ];

  $('overviewGrid').innerHTML = `
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('cadTitle')}</h2><span class="clause-tag">B=${g.B_m}m · H=${g.H_m}m</span></div>
      ${renderCantileverSVG(d, res)}
    </div>
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('summaryTitle')}</h2><span class="clause-tag">Geoguide 1 + CoP 2013</span></div>
      <div class="props-grid">
        ${summaryBoxes.map(([k, v, uTxt]) => `<div class="prop-box"><div class="prop-name">${k}</div><div class="prop-val">${v} <span class="prop-unit">${uTxt}</span></div></div>`).join('')}
      </div>
    </div>
  `;

  $('checksGrid').innerHTML = `
    <div class="check-card full-span ${u.urSlide <= 1 ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>1. ULS Sliding Stability (Geoguide 1 Tables 6–7 &amp; Cl. 9.3.1)</h3><div class="check-clause">H_d = P_ah,d + P_w ≤ R_slide,d = V_d·tan(δ_bf)${d.includePassive ? ' + 0.5·P_p' : ''} (Geoguide 1 Cl. 9.3.1: base adhesion c_b = 0)</div></div>${badgeHtml(u.urSlide <= 1)}</div>
      ${urBarHtml(u.urSlide)}
      <table class="calc-table">
        <tr><td>ULS Driving Force H_d (Pah=${u.active.Pah_kN} + Pw=${u.active.Pw_kN})</td><td><strong>${u.H_drive} kN/m</strong></td></tr>
        <tr><td>ULS Sliding Resistance R_slide,d (V_d=${u.V_net}, tan δ_bf=${u.tanDeltaBaseF}${u.Pp_mob > 0 ? `, Pp=${u.Pp_mob}` : ''})</td><td><strong>${u.R_slide} kN/m</strong> (UR = ${u.urSlide}; Ref. Lumped FOS = ${lp.fosSlide}, non-governing)</td></tr>
      </table>
      ${formulaBlockHtml(fs.earthPressure.concat(fs.sliding))}
    </div>

    <div class="check-card full-span ${u.urOverturn <= 1 && sls.passEcc ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>2. ULS Overturning &amp; SLS Middle-Third Eccentricity</h3><div class="check-clause">Geoguide 1 Ch. 4 &amp; Ch. 9 (About Front Toe x = 0; SLS |e| ≤ B/6)</div></div>${badgeHtml(u.urOverturn <= 1 && sls.passEcc)}</div>
      ${urBarHtml(Math.max(u.urOverturn, sls.urEcc))}
      <table class="calc-table">
        <tr><td>ULS Overturning M_ot,d vs Restoring M_res,d</td><td>${u.M_ot} / <strong>${u.M_res} kNm/m</strong> (UR = ${u.urOverturn}; Ref. Lumped FOS = ${lp.fosOverturn}, non-governing)</td></tr>
        <tr><td>SLS Eccentricity e_SLS vs B/6 &amp; Edge Pressures</td><td><strong>${sls.ecc_m} m</strong> vs ${sls.eccLim_m} m (UR = ${sls.urEcc}; Toe=${sls.qToe_kPa}, Heel=${sls.qHeel_kPa} kPa)</td></tr>
      </table>
      ${formulaBlockHtml(fs.overturning)}
    </div>

    <div class="check-card full-span ${u.urBearing <= 1 ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>3. ULS Vesić (1975) Bearing Capacity (Geoguide 1 Ch. 9 &amp; Fig. A2)</h3><div class="check-clause">Effective Width B' = B − 2|e_d| = ${u.Bprime_m} m; Factored φ'_ff = ${u.foundSoil.phiF_deg}°, c'_ff = ${u.foundSoil.cF_kPa} kPa</div></div>${badgeHtml(u.urBearing <= 1)}</div>
      ${urBarHtml(u.urBearing)}
      <table class="calc-table">
        <tr><td>Vesić Factors (Nc / Nq / Nγ) &amp; Inclination (ic / iq / iγ)</td><td>${u.vesic.Nc} / ${u.vesic.Nq} / ${u.vesic.Ngamma} &nbsp;·&nbsp; ${u.vesic.ic} / ${u.vesic.iq} / ${u.vesic.igamma}</td></tr>
        <tr><td>ULS Applied q_d = V_d/B' vs Factored q_ult,f</td><td><strong>${u.qUniform_kPa} kPa</strong> vs <strong>${u.vesic.qUlt_kPa} kPa</strong> (UR = ${u.urBearing}; Ref. Lumped FOS = ${lp.fosBearing}, non-governing)</td></tr>
      </table>
      ${formulaBlockHtml(fs.bearing)}
    </div>

    <div class="check-card full-span ${st.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>4. Structural RC Design — Stem, Toe &amp; Heel (HKBD CoP Concrete 2013)</h3><div class="check-clause">C${d.fcu} / Grade ${d.fy}, Cover = ${d.cover_mm} mm; ULS Load Factors 1.4·Earth/Water + 1.6·Surcharge</div></div>${badgeHtml(st.pass)}</div>
      ${urBarHtml(st.ur)}
      <table class="calc-table">
        <tr><td><strong>Wall Stem (h=${Math.round(g.tBot_m * 1000)}mm, T${d.stemDia}-${d.stemSpacing})</strong></td><td>M=${st.stem.M_uls} kNm/m, V=${st.stem.V_uls} kN/m · As=${st.stem.AsDesign}/${st.stem.AsProv} (UR=${st.stem.urFlex}) · v=${st.stem.v_MPa}/${st.stem.vc_MPa} (UR=${st.stem.urShear})</td></tr>
        <tr><td><strong>Toe Slab (h=${Math.round(g.tBase_m * 1000)}mm, T${d.toeDia}-${d.toeSpacing})</strong></td><td>M=${st.toe.M_uls} kNm/m, V=${st.toe.V_uls} kN/m · As=${st.toe.AsDesign}/${st.toe.AsProv} (UR=${st.toe.urFlex}) · v=${st.toe.v_MPa}/${st.toe.vc_MPa} (UR=${st.toe.urShear})</td></tr>
        <tr><td><strong>Heel Slab (h=${Math.round(g.tBase_m * 1000)}mm, T${d.heelDia}-${d.heelSpacing})</strong></td><td>M=${st.heel.M_uls} kNm/m, V=${st.heel.V_uls} kN/m · As=${st.heel.AsDesign}/${st.heel.AsProv} (UR=${st.heel.urFlex}) · v=${st.heel.v_MPa}/${st.heel.vc_MPa} (UR=${st.heel.urShear})</td></tr>
      </table>
      ${formulaBlockHtml(fs.structural)}
    </div>
  `;
}

function renderGravityView(d, res) {
  const g = res.geometry, u = res.uls, sls = res.sls, lp = res.lumped, fs = res.formulaSheets;
  renderBanner(
    `${d.ref} — Mass Gravity H=${g.H_m}m × B=${g.B_m}m (α=${g.alphaBack_deg}°, Tilt=${g.baseTilt_deg}°)`,
    res,
    [['ULS Slide / OT', `${u.urSlide} / ${u.urOverturn}`], ['ULS Bearing', `${u.urBearing}`], ['Ref. FOS (Non-gov)', `${lp.fosSlide} / ${lp.fosOverturn} / ${lp.fosBearing}`]]
  );

  const summaryBoxes = [
    ['Wall Weight W', res.weights.W_wall, 'kN/m'],
    ['Rear Angle α / δ_f', `${g.alphaBack_deg}° / ${u.deltaWallF}°`, 'Ch. 6'],
    ['Active Ka / Kah', `${u.epActive.Ka}`, `Kah=${u.epActive.Kah}`],
    ['ULS Slide UR', u.urSlide, `Ref FOS ${lp.fosSlide}`],
    ['ULS Overturn UR', u.urOverturn, `Ref FOS ${lp.fosOverturn}`],
    ['ULS Bearing q_d/q_ult', `${u.qUniform_kPa}/${u.vesic.qUlt_kPa}`, 'kPa'],
    ['SLS Ecc. e / B/6', `${sls.ecc_m}/${sls.eccLim_m}`, 'No Tension'],
    ['SLS Toe / Heel', `${sls.qToe_kPa} / ${sls.qHeel_kPa}`, 'kPa'],
    ['Body Stress UR', res.bodyStress.ur, `C${d.fcu}`]
  ];

  $('overviewGrid').innerHTML = `
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('cadTitle')}</h2><span class="clause-tag">B=${g.B_m}m · α=${g.alphaBack_deg}°</span></div>
      ${renderGravitySVG(d, res)}
    </div>
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('summaryTitle')}</h2><span class="clause-tag">Geoguide 1 Ch. 9</span></div>
      <div class="props-grid">
        ${summaryBoxes.map(([k, v, uTxt]) => `<div class="prop-box"><div class="prop-name">${k}</div><div class="prop-val">${v} <span class="prop-unit">${uTxt}</span></div></div>`).join('')}
      </div>
    </div>
  `;

  $('checksGrid').innerHTML = `
    <div class="check-card full-span ${u.urSlide <= 1 ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>1. ULS Sliding Stability along Base (Tilt = ${g.baseTilt_deg}°, Cl. 9.3.1 c_b = 0)</h3><div class="check-clause">Geoguide 1 Tables 6–7 &amp; Cl. 9.3.1 — T_base ≤ N_base·tan(δ_bf) (base adhesion c_b = 0)</div></div>${badgeHtml(u.urSlide <= 1)}</div>
      ${urBarHtml(u.urSlide)}
      <table class="calc-table">
        <tr><td>Tangential Sliding T_base vs Normal N_base</td><td>T = <strong>${u.T_base} kN/m</strong>, N = ${u.N_base} kN/m</td></tr>
        <tr><td>ULS Resistance R_slide,d &amp; Ref. FOS</td><td><strong>${u.R_slide} kN/m</strong> (UR = ${u.urSlide}; Ref. Lumped FOS = ${lp.fosSlide}, non-governing)</td></tr>
      </table>
      ${formulaBlockHtml(fs.earthPressure.concat(fs.sliding))}
    </div>

    <div class="check-card full-span ${u.urOverturn <= 1 && sls.passEcc ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>2. ULS Overturning &amp; SLS Middle-Third No-Tension Check</h3><div class="check-clause">Mass concrete gravity walls must maintain |e_SLS| ≤ B/6 (Zero Base Tension)</div></div>${badgeHtml(u.urOverturn <= 1 && sls.passEcc)}</div>
      ${urBarHtml(Math.max(u.urOverturn, sls.urEcc))}
      <table class="calc-table">
        <tr><td>ULS Overturning M_ot vs Restoring M_res</td><td>${u.M_ot} / <strong>${u.M_res} kNm/m</strong> (UR = ${u.urOverturn}; Ref. Lumped FOS = ${lp.fosOverturn}, non-governing)</td></tr>
        <tr><td>SLS Eccentricity e_SLS vs B/6 &amp; Edge Pressures</td><td><strong>${sls.ecc_m} m</strong> vs ${sls.eccLim_m} m (UR = ${sls.urEcc}; Toe=${sls.qToe_kPa}, Heel=${sls.qHeel_kPa} kPa)</td></tr>
      </table>
      ${formulaBlockHtml(fs.overturning)}
    </div>

    <div class="check-card full-span ${u.urBearing <= 1 ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>3. ULS Vesić Bearing Capacity (incl. Base Tilt &amp; Ground Slope)</h3><div class="check-clause">Geoguide 1 Ch. 9 — B' = ${u.Bprime_m} m, iq = ${u.vesic.iq}, tq = ${u.vesic.tq}, gq = ${u.vesic.gq}</div></div>${badgeHtml(u.urBearing <= 1)}</div>
      ${urBarHtml(u.urBearing)}
      <table class="calc-table">
        <tr><td>ULS Design Pressure q_d vs Factored q_ult,f</td><td><strong>${u.qUniform_kPa} kPa</strong> vs <strong>${u.vesic.qUlt_kPa} kPa</strong> (UR = ${u.urBearing}; Ref. Lumped FOS = ${lp.fosBearing}, non-governing)</td></tr>
        <tr><td>Mass Concrete Base Compression σ_max vs 0.25·fcu</td><td>${res.bodyStress.sigmaMax_kPa} kPa vs ${res.bodyStress.sigmaAllow_kPa} kPa (UR = ${res.bodyStress.ur})</td></tr>
      </table>
      ${formulaBlockHtml(fs.bearing)}
    </div>
  `;
}

function renderGabionView(d, res) {
  const g = res.geometry, u = res.uls, sls = res.sls, lp = res.lumped, intR = res.internal, fs = res.formulaSheets;
  renderBanner(
    `${d.ref} — ${g.nTiers}-Tier Gabion H=${g.H_m}m × B=${g.B_m}m (Tilt=${g.baseTilt_deg}°)`,
    res,
    [['Ext Slide / Bear', `${u.urSlide} / ${u.urBearing}`], ['Internal Max UR', `${intR.maxUR}`], ['Ref. FOS (Non-gov)', `${lp.fosSlide} / ${lp.fosOverturn} / ${lp.fosBearing}`]]
  );

  const summaryBoxes = [
    ['Total Gabion W', res.weights.W_total, 'kN/m'],
    ['Active Kah / Kav', `${u.epActive.Kah} / ${u.epActive.Kav}`, 'Coulomb'],
    ['Ext. Slide UR', u.urSlide, `Ref FOS ${lp.fosSlide}`],
    ['Ext. Overturn UR', u.urOverturn, `Ref FOS ${lp.fosOverturn}`],
    ['Ext. Bearing UR', u.urBearing, `Ref FOS ${lp.fosBearing}`],
    ['Base q_d / q_ult,f', `${u.qUniform_kPa}/${u.vesic.qUlt_kPa}`, 'kPa'],
    ['SLS Toe / Heel', `${sls.qToe_kPa} / ${sls.qHeel_kPa}`, `e=${sls.ecc_m}m`],
    ['Internal Joint UR', intR.maxUR, 'Cl. 9.5'],
    ['Joint φ_g / c_g', `${d.phiGabion_deg}° / ${d.cGabion_kPa}`, 'kPa']
  ];

  $('overviewGrid').innerHTML = `
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('cadTitle')}</h2><span class="clause-tag">${g.nTiers} Tiers · ${g.stepFace}</span></div>
      ${renderGabionSVG(d, res)}
    </div>
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('summaryTitle')}</h2><span class="clause-tag">Geoguide 1 Cl. 9.5</span></div>
      <div class="props-grid">
        ${summaryBoxes.map(([k, v, uTxt]) => `<div class="prop-box"><div class="prop-name">${k}</div><div class="prop-val">${v} <span class="prop-unit">${uTxt}</span></div></div>`).join('')}
      </div>
    </div>
  `;

  $('checksGrid').innerHTML = `
    <div class="check-card full-span ${u.urSlide <= 1 && u.urOverturn <= 1 && u.urBearing <= 1 && sls.passEcc ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>1. External Stability (Sliding Cl. 9.3.1 c_b=0, Overturning, Vesić Bearing &amp; Middle-Third)</h3><div class="check-clause">Geoguide 1 Tables 6–7 — Base Tilt = ${g.baseTilt_deg}°, Full Hydrostatic Uplift if Hw &gt; 0</div></div>${badgeHtml(u.urSlide <= 1 && u.urOverturn <= 1 && u.urBearing <= 1 && sls.passEcc)}</div>
      ${urBarHtml(Math.max(u.urSlide, u.urOverturn, u.urBearing, sls.urEcc))}
      <table class="calc-table">
        <tr><td>ULS Sliding (T_base / R_slide,d)</td><td>${u.T_base} / <strong>${u.R_slide} kN/m</strong> (UR = ${u.urSlide}; Ref. Lumped FOS = ${lp.fosSlide}, non-governing)</td></tr>
        <tr><td>ULS Overturning &amp; SLS Edge Pressures</td><td>${u.M_ot} / ${u.M_res} kNm/m (UR = ${u.urOverturn}, Ref. FOS = ${lp.fosOverturn}); e_SLS = ${sls.ecc_m}/${sls.eccLim_m} m (Toe=${sls.qToe_kPa}, Heel=${sls.qHeel_kPa} kPa)</td></tr>
        <tr><td>ULS Vesić Bearing (q_d / q_ult,f)</td><td><strong>${u.qUniform_kPa}</strong> / <strong>${u.vesic.qUlt_kPa} kPa</strong> (B'=${u.Bprime_m} m, UR = ${u.urBearing}; Ref. Lumped FOS = ${lp.fosBearing}, non-governing)</td></tr>
      </table>
      ${formulaBlockHtml(fs.earthPressure.concat(fs.external))}
    </div>

    <div class="check-card full-span ${intR.pass ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>2. Internal Inter-Tier Joint Stability Schedule (Geoguide 1 Cl. 9.5)</h3><div class="check-clause">Factored Joint tan(φ_g)/γm = ${intR.tanPhiGabF}, Wire-Mesh c_g/γm = ${intR.cGabF} kPa</div></div>${badgeHtml(intR.pass)}</div>
      ${urBarHtml(intR.maxUR)}
      <table class="calc-table">
        <tr><td><strong>Joint Interface</strong></td><td><strong>Width / H_above · Sliding UR (T / R) · Eccentricity UR (e / w/6)</strong></td></tr>
        ${intR.joints.map(j => `
          <tr>
            <td><strong>${j.jointLabel}</strong> (y=${j.yJoint}m)</td>
            <td>w=${j.wJoint}m, H=${j.H_above}m · Slide: ${j.T_j}/${j.R_slideJ} (<strong>UR=${j.urSlideJ}</strong>) · Ecc: ${j.eccJ}/${j.eccLimJ}m (<strong>UR=${j.urEccJ}</strong>) ${j.pass ? '✓' : '✗'}</td>
          </tr>
        `).join('')}
      </table>
      ${formulaBlockHtml(fs.internal)}
    </div>
  `;
}

function renderReferenceView(d, res) {
  const ep = res.earthPressure, br = res.bearing, fs = res.formulaSheets;
  renderBanner(
    `${d.ref} — Ch. 6 Earth Pressure &amp; Ch. 9 Vesić Bearing Reference`,
    res,
    [['Factored φ\'_f', `${res.soil.soilF.phiF_deg}°`], ['Ka / Kp (CK)', `${ep.ckA_f.Ka} / ${ep.ckP_f.Kp}`], ['q_ult,f (Vesić)', `${br.vesicF.qUlt_kPa} kPa`]]
  );

  const summaryBoxes = [
    ['Factored φ\'_f / c\'_f', `${res.soil.soilF.phiF_deg}° / ${res.soil.soilF.cF_kPa}`, `γm=${d.gammaM}`],
    ['Ka (Rankine / Coul / CK)', `${ep.rankineA_f.Ka}`, `CK=${ep.ckA_f.Ka}`],
    ['Kp (Rankine / Coul / CK)', `${ep.ckP_f.Kp}`, `Coul=${ep.coulombP_f.Kp}`],
    ['At-Rest K0 (Char)', ep.K0_char, `OCR=${d.ocr}`],
    ['Tension Crack z_c', ep.thrustF.zc_m, 'm'],
    ['Active Pah / Pw', `${ep.thrustF.Pah_kN} / ${ep.thrustF.Pw_kN}`, 'kN/m'],
    ['Vesić Nc / Nq / Nγ', `${br.vesicF.Nc} / ${br.vesicF.Nq}`, `Nγ=${br.vesicF.Ngamma}`],
    ['Bearing q_d / q_ult,f', `${br.qApplied_kPa} / ${br.vesicF.qUlt_kPa}`, 'kPa'],
    ['Ref. Lumped FOS', br.fosBearing, 'Non-governing']
  ];

  $('overviewGrid').innerHTML = `
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('cadTitle')}</h2><span class="clause-tag">Ch. 6 &amp; Ch. 9</span></div>
      ${renderReferenceSVG(d, res)}
    </div>
    <div class="card">
      <div class="card-header"><h2 class="card-title">${t('summaryTitle')}</h2><span class="clause-tag">Geoguide 1 Reference</span></div>
      <div class="props-grid">
        ${summaryBoxes.map(([k, v, uTxt]) => `<div class="prop-box"><div class="prop-name">${k}</div><div class="prop-val">${v} <span class="prop-unit">${uTxt}</span></div></div>`).join('')}
      </div>
    </div>
  `;

  $('checksGrid').innerHTML = `
    <div class="check-card full-span">
      <div class="check-top"><div class="check-title-wrap"><h3>1. Geoguide 1 Chapter 6 — Earth Pressure Theory Comparison</h3><div class="check-clause">Factored φ'_f = ${res.soil.soilF.phiF_deg}°, δ_f = ${res.soil.deltaFact}°, β = ${d.beta_deg}°, α = ${d.alpha_deg}°</div></div><span class="badge badge-info">Ch. 6</span></div>
      <table class="calc-table">
        <tr><td><strong>Rankine (δ = 0)</strong></td><td>Factored: Ka=${ep.rankineA_f.Ka} (Kah=${ep.rankineA_f.Kah}), Kp=${ep.rankineP_f.Kp} &nbsp;|&nbsp; Char: Ka=${ep.rankineA_c.Ka}</td></tr>
        <tr><td><strong>Coulomb (Planar Wedge)</strong></td><td>Factored: Ka=${ep.coulombA_f.Ka} (Kah=${ep.coulombA_f.Kah}, Kav=${ep.coulombA_f.Kav}), Kp=${ep.coulombP_f.Kp} (⚠ high at large δ)</td></tr>
        <tr><td><strong>Caquot–Kerisel (Log-Spiral)</strong></td><td>Factored: <strong>Ka=${ep.ckA_f.Ka}</strong> (Kah=${ep.ckA_f.Kah}), <strong>Kp=${ep.ckP_f.Kp}</strong> (Safe log-spiral!) &nbsp;|&nbsp; Char: Ka=${ep.ckA_c.Ka}, Kp=${ep.ckP_c.Kp}</td></tr>
        <tr><td><strong>At-Rest K0 &amp; Thrust</strong></td><td>K0(char)=${ep.K0_char}, K0(fact)=${ep.K0_fact} &nbsp;|&nbsp; Pah=${ep.thrustF.Pah_kN} kN/m (y=${ep.thrustF.yPa_m}m), Pw=${ep.thrustF.Pw_kN} kN/m, z_c=${ep.thrustF.zc_m}m</td></tr>
      </table>
      ${formulaBlockHtml(fs.earthPressure)}
    </div>

    <div class="check-card full-span ${br.passBearing && br.passEcc ? '' : 'fail-card'}">
      <div class="check-top"><div class="check-title-wrap"><h3>2. Geoguide 1 Chapter 9 / Fig. A2 — Vesić (1975) Bearing Capacity</h3><div class="check-clause">Effective Width B' = ${br.Bprime_m} m (L' = ${br.isStrip ? 'Strip' : `${br.Lprime_m} m`}), Overburden q'0 = ${br.qOverburden} kPa</div></div>${badgeHtml(br.passBearing && br.passEcc)}</div>
      ${urBarHtml(Math.max(br.urBearing, br.urEcc))}
      <table class="calc-table">
        <tr><td>Bearing Factors (Nc / Nq / Nγ) &amp; Shape (sc / sq / sγ)</td><td>${br.vesicF.Nc} / ${br.vesicF.Nq} / ${br.vesicF.Ngamma} &nbsp;·&nbsp; ${br.vesicF.sc} / ${br.vesicF.sq} / ${br.vesicF.sgamma}</td></tr>
        <tr><td>Inclination (ic/iq/iγ) · Ground Slope (gc/gq/gγ) · Tilt (tc/tq/tγ)</td><td>${br.vesicF.ic}/${br.vesicF.iq}/${br.vesicF.igamma} · ${br.vesicF.gc}/${br.vesicF.gq}/${br.vesicF.ggamma} · ${br.vesicF.tc}/${br.vesicF.tq}/${br.vesicF.tgamma}</td></tr>
        <tr><td>3-Term Breakdown (c-term + q-term + γ-term)</td><td>${br.vesicF.termC} + ${br.vesicF.termQ} + ${br.vesicF.termG} = <strong>${br.vesicF.qUlt_kPa} kPa</strong></td></tr>
        <tr><td>Applied q_d vs Factored q_ult,f &amp; Ref. FOS</td><td><strong>${br.qApplied_kPa} kPa</strong> vs <strong>${br.vesicF.qUlt_kPa} kPa</strong> (UR = ${br.urBearing}; Ref. Unfactored q_ult = ${br.vesicC.qUlt_kPa} kPa, Ref. FOS = ${br.fosBearing}, non-governing)</td></tr>
      </table>
      ${formulaBlockHtml(fs.bearing)}
    </div>
  `;
}

// ==================== TOPBAR NAVIGATION & INIT ====================
function applyI18n() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });
  $('btnLang').textContent = state.lang === 'en' ? '繁體中文' : 'English';
}

document.querySelectorAll('.nav-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.nav-tab').forEach(b => b.classList.remove('active'));
    tab.classList.add('active');
    state.activeModule = tab.dataset.module;
    buildSidebar();
    renderResults();
  });
});

$('btnLang').addEventListener('click', () => {
  state.lang = state.lang === 'en' ? 'zh' : 'en';
  applyI18n();
  buildSidebar();
  renderResults();
});

$('btnExportExcel').addEventListener('click', () => {
  const mod = state.activeModule;
  const d = state[mod];
  const res = runCurrentEngine();
  if (res.invalid) return;
  exportGeoguide1CalcToExcel(mod, d, res, state.lang);
});

$('btnPrint').addEventListener('click', () => {
  const mod = state.activeModule;
  const d = state[mod];
  const res = runCurrentEngine();
  if (res.invalid) return;
  const isZh = state.lang === 'zh';
  const modNames = isZh
    ? { cantilever: '懸臂式混凝土擋土牆', gravity: '重力式擋土牆', gabion: '階梯式石籠擋土牆', reference: '土壓力與承載力參考' }
    : { cantilever: 'RC Cantilever Wall', gravity: 'Mass Gravity Wall', gabion: 'Stepped Gabion Wall', reference: 'Ka/Kp & Bearing Reference' };
  exportActiveCalcToPdf({
    lang: state.lang,
    filePrefix: 'Geoguide_1',
    codeShort: 'HK GEO Geoguide 1',
    codeTitle: isZh ? '香港土力工程處 Geoguide 1 擋土牆設計計算書' : 'HK GEO GEOGUIDE 1 - RETAINING WALL DESIGN CALCULATION SHEET',
    codeSubtitle: isZh ? '《擋土牆設計指南》(第二版, 土木工程拓展署) — 表 6–7 分項係數、Vesic 承載力及 CoP 2013' : 'Guide to Retaining Wall Design (2nd Ed., CEDD HK) - Partial Factors (Tables 6-7), Vesic Bearing & CoP 2013',
    footerText: isZh ? '香港土力工程處 Geoguide 1 (第二版) 擋土牆設計計算書' : 'HK GEO Geoguide 1 (2nd Ed.) - Retaining Wall Calculation Sheet',
    accentHex: '#0F766E',
    moduleKey: mod,
    moduleLabel: modNames[mod] || mod,
    projectRef: d.ref || 'RW-1'
  });
});

applyI18n();
buildSidebar();
renderResults();
