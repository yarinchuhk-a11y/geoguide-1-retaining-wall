// Parametric Geotechnical CAD SVG Drawings for HK GEO Geoguide 1 Retaining Walls
// Covers: RC Cantilever Wall, Mass Concrete Gravity Wall, Multi-Tier Gabion Wall & Reference Diagram

import { DEG2RAD } from './geoCore.js';

const GEO_DEFS = `
  <defs>
    <linearGradient id="rcFill" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#E2E8F0"/>
      <stop offset="100%" stop-color="#CBD5E1"/>
    </linearGradient>
    <linearGradient id="rcFail" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FEF2F2"/>
      <stop offset="100%" stop-color="#FECACA"/>
    </linearGradient>
    <pattern id="soilHatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
      <line x1="0" y1="0" x2="0" y2="14" stroke="#D6C7B2" stroke-width="1.1"/>
    </pattern>
    <pattern id="gabionMesh" width="11" height="11" patternUnits="userSpaceOnUse">
      <path d="M 0 5.5 L 5.5 0 L 11 5.5 L 5.5 11 Z" fill="none" stroke="#64748B" stroke-width="0.75" opacity="0.55"/>
    </pattern>
    <pattern id="draftGrid" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E2E8F0" stroke-width="0.65"/>
    </pattern>
    <marker id="arrDark" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
      <path d="M 0 0 L 6 3 L 0 6 Z" fill="#0F172A"/>
    </marker>
    <marker id="arrOrange" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
      <path d="M 0 0 L 7 3.5 L 0 7 Z" fill="#C2410C"/>
    </marker>
    <marker id="arrBlue" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
      <path d="M 0 0 L 7 3.5 L 0 7 Z" fill="#0284C7"/>
    </marker>
  </defs>
`;

function f1(n) {
  const v = Number(n);
  return Number.isFinite(v) ? v.toFixed(1) : '0.0';
}

// Helper: draw base bearing pressure trapezoid cleanly underneath base [xL..xR] at yBase
// Left edge = Toe (x=0), Right edge = Heel (x=B). Heights and (qmax)/(qmin) tags strictly match actual magnitudes!
function drawBearingTrapezoid(xL, xR, yBase, qToe, qHeel, B_m, Bprime_m, ecc_m, pass) {
  const maxH = 38;
  const qT = Math.max(0, Number(qToe) || 0);
  const qH = Math.max(0, Number(qHeel) || 0);
  const qPeak = Math.max(1, qT, qH);
  const hL = (qT / qPeak) * maxH;
  const hR = (qH / qPeak) * maxH;
  const stroke = pass ? '#0F766E' : '#DC2626';
  const fill = pass ? '#0D9488' : '#EF4444';
  const pts = `${f1(xL)},${f1(yBase)} ${f1(xR)},${f1(yBase)} ${f1(xR)},${f1(yBase + hR)} ${f1(xL)},${f1(yBase + hL)}`;
  const bpW = Math.min(xR - xL, (Math.max(0.1, Number(Bprime_m) || B_m) / Math.max(0.1, B_m)) * (xR - xL));
  // Align effective width B' with toe when ecc >= 0, or with heel when ecc < 0
  const bpX1 = (Number(ecc_m) || 0) >= 0 ? xL : (xR - bpW);
  const bpX2 = bpX1 + bpW;
  const toeTag = Math.abs(qT - qH) < 0.05 ? '' : (qT > qH ? ' (qmax)' : ' (qmin)');
  const heelTag = Math.abs(qT - qH) < 0.05 ? '' : (qH > qT ? ' (qmax)' : ' (qmin)');
  const toeCol = qT >= qH ? stroke : '#475569';
  const heelCol = qH >= qT ? stroke : '#475569';
  const yTextQ = yBase + maxH + 15;
  const yBpBar = yTextQ + 10;
  const yTextB = yBpBar + 15;
  return `
    <polygon points="${pts}" fill="${fill}" fill-opacity="0.16" stroke="${stroke}" stroke-width="1.5"/>
    <text x="${f1(xL)}" y="${f1(yTextQ)}" font-size="10" font-weight="700" font-family="ui-monospace, monospace" fill="${toeCol}">Toe=${qT.toFixed(1)}${toeTag}</text>
    <text x="${f1(xR)}" y="${f1(yTextQ)}" text-anchor="end" font-size="10" font-weight="700" font-family="ui-monospace, monospace" fill="${heelCol}">Heel=${qH.toFixed(1)}${heelTag} kPa</text>
    <line x1="${f1(bpX1)}" y1="${f1(yBpBar)}" x2="${f1(bpX2)}" y2="${f1(yBpBar)}" stroke="${stroke}" stroke-width="2.6"/>
    <line x1="${f1(bpX1)}" y1="${f1(yBpBar - 4)}" x2="${f1(bpX1)}" y2="${f1(yBpBar + 4)}" stroke="${stroke}" stroke-width="1.4"/>
    <line x1="${f1(bpX2)}" y1="${f1(yBpBar - 4)}" x2="${f1(bpX2)}" y2="${f1(yBpBar + 4)}" stroke="${stroke}" stroke-width="1.4"/>
    <text x="${f1((xL + xR) / 2)}" y="${f1(yTextB)}" text-anchor="middle" font-size="10.5" font-weight="700" font-family="ui-monospace, monospace" fill="#1E293B">B = ${B_m} m  (Effective B' = ${Bprime_m} m)</text>
  `;
}

// ==================== 1. RC CANTILEVER RETAINING WALL CAD ====================
export function renderCantileverSVG(inputs, res) {
  const W = 640, H = 385;
  const g = res.geometry;
  const uls = res.uls;
  const sls = res.sls;

  const extraBackRun_m = Math.max(1.8, g.B_m * 0.55);
  const betaRad = Math.max(0, g.beta_deg) * DEG2RAD;
  const maxY_m = Math.max(g.Heff_m + extraBackRun_m * Math.tan(betaRad) * 0.7, g.H_m + 0.5);
  const availW = 470;
  const availH = 232;
  const scale = Math.min(availW / Math.max(2.2, g.B_m + extraBackRun_m), availH / Math.max(1.8, maxY_m + g.keyDepth_m));

  const xToe = 104;
  const yBase = 286 - g.keyDepth_m * scale;
  const sx = x_m => xToe + x_m * scale;
  const sy = y_m => yBase - y_m * scale;

  const xB = sx(g.B_m);
  const xStemFL = sx(g.Btoe_m);
  const xStemTopR = sx(g.Btoe_m + g.tTop_m);
  const xStemBotR = sx(g.Btoe_m + g.tBot_m);
  const yTop = sy(g.H_m);
  const ySlabTop = sy(g.tBase_m);
  const yBackTop = sy(g.Heff_m);
  const yFrontGnd = sy(g.Df_m);

  // Backfill polygon extending cleanly to right margin
  const xSoilEnd = W - 26;
  const ySlopeAt = xPx => {
    const dx_m = Math.max(0, (xPx - xStemTopR) / scale);
    return Math.max(28, sy(g.H_m + dx_m * Math.tan(betaRad)));
  };
  const ySoilEnd = ySlopeAt(xSoilEnd);
  const backfillPoly = `
    <polygon points="${f1(xStemTopR)},${f1(yTop)} ${f1(xSoilEnd)},${f1(ySoilEnd)} ${f1(xSoilEnd)},${f1(yBase)} ${f1(xB)},${f1(yBase)} ${f1(xStemBotR)},${f1(ySlabTop)}" fill="#F5EFE6" stroke="none"/>
    <polygon points="${f1(xStemTopR)},${f1(yTop)} ${f1(xSoilEnd)},${f1(ySoilEnd)} ${f1(xSoilEnd)},${f1(yBase)} ${f1(xB)},${f1(yBase)} ${f1(xStemBotR)},${f1(ySlabTop)}" fill="url(#soilHatch)" stroke="none"/>
    <line x1="${f1(xStemTopR)}" y1="${f1(yTop)}" x2="${f1(xSoilEnd)}" y2="${f1(ySoilEnd)}" stroke="#78716C" stroke-width="1.8"/>
  `;

  // Front embedment soil
  const frontSoil = g.Df_m > 0.05 ? `
    <polygon points="22,${f1(yFrontGnd)} ${f1(xStemFL)},${f1(yFrontGnd)} ${f1(xStemFL)},${f1(ySlabTop)} ${f1(xToe)},${f1(ySlabTop)} ${f1(xToe)},${f1(yBase)} 22,${f1(yBase)}" fill="#F5EFE6" stroke="none"/>
    <line x1="22" y1="${f1(yFrontGnd)}" x2="${f1(xStemFL)}" y2="${f1(yFrontGnd)}" stroke="#78716C" stroke-width="1.6"/>
    <text x="26" y="${f1(yFrontGnd - 5)}" font-size="10" font-weight="600" font-family="ui-monospace, monospace" fill="#57534E">Df=${g.Df_m}m</text>
  ` : '';

  // Groundwater line behind wall
  const yWt = sy(g.HwEff);
  const wtSvg = g.HwEff > 0.05 ? `
    <line x1="${f1(xStemBotR)}" y1="${f1(yWt)}" x2="${f1(xSoilEnd)}" y2="${f1(yWt)}" stroke="#0284C7" stroke-width="1.7" stroke-dasharray="6,3"/>
    <polygon points="${f1(xSoilEnd - 74)},${f1(yWt)} ${f1(xSoilEnd - 80)},${f1(yWt - 8)} ${f1(xSoilEnd - 68)},${f1(yWt - 8)}" fill="#0284C7"/>
    <text x="${f1(xSoilEnd - 64)}" y="${f1(yWt - 4)}" font-size="10" font-weight="700" font-family="ui-monospace, monospace" fill="#0369A1">WT ${g.HwEff}m</text>
  ` : '';

  // Virtual back vertical plane dashed line
  const virtualBack = `<line x1="${f1(xB)}" y1="${f1(yBackTop)}" x2="${f1(xB)}" y2="${f1(yBase)}" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="4,3"/>`;

  // RC Cantilever concrete shape (+ optional shear key)
  const fill = res.summary.pass ? 'url(#rcFill)' : 'url(#rcFail)';
  const keySvg = g.keyDepth_m > 0.05 ? `
    <rect x="${f1(sx(g.Btoe_m + g.tBot_m / 2 - g.keyWidth_m / 2))}" y="${f1(yBase)}" width="${f1(g.keyWidth_m * scale)}" height="${f1(g.keyDepth_m * scale)}" fill="${fill}" stroke="#0F172A" stroke-width="1.8"/>
  ` : '';
  const wallPoly = `
    <polygon points="${f1(xToe)},${f1(yBase)} ${f1(xB)},${f1(yBase)} ${f1(xB)},${f1(ySlabTop)} ${f1(xStemBotR)},${f1(ySlabTop)} ${f1(xStemTopR)},${f1(yTop)} ${f1(xStemFL)},${f1(yTop)} ${f1(xStemFL)},${f1(ySlabTop)} ${f1(xToe)},${f1(ySlabTop)}" fill="${fill}" stroke="#0F172A" stroke-width="2"/>
    ${keySvg}
  `;

  // Main tension rebar lines (Red: stem back, heel top, toe bottom)
  const rebarSvg = `
    <line x1="${f1(xStemTopR - 4)}" y1="${f1(yTop + 5)}" x2="${f1(xStemBotR - 4)}" y2="${f1(yBase - 5)}" stroke="#DC2626" stroke-width="2.2"/>
    <line x1="${f1(xStemFL + 5)}" y1="${f1(ySlabTop + 5)}" x2="${f1(xB - 5)}" y2="${f1(ySlabTop + 5)}" stroke="#DC2626" stroke-width="2.2"/>
    <line x1="${f1(xToe + 5)}" y1="${f1(yBase - 5)}" x2="${f1(xStemBotR + 8)}" y2="${f1(yBase - 5)}" stroke="#DC2626" stroke-width="2.2"/>
  `;

  // Active earth pressure polygon + optional blue hydrostatic water polygon
  const pScale = 64 / Math.max(15, uls.active.pBot_kPa + uls.active.pwBot_kPa);
  const pTopW = uls.active.pTop_kPa * pScale;
  const pBotW = uls.active.pBot_kPa * pScale;
  const pwW = uls.active.pwBot_kPa * pScale;
  const yPaSvg = sy(uls.active.yPa_m);
  const yPwSvg = sy(uls.active.yPw_m);
  const arrStart = Math.min(W - 115, xB + Math.max(44, pBotW + 24));
  const pressureSvg = `
    <polygon points="${f1(xB)},${f1(yBackTop)} ${f1(xB + pTopW)},${f1(yBackTop)} ${f1(xB + pBotW)},${f1(yBase)} ${f1(xB)},${f1(yBase)}" fill="#EA580C" fill-opacity="0.20" stroke="#C2410C" stroke-width="1.4"/>
    ${g.HwEff > 0.05 ? `<polygon points="${f1(xB)},${f1(yWt)} ${f1(xB + pwW)},${f1(yBase)} ${f1(xB)},${f1(yBase)}" fill="#0284C7" fill-opacity="0.22" stroke="#0284C7" stroke-width="1.3"/>` : ''}
    <line x1="${f1(arrStart)}" y1="${f1(yPaSvg)}" x2="${f1(xB + 3)}" y2="${f1(yPaSvg)}" stroke="#C2410C" stroke-width="2.2" marker-end="url(#arrOrange)"/>
    <text x="${f1(arrStart + 5)}" y="${f1(yPaSvg + 4)}" font-size="10.5" font-weight="700" font-family="ui-monospace, monospace" fill="#C2410C">Pah=${uls.active.Pah_kN} kN/m</text>
    ${uls.active.Pw_kN > 0.5 ? `
      <line x1="${f1(arrStart)}" y1="${f1(Math.max(yPaSvg + 18, yPwSvg))}" x2="${f1(xB + 3)}" y2="${f1(Math.max(yPaSvg + 18, yPwSvg))}" stroke="#0284C7" stroke-width="1.8" marker-end="url(#arrBlue)"/>
      <text x="${f1(arrStart + 5)}" y="${f1(Math.max(yPaSvg + 18, yPwSvg) + 4)}" font-size="10" font-weight="700" font-family="ui-monospace, monospace" fill="#0369A1">Pw=${uls.active.Pw_kN} kN/m</text>
    ` : ''}
  `;

  // Surcharge arrows positioned cleanly ABOVE the exact backfill slope
  const qx1 = Math.min(xSoilEnd - 90, xB + 26);
  const qx2 = Math.min(xSoilEnd - 44, qx1 + 46);
  const qy1 = ySlopeAt(qx1);
  const qy2 = ySlopeAt(qx2);
  const qLabelY = Math.max(16, Math.min(qy1, qy2) - 22);
  const qSvg = inputs.qSurcharge_kPa > 0 ? `
    <text x="${f1((qx1 + qx2) / 2)}" y="${f1(qLabelY)}" text-anchor="middle" font-size="10" font-weight="700" font-family="ui-monospace, monospace" fill="#0F766E">q = ${inputs.qSurcharge_kPa} kPa (×${inputs.gammaF_q})</text>
    <line x1="${f1(qx1)}" y1="${f1(qLabelY + 4)}" x2="${f1(qx1)}" y2="${f1(qy1 - 3)}" stroke="#0F766E" stroke-width="1.5" marker-end="url(#arrDark)"/>
    <line x1="${f1(qx2)}" y1="${f1(qLabelY + 4)}" x2="${f1(qx2)}" y2="${f1(qy2 - 3)}" stroke="#0F766E" stroke-width="1.5" marker-end="url(#arrDark)"/>
  ` : '';

  // Clean header banner & left height dimension
  const dimH = `
    <rect x="16" y="10" width="295" height="22" rx="4" fill="#FFFFFF" fill-opacity="0.9" stroke="#CBD5E1" stroke-width="0.9"/>
    <text x="24" y="25" font-size="10.5" font-weight="700" font-family="ui-monospace, monospace" fill="#1E293B">Stem ${Math.round(g.tTop_m * 1000)}–${Math.round(g.tBot_m * 1000)}mm · Base ${Math.round(g.tBase_m * 1000)}mm · β=${g.beta_deg}°</text>
    <line x1="${f1(xToe - 32)}" y1="${f1(yTop)}" x2="${f1(xToe - 32)}" y2="${f1(yBase)}" stroke="#475569" stroke-width="1.3"/>
    <line x1="${f1(xToe - 37)}" y1="${f1(yTop)}" x2="${f1(xToe - 27)}" y2="${f1(yTop)}" stroke="#475569" stroke-width="1.3"/>
    <line x1="${f1(xToe - 37)}" y1="${f1(yBase)}" x2="${f1(xToe - 27)}" y2="${f1(yBase)}" stroke="#475569" stroke-width="1.3"/>
    <text x="${f1(xToe - 40)}" y="${f1((yTop + yBase) / 2 + 4)}" text-anchor="end" font-size="11" font-weight="700" font-family="ui-monospace, monospace" fill="#0F172A">H=${g.H_m}m</text>
  `;

  const bearingSvg = drawBearingTrapezoid(xToe, xB, yBase + g.keyDepth_m * scale, sls.qToe_kPa, sls.qHeel_kPa, g.B_m, uls.Bprime_m, sls.ecc_m, res.summary.pass);

  return `
    <svg viewBox="0 0 ${W} ${H}" class="cad-svg">
      ${GEO_DEFS}
      <rect width="${W}" height="${H}" fill="url(#draftGrid)" rx="6"/>
      ${backfillPoly}
      ${frontSoil}
      ${wtSvg}
      ${virtualBack}
      ${wallPoly}
      ${rebarSvg}
      ${pressureSvg}
      ${qSvg}
      ${dimH}
      ${bearingSvg}
    </svg>
  `;
}

// ==================== 2. MASS CONCRETE GRAVITY WALL CAD ====================
export function renderGravitySVG(inputs, res) {
  const W = 640, H = 385;
  const g = res.geometry;
  const uls = res.uls;
  const sls = res.sls;

  const extraBackRun_m = Math.max(1.6, g.B_m * 0.65);
  const betaRad = Math.max(0, g.beta_deg) * DEG2RAD;
  const maxY_m = Math.max(g.H_m + extraBackRun_m * Math.tan(betaRad) * 0.7, g.H_m + 0.5);
  const scale = Math.min(460 / Math.max(2.0, g.B_m + extraBackRun_m), 232 / Math.max(1.8, maxY_m));

  const xToe = 108;
  const yBase = 286;
  const sx = x_m => xToe + x_m * scale;
  const sy = y_m => yBase - y_m * scale;

  const xB = sx(g.B_m);
  const xTopL = sx(g.frontBatter_m);
  const xTopR = sx(g.frontBatter_m + g.bTop_m);
  const yTop = sy(g.H_m);
  const xSoilEnd = W - 24;
  const ySlopeAt = xPx => Math.max(28, sy(g.H_m + Math.max(0, (xPx - xTopR) / scale) * Math.tan(betaRad)));
  const ySoilEnd = ySlopeAt(xSoilEnd);

  const backfillPoly = `
    <polygon points="${f1(xTopR)},${f1(yTop)} ${f1(xSoilEnd)},${f1(ySoilEnd)} ${f1(xSoilEnd)},${f1(yBase)} ${f1(xB)},${f1(yBase)}" fill="#F5EFE6"/>
    <polygon points="${f1(xTopR)},${f1(yTop)} ${f1(xSoilEnd)},${f1(ySoilEnd)} ${f1(xSoilEnd)},${f1(yBase)} ${f1(xB)},${f1(yBase)}" fill="url(#soilHatch)"/>
    <line x1="${f1(xTopR)}" y1="${f1(yTop)}" x2="${f1(xSoilEnd)}" y2="${f1(ySoilEnd)}" stroke="#78716C" stroke-width="1.8"/>
  `;

  const fill = res.summary.pass ? 'url(#rcFill)' : 'url(#rcFail)';
  const wallPoly = `
    <polygon points="${f1(xToe)},${f1(yBase)} ${f1(xB)},${f1(yBase)} ${f1(xTopR)},${f1(yTop)} ${f1(xTopL)},${f1(yTop)}" fill="${fill}" stroke="#0F172A" stroke-width="2.1"/>
  `;

  const yWt = sy(g.HwEff);
  const wtSvg = g.HwEff > 0.05 ? `
    <line x1="${f1(xB)}" y1="${f1(yWt)}" x2="${f1(xSoilEnd)}" y2="${f1(yWt)}" stroke="#0284C7" stroke-width="1.7" stroke-dasharray="6,3"/>
    <text x="${f1(xSoilEnd - 64)}" y="${f1(yWt - 5)}" font-size="10" font-weight="700" font-family="ui-monospace, monospace" fill="#0369A1">WT ${g.HwEff}m</text>
  ` : '';

  const yPa = sy(uls.active.yPa_m);
  const xPa = sx(uls.x_pa);
  const paArrow = `
    <line x1="${f1(xPa + 58)}" y1="${f1(yPa - 14)}" x2="${f1(xPa + 3)}" y2="${f1(yPa)}" stroke="#C2410C" stroke-width="2.4" marker-end="url(#arrOrange)"/>
    <text x="${f1(xPa + 62)}" y="${f1(yPa - 12)}" font-size="11" font-weight="700" font-family="ui-monospace, monospace" fill="#C2410C">Pah = ${uls.active.Pah_kN} kN/m</text>
    <text x="${f1(xPa + 62)}" y="${f1(yPa + 3)}" font-size="10" font-weight="600" font-family="ui-monospace, monospace" fill="#9A3412">Pav = ${uls.active.Pav_kN} kN/m</text>
  `;

  const dims = `
    <rect x="16" y="10" width="320" height="22" rx="4" fill="#FFFFFF" fill-opacity="0.9" stroke="#CBD5E1" stroke-width="0.9"/>
    <text x="24" y="25" font-size="10.5" font-weight="700" font-family="ui-monospace, monospace" fill="#1E293B">Crest ${g.bTop_m}m · α=${g.alphaBack_deg}°${g.baseTilt_deg > 0 ? ` · Base Tilt ${g.baseTilt_deg}°` : ''} · β=${g.beta_deg}°</text>
    <line x1="${f1(xToe - 32)}" y1="${f1(yTop)}" x2="${f1(xToe - 32)}" y2="${f1(yBase)}" stroke="#475569" stroke-width="1.3"/>
    <line x1="${f1(xToe - 37)}" y1="${f1(yTop)}" x2="${f1(xToe - 27)}" y2="${f1(yTop)}" stroke="#475569" stroke-width="1.3"/>
    <line x1="${f1(xToe - 37)}" y1="${f1(yBase)}" x2="${f1(xToe - 27)}" y2="${f1(yBase)}" stroke="#475569" stroke-width="1.3"/>
    <text x="${f1(xToe - 40)}" y="${f1((yTop + yBase) / 2 + 4)}" text-anchor="end" font-size="11" font-weight="700" font-family="ui-monospace, monospace" fill="#0F172A">H=${g.H_m}m</text>
  `;

  const bearingSvg = drawBearingTrapezoid(xToe, xB, yBase, sls.qToe_kPa, sls.qHeel_kPa, g.B_m, uls.Bprime_m, sls.ecc_m, res.summary.pass);

  return `
    <svg viewBox="0 0 ${W} ${H}" class="cad-svg">
      ${GEO_DEFS}
      <rect width="${W}" height="${H}" fill="url(#draftGrid)" rx="6"/>
      ${backfillPoly}
      ${wtSvg}
      ${wallPoly}
      ${paArrow}
      ${dims}
      ${bearingSvg}
    </svg>
  `;
}

// ==================== 3. STEPPED GABION RETAINING WALL CAD ====================
export function renderGabionSVG(inputs, res) {
  const W = 640, H = 385;
  const g = res.geometry;
  const uls = res.uls;
  const sls = res.sls;

  const extraBackRun_m = Math.max(1.6, g.B_m * 0.6);
  const betaRad = Math.max(0, g.beta_deg) * DEG2RAD;
  const maxY_m = Math.max(g.H_m + extraBackRun_m * Math.tan(betaRad) * 0.7, g.H_m + 0.5);
  const scale = Math.min(460 / Math.max(2.0, g.B_m + extraBackRun_m), 232 / Math.max(1.8, maxY_m));

  const xToe = 108;
  const yBase = 286;
  const sx = x_m => xToe + x_m * scale;
  const sy = y_m => yBase - y_m * scale;

  const xB = sx(g.B_m);
  const topTier = g.tiers[g.tiers.length - 1];
  const xTopR = sx(topTier.xBack);
  const yTop = sy(g.H_m);
  const xSoilEnd = W - 24;
  const ySoilEnd = Math.max(28, sy(g.H_m + Math.max(0, (xSoilEnd - xTopR) / scale) * Math.tan(betaRad)));

  const backfillPoly = `
    <polygon points="${f1(xTopR)},${f1(yTop)} ${f1(xSoilEnd)},${f1(ySoilEnd)} ${f1(xSoilEnd)},${f1(yBase)} ${f1(xB)},${f1(yBase)}" fill="#F5EFE6"/>
    <polygon points="${f1(xTopR)},${f1(yTop)} ${f1(xSoilEnd)},${f1(ySoilEnd)} ${f1(xSoilEnd)},${f1(yBase)} ${f1(xB)},${f1(yBase)}" fill="url(#soilHatch)"/>
    <line x1="${f1(xTopR)}" y1="${f1(yTop)}" x2="${f1(xSoilEnd)}" y2="${f1(ySoilEnd)}" stroke="#78716C" stroke-width="1.8"/>
  `;

  let tiersSvg = '';
  for (const t of g.tiers) {
    const rx = sx(t.xFront);
    const ry = sy(t.yTop);
    const rw = t.width * scale;
    const rh = t.height * scale;
    tiersSvg += `
      <rect x="${f1(rx)}" y="${f1(ry)}" width="${f1(rw)}" height="${f1(rh)}" fill="#E7E5E4" stroke="#334155" stroke-width="1.6"/>
      <rect x="${f1(rx)}" y="${f1(ry)}" width="${f1(rw)}" height="${f1(rh)}" fill="url(#gabionMesh)"/>
      <text x="${f1(rx + rw / 2)}" y="${f1(ry + rh / 2 + 4)}" text-anchor="middle" font-size="10.5" font-weight="700" font-family="ui-monospace, monospace" fill="#0F172A">T${t.idx}: ${t.width}m</text>
    `;
  }

  let jointsSvg = '';
  for (const j of res.internal.joints) {
    const yj = sy(j.yJoint);
    const col = j.pass ? '#059669' : '#DC2626';
    jointsSvg += `<circle cx="${f1(xB + 10)}" cy="${f1(yj)}" r="4.2" fill="${col}" stroke="#FFFFFF" stroke-width="1.2"/>`;
  }

  const yPa = sy(uls.active.yPa_m);
  const paArrow = `
    <line x1="${f1(xB + 74)}" y1="${f1(yPa - 10)}" x2="${f1(xB + 18)}" y2="${f1(yPa)}" stroke="#C2410C" stroke-width="2.4" marker-end="url(#arrOrange)"/>
    <text x="${f1(xB + 78)}" y="${f1(yPa - 7)}" font-size="11" font-weight="700" font-family="ui-monospace, monospace" fill="#C2410C">Pah = ${uls.active.Pah_kN} kN/m</text>
    <text x="${f1(xB + 78)}" y="${f1(yPa + 8)}" font-size="10" font-weight="600" font-family="ui-monospace, monospace" fill="#9A3412">Pav = ${uls.active.Pav_kN} kN/m</text>
  `;

  const dims = `
    <rect x="16" y="10" width="350" height="22" rx="4" fill="#FFFFFF" fill-opacity="0.9" stroke="#CBD5E1" stroke-width="0.9"/>
    <text x="24" y="25" font-size="10.5" font-weight="700" font-family="ui-monospace, monospace" fill="#1E293B">${g.nTiers} Tiers (${g.stepFace}) · Tilt ${g.baseTilt_deg}° · γ=${inputs.gammaGabion} kN/m³</text>
    <line x1="${f1(xToe - 32)}" y1="${f1(yTop)}" x2="${f1(xToe - 32)}" y2="${f1(yBase)}" stroke="#475569" stroke-width="1.3"/>
    <line x1="${f1(xToe - 37)}" y1="${f1(yTop)}" x2="${f1(xToe - 27)}" y2="${f1(yTop)}" stroke="#475569" stroke-width="1.3"/>
    <line x1="${f1(xToe - 37)}" y1="${f1(yBase)}" x2="${f1(xToe - 27)}" y2="${f1(yBase)}" stroke="#475569" stroke-width="1.3"/>
    <text x="${f1(xToe - 40)}" y="${f1((yTop + yBase) / 2 + 4)}" text-anchor="end" font-size="11" font-weight="700" font-family="ui-monospace, monospace" fill="#0F172A">H=${g.H_m}m</text>
  `;

  const bearingSvg = drawBearingTrapezoid(xToe, xB, yBase, sls.qToe_kPa, sls.qHeel_kPa, g.B_m, uls.Bprime_m, sls.ecc_m, res.summary.pass);

  return `
    <svg viewBox="0 0 ${W} ${H}" class="cad-svg">
      ${GEO_DEFS}
      <rect width="${W}" height="${H}" fill="url(#draftGrid)" rx="6"/>
      ${backfillPoly}
      ${tiersSvg}
      ${jointsSvg}
      ${paArrow}
      ${dims}
      ${bearingSvg}
    </svg>
  `;
}

// ==================== 4. GEOGUIDE 1 REFERENCE TOOLBOX SVG ====================
export function renderReferenceSVG(inputs, res) {
  const W = 640, H = 320;
  const ep = res.earthPressure;
  const br = res.bearing;

  // Left panel: Active earth + water pressure profile
  const x0 = 76, yTop = 44, yBot = 252, hPx = yBot - yTop;
  const pMax = Math.max(10, ep.thrustF.pBot_kPa, ep.thrustF.pwBot_kPa);
  const wScale = 155 / pMax;
  const yWT = yBot - (ep.thrustF.Hw / Math.max(0.1, ep.H_m)) * hPx;
  const pTopW = ep.thrustF.pTop_kPa * wScale;
  const pWtW = ep.thrustF.pWT_kPa * wScale;
  const pBotW = ep.thrustF.pBot_kPa * wScale;
  const pwW = ep.thrustF.pwBot_kPa * wScale;

  const epSvg = `
    <text x="165" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="#0F172A">Ch. 6 Factored Pressure Profile</text>
    <line x1="${x0}" y1="${yTop}" x2="${x0}" y2="${yBot}" stroke="#0F172A" stroke-width="2.6"/>
    <polygon points="${x0},${yTop} ${f1(x0 + pTopW)},${yTop} ${f1(x0 + pWtW)},${f1(yWT)} ${f1(x0 + pBotW)},${yBot} ${x0},${yBot}" fill="#EA580C" fill-opacity="0.22" stroke="#C2410C" stroke-width="1.8"/>
    ${ep.thrustF.Hw > 0.05 ? `<polygon points="${x0},${f1(yWT)} ${f1(x0 + pwW)},${yBot} ${x0},${yBot}" fill="#0284C7" fill-opacity="0.22" stroke="#0284C7" stroke-width="1.6"/>` : ''}
    <text x="${x0 - 8}" y="${f1((yTop + yBot) / 2 + 4)}" text-anchor="end" font-size="11" font-weight="700" font-family="ui-monospace, monospace" fill="#334155">H=${ep.H_m}m</text>
    <text x="${f1(x0 + pBotW + 6)}" y="${yBot - 3}" font-size="10.5" font-weight="700" font-family="ui-monospace, monospace" fill="#C2410C">pa=${ep.thrustF.pBot_kPa} kPa</text>
    <text x="165" y="280" text-anchor="middle" font-size="10.5" font-weight="700" font-family="ui-monospace, monospace" fill="#C2410C">Pah=${ep.thrustF.Pah_kN} · Pw=${ep.thrustF.Pw_kN} kN/m</text>
    <text x="165" y="298" text-anchor="middle" font-size="10.5" font-family="ui-monospace, monospace" fill="#475569">Ka(CK)=${ep.ckA_f.Ka} · Kp(CK)=${ep.ckP_f.Kp}</text>
  `;

  // Right panel: Vesić Bearing Capacity & Effective Width B'
  const bxL = 368, bxW = 220, byBase = 162;
  const bpW = Math.max(24, (br.Bprime_m / Math.max(0.1, br.B_m)) * bxW);
  const barCol = br.passBearing ? '#0F766E' : '#DC2626';
  const loadRatio = Math.min(1.0, br.qApplied_kPa / Math.max(1, br.vesicF.qUlt_kPa));

  const brSvg = `
    <line x1="330" y1="18" x2="330" y2="304" stroke="#CBD5E1" stroke-dasharray="4,3"/>
    <text x="480" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="#0F172A">Ch. 9 Vesić Bearing (B'=${br.Bprime_m}m)</text>
    <rect x="${bxL}" y="${byBase - 28}" width="${bxW}" height="28" fill="url(#rcFill)" stroke="#0F172A" stroke-width="1.8"/>
    <line x1="${f1(bxL + bpW / 2)}" y1="${byBase - 84}" x2="${f1(bxL + bpW / 2)}" y2="${byBase - 30}" stroke="#0F172A" stroke-width="2.4" marker-end="url(#arrDark)"/>
    <text x="${f1(bxL + bpW / 2 + 8)}" y="${byBase - 64}" font-size="10.5" font-weight="700" font-family="ui-monospace, monospace" fill="#0F172A">V = ${br.V_kN} kN/m</text>
    <text x="${f1(bxL + bpW / 2 + 8)}" y="${byBase - 48}" font-size="10.5" font-weight="600" font-family="ui-monospace, monospace" fill="#C2410C">H = ${br.H_load_kN} kN/m</text>
    <rect x="${bxL}" y="${byBase}" width="${f1(bpW)}" height="34" fill="${barCol}" fill-opacity="0.2" stroke="${barCol}" stroke-width="1.6"/>
    <text x="${f1(bxL + bpW / 2)}" y="${byBase + 21}" text-anchor="middle" font-size="10.5" font-weight="700" font-family="ui-monospace, monospace" fill="${barCol}">qd = ${br.qApplied_kPa} kPa</text>
    <rect x="${bxL}" y="220" width="${bxW}" height="18" rx="5" fill="#E2E8F0"/>
    <rect x="${bxL}" y="220" width="${f1(bxW * loadRatio)}" height="18" rx="5" fill="${barCol}"/>
    <text x="${bxL + bxW / 2}" y="258" text-anchor="middle" font-size="10.5" font-weight="700" font-family="ui-monospace, monospace" fill="${barCol}">q_ult,f = ${br.vesicF.qUlt_kPa} kPa (UR = ${br.urBearing})</text>
    <text x="${bxL + bxW / 2}" y="278" text-anchor="middle" font-size="10.5" font-family="ui-monospace, monospace" fill="#475569">Ref. Lumped FOS = ${br.fosBearing} (non-governing)</text>
    <text x="${bxL + bxW / 2}" y="296" text-anchor="middle" font-size="10.5" font-family="ui-monospace, monospace" fill="#475569">e = ${br.eB_m} m vs B/6 = ${br.eccLim_m} m</text>
  `;

  return `<svg viewBox="0 0 ${W} ${H}" class="cad-svg">${GEO_DEFS}<rect width="${W}" height="${H}" fill="url(#draftGrid)" rx="6"/>${epSvg}${brSvg}</svg>`;
}
