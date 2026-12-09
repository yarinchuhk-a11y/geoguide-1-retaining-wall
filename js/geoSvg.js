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
    <pattern id="soilHatch" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
      <line x1="0" y1="0" x2="0" y2="12" stroke="#D6C7B2" stroke-width="1"/>
    </pattern>
    <pattern id="gabionMesh" width="10" height="10" patternUnits="userSpaceOnUse">
      <path d="M 0 5 L 5 0 L 10 5 L 5 10 Z" fill="none" stroke="#64748B" stroke-width="0.7" opacity="0.55"/>
    </pattern>
    <pattern id="draftGrid" width="18" height="18" patternUnits="userSpaceOnUse">
      <path d="M 18 0 L 0 0 0 18" fill="none" stroke="#E2E8F0" stroke-width="0.6"/>
    </pattern>
    <marker id="arrDark" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
      <path d="M 0 0 L 6 3 L 0 6 Z" fill="#0F172A"/>
    </marker>
    <marker id="arrOrange" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
      <path d="M 0 0 L 6 3 L 0 6 Z" fill="#C2410C"/>
    </marker>
    <marker id="arrBlue" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
      <path d="M 0 0 L 6 3 L 0 6 Z" fill="#0284C7"/>
    </marker>
  </defs>
`;

function f1(n) {
  const v = Number(n);
  return Number.isFinite(v) ? v.toFixed(1) : '0.0';
}

// Helper: draw base bearing pressure trapezoid underneath base [xL..xR] at yBase
function drawBearingTrapezoid(xL, xR, yBase, qMax, qMin, B_m, Bprime_m, pass) {
  const maxH = 34;
  const qPeak = Math.max(1, Number(qMax) || 1);
  const hL = maxH;
  const hR = Math.max(0, ((Number(qMin) || 0) / qPeak) * maxH);
  const stroke = pass ? '#0F766E' : '#DC2626';
  const fill = pass ? '#0D9488' : '#EF4444';
  const pts = `${f1(xL)},${f1(yBase)} ${f1(xR)},${f1(yBase)} ${f1(xR)},${f1(yBase + hR)} ${f1(xL)},${f1(yBase + hL)}`;
  const bpW = Math.min(xR - xL, (Math.max(0.1, Number(Bprime_m) || B_m) / Math.max(0.1, B_m)) * (xR - xL));
  return `
    <polygon points="${pts}" fill="${fill}" fill-opacity="0.16" stroke="${stroke}" stroke-width="1.3"/>
    <line x1="${f1(xL)}" y1="${f1(yBase + maxH + 10)}" x2="${f1(xL + bpW)}" y2="${f1(yBase + maxH + 10)}" stroke="${stroke}" stroke-width="2"/>
    <text x="${f1(xL)}" y="${f1(yBase + hL + 11)}" font-size="8.5" font-weight="700" font-family="ui-monospace, monospace" fill="${stroke}">qmax=${Math.round(qMax)}</text>
    <text x="${f1(xR)}" y="${f1(yBase + Math.max(hR, 10) + 11)}" text-anchor="end" font-size="8.5" font-family="ui-monospace, monospace" fill="#475569">qmin=${Math.round(qMin)} kPa</text>
    <text x="${f1((xL + xR) / 2)}" y="${f1(yBase + maxH + 22)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace, monospace" fill="#334155">B = ${B_m} m  (B' = ${Bprime_m} m)</text>
  `;
}

// ==================== 1. RC CANTILEVER RETAINING WALL CAD ====================
export function renderCantileverSVG(inputs, res) {
  const W = 440, H = 310;
  const g = res.geometry;
  const uls = res.uls;
  const sls = res.sls;

  const totalW_m = g.B_m + 1.8;
  const totalH_m = Math.max(g.Heff_m, g.H_m) + g.keyDepth_m + 0.6;
  const scale = Math.min(220 / Math.max(2, totalW_m), 175 / Math.max(2, totalH_m));

  const xToe = 76;
  const yBase = 236;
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

  // Backfill polygon
  const xSoilEnd = W - 26;
  const extraRun_m = (xSoilEnd - xB) / scale;
  const ySoilEnd = sy(g.Heff_m + extraRun_m * Math.tan(Math.max(0, g.beta_deg) * DEG2RAD));
  const backfillPoly = `
    <polygon points="${f1(xStemTopR)},${f1(yTop)} ${f1(xB)},${f1(yBackTop)} ${f1(xSoilEnd)},${f1(Math.max(18, ySoilEnd))} ${f1(xSoilEnd)},${f1(yBase)} ${f1(xB)},${f1(yBase)} ${f1(xStemBotR)},${f1(ySlabTop)}" fill="#F5EFE6" stroke="none"/>
    <polygon points="${f1(xStemTopR)},${f1(yTop)} ${f1(xB)},${f1(yBackTop)} ${f1(xSoilEnd)},${f1(Math.max(18, ySoilEnd))} ${f1(xSoilEnd)},${f1(yBase)} ${f1(xB)},${f1(yBase)} ${f1(xStemBotR)},${f1(ySlabTop)}" fill="url(#soilHatch)" stroke="none"/>
    <polyline points="${f1(xStemTopR)},${f1(yTop)} ${f1(xB)},${f1(yBackTop)} ${f1(xSoilEnd)},${f1(Math.max(18, ySoilEnd))}" fill="none" stroke="#78716C" stroke-width="1.5"/>
  `;

  // Front embedment soil
  const frontSoil = g.Df_m > 0.05 ? `
    <polygon points="18,${f1(yFrontGnd)} ${f1(xStemFL)},${f1(yFrontGnd)} ${f1(xStemFL)},${f1(ySlabTop)} ${f1(xToe)},${f1(ySlabTop)} ${f1(xToe)},${f1(yBase)} 18,${f1(yBase)}" fill="#F5EFE6" stroke="none"/>
    <line x1="18" y1="${f1(yFrontGnd)}" x2="${f1(xStemFL)}" y2="${f1(yFrontGnd)}" stroke="#78716C" stroke-width="1.4"/>
    <text x="24" y="${f1(yFrontGnd - 4)}" font-size="8.5" font-family="ui-monospace, monospace" fill="#57534E">Df=${g.Df_m}m</text>
  ` : '';

  // Groundwater line behind wall
  const wtSvg = g.HwEff > 0.05 ? `
    <line x1="${f1(xStemBotR)}" y1="${f1(sy(g.HwEff))}" x2="${f1(xSoilEnd)}" y2="${f1(sy(g.HwEff))}" stroke="#0284C7" stroke-width="1.4" stroke-dasharray="5,3"/>
    <polygon points="${f1(xB + 22)},${f1(sy(g.HwEff))} ${f1(xB + 17)},${f1(sy(g.HwEff) - 7)} ${f1(xB + 27)},${f1(sy(g.HwEff) - 7)}" fill="#0284C7"/>
    <text x="${f1(xB + 30)}" y="${f1(sy(g.HwEff) - 3)}" font-size="8.5" font-weight="700" font-family="ui-monospace, monospace" fill="#0369A1">WT (${g.HwEff}m)</text>
  ` : '';

  // Virtual back vertical plane dashed line
  const virtualBack = `<line x1="${f1(xB)}" y1="${f1(yBackTop)}" x2="${f1(xB)}" y2="${f1(yBase)}" stroke="#94A3B8" stroke-width="1" stroke-dasharray="3,3"/>`;

  // RC Cantilever concrete shape (+ optional shear key)
  const fill = res.summary.pass ? 'url(#rcFill)' : 'url(#rcFail)';
  const keySvg = g.keyDepth_m > 0.05 ? `
    <rect x="${f1(sx(g.Btoe_m + g.tBot_m / 2 - g.keyWidth_m / 2))}" y="${f1(yBase)}" width="${f1(g.keyWidth_m * scale)}" height="${f1(g.keyDepth_m * scale)}" fill="${fill}" stroke="#0F172A" stroke-width="1.5"/>
  ` : '';
  const wallPoly = `
    <polygon points="${f1(xToe)},${f1(yBase)} ${f1(xB)},${f1(yBase)} ${f1(xB)},${f1(ySlabTop)} ${f1(xStemBotR)},${f1(ySlabTop)} ${f1(xStemTopR)},${f1(yTop)} ${f1(xStemFL)},${f1(yTop)} ${f1(xStemFL)},${f1(ySlabTop)} ${f1(xToe)},${f1(ySlabTop)}" fill="${fill}" stroke="#0F172A" stroke-width="1.7"/>
    ${keySvg}
  `;

  // Main tension rebar lines (Red: stem back, heel top, toe bottom)
  const rebarSvg = `
    <line x1="${f1(xStemTopR - 3)}" y1="${f1(yTop + 4)}" x2="${f1(xStemBotR - 3)}" y2="${f1(yBase - 4)}" stroke="#DC2626" stroke-width="1.8"/>
    <line x1="${f1(xStemFL + 4)}" y1="${f1(ySlabTop + 4)}" x2="${f1(xB - 4)}" y2="${f1(ySlabTop + 4)}" stroke="#DC2626" stroke-width="1.8"/>
    <line x1="${f1(xToe + 4)}" y1="${f1(yBase - 4)}" x2="${f1(xStemBotR + 6)}" y2="${f1(yBase - 4)}" stroke="#DC2626" stroke-width="1.8"/>
  `;

  // Active pressure triangle on right of virtual back + Pah arrow
  const pScale = 44 / Math.max(10, uls.active.pBot_kPa + uls.active.pwBot_kPa);
  const pTopW = uls.active.pTop_kPa * pScale;
  const pBotW = uls.active.pBot_kPa * pScale;
  const yPaSvg = sy(uls.active.yPa_m);
  const pressureSvg = `
    <polygon points="${f1(xB)},${f1(yBackTop)} ${f1(xB + pTopW)},${f1(yBackTop)} ${f1(xB + pBotW)},${f1(yBase)} ${f1(xB)},${f1(yBase)}" fill="#EA580C" fill-opacity="0.18" stroke="#C2410C" stroke-width="1.2"/>
    <line x1="${f1(xB + Math.max(24, pBotW + 14))}" y1="${f1(yPaSvg)}" x2="${f1(xB + 2)}" y2="${f1(yPaSvg)}" stroke="#C2410C" stroke-width="2" marker-end="url(#arrOrange)"/>
    <text x="${f1(xB + Math.max(26, pBotW + 16))}" y="${f1(yPaSvg + 3)}" font-size="9" font-weight="700" font-family="ui-monospace, monospace" fill="#C2410C">Pah=${uls.active.Pah_kN}</text>
  `;

  // Surcharge arrows on backfill crest
  const qSvg = inputs.qSurcharge_kPa > 0 ? `
    <text x="${f1(xB + 32)}" y="${f1(Math.max(14, yBackTop - 16))}" font-size="8.5" font-weight="700" font-family="ui-monospace, monospace" fill="#0F766E">q=${inputs.qSurcharge_kPa} kPa (×${inputs.gammaF_q})</text>
    <line x1="${f1(xB + 22)}" y1="${f1(Math.max(18, yBackTop - 13))}" x2="${f1(xB + 22)}" y2="${f1(Math.max(26, yBackTop - 2))}" stroke="#0F766E" stroke-width="1.3" marker-end="url(#arrDark)"/>
    <line x1="${f1(xB + 54)}" y1="${f1(Math.max(18, yBackTop - 13))}" x2="${f1(xB + 54)}" y2="${f1(Math.max(26, yBackTop - 2))}" stroke="#0F766E" stroke-width="1.3" marker-end="url(#arrDark)"/>
  ` : '';

  // Height dimension on left
  const dimH = `
    <line x1="${f1(xToe - 26)}" y1="${f1(yTop)}" x2="${f1(xToe - 26)}" y2="${f1(yBase)}" stroke="#475569" stroke-width="1"/>
    <line x1="${f1(xToe - 30)}" y1="${f1(yTop)}" x2="${f1(xToe - 22)}" y2="${f1(yTop)}" stroke="#475569" stroke-width="1"/>
    <line x1="${f1(xToe - 30)}" y1="${f1(yBase)}" x2="${f1(xToe - 22)}" y2="${f1(yBase)}" stroke="#475569" stroke-width="1"/>
    <text x="${f1(xToe - 31)}" y="${f1((yTop + yBase) / 2 + 3)}" text-anchor="end" font-size="9.5" font-weight="700" font-family="ui-monospace, monospace" fill="#1E293B">H=${g.H_m}m</text>
    <text x="${f1(xStemFL)}" y="${f1(yTop - 7)}" font-size="8.5" font-family="ui-monospace, monospace" fill="#334155">Stem ${Math.round(g.tTop_m * 1000)}–${Math.round(g.tBot_m * 1000)}mm · Base ${Math.round(g.tBase_m * 1000)}mm</text>
  `;

  const bearingSvg = drawBearingTrapezoid(xToe, xB, yBase + g.keyDepth_m * scale, sls.qMax_trap, sls.qMin_trap, g.B_m, uls.Bprime_m, res.summary.pass);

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
  const W = 440, H = 310;
  const g = res.geometry;
  const uls = res.uls;
  const sls = res.sls;

  const scale = Math.min(220 / Math.max(2, g.B_m + 1.6), 175 / Math.max(2, g.H_m + 0.8));
  const xToe = 82;
  const yBase = 236;
  const sx = x_m => xToe + x_m * scale;
  const sy = y_m => yBase - y_m * scale;

  const xB = sx(g.B_m);
  const xTopL = sx(g.frontBatter_m);
  const xTopR = sx(g.frontBatter_m + g.bTop_m);
  const yTop = sy(g.H_m);
  const xSoilEnd = W - 24;
  const extraRun_m = (xSoilEnd - xTopR) / scale;
  const ySoilEnd = sy(g.H_m + extraRun_m * Math.tan(Math.max(0, g.beta_deg) * DEG2RAD));

  const backfillPoly = `
    <polygon points="${f1(xTopR)},${f1(yTop)} ${f1(xSoilEnd)},${f1(Math.max(18, ySoilEnd))} ${f1(xSoilEnd)},${f1(yBase)} ${f1(xB)},${f1(yBase)}" fill="#F5EFE6"/>
    <polygon points="${f1(xTopR)},${f1(yTop)} ${f1(xSoilEnd)},${f1(Math.max(18, ySoilEnd))} ${f1(xSoilEnd)},${f1(yBase)} ${f1(xB)},${f1(yBase)}" fill="url(#soilHatch)"/>
    <line x1="${f1(xTopR)}" y1="${f1(yTop)}" x2="${f1(xSoilEnd)}" y2="${f1(Math.max(18, ySoilEnd))}" stroke="#78716C" stroke-width="1.5"/>
  `;

  const fill = res.summary.pass ? 'url(#rcFill)' : 'url(#rcFail)';
  const wallPoly = `
    <polygon points="${f1(xToe)},${f1(yBase)} ${f1(xB)},${f1(yBase)} ${f1(xTopR)},${f1(yTop)} ${f1(xTopL)},${f1(yTop)}" fill="${fill}" stroke="#0F172A" stroke-width="1.8"/>
  `;

  const wtSvg = g.HwEff > 0.05 ? `
    <line x1="${f1(xB)}" y1="${f1(sy(g.HwEff))}" x2="${f1(xSoilEnd)}" y2="${f1(sy(g.HwEff))}" stroke="#0284C7" stroke-width="1.4" stroke-dasharray="5,3"/>
    <text x="${f1(xB + 8)}" y="${f1(sy(g.HwEff) - 4)}" font-size="8.5" font-weight="700" font-family="ui-monospace, monospace" fill="#0369A1">WT=${g.HwEff}m</text>
  ` : '';

  const yPa = sy(uls.active.yPa_m);
  const xPa = sx(uls.x_pa);
  const paArrow = `
    <line x1="${f1(xPa + 42)}" y1="${f1(yPa - 10)}" x2="${f1(xPa + 2)}" y2="${f1(yPa)}" stroke="#C2410C" stroke-width="2" marker-end="url(#arrOrange)"/>
    <text x="${f1(xPa + 45)}" y="${f1(yPa - 8)}" font-size="9" font-weight="700" font-family="ui-monospace, monospace" fill="#C2410C">Pah=${uls.active.Pah_kN}</text>
    <text x="${f1(xPa + 45)}" y="${f1(yPa + 4)}" font-size="8" font-family="ui-monospace, monospace" fill="#9A3412">Pav=${uls.active.Pav_kN} kN/m</text>
  `;

  const dims = `
    <line x1="${f1(xToe - 26)}" y1="${f1(yTop)}" x2="${f1(xToe - 26)}" y2="${f1(yBase)}" stroke="#475569" stroke-width="1"/>
    <text x="${f1(xToe - 30)}" y="${f1((yTop + yBase) / 2 + 3)}" text-anchor="end" font-size="9.5" font-weight="700" font-family="ui-monospace, monospace" fill="#1E293B">H=${g.H_m}m</text>
    <text x="${f1(xTopL)}" y="${f1(yTop - 7)}" font-size="8.5" font-family="ui-monospace, monospace" fill="#334155">Crest=${g.bTop_m}m · α=${g.alphaBack_deg}°${g.baseTilt_deg > 0 ? ` · Tilt=${g.baseTilt_deg}°` : ''}</text>
  `;

  const bearingSvg = drawBearingTrapezoid(xToe, xB, yBase, sls.qMax_trap, sls.qMin_trap, g.B_m, uls.Bprime_m, res.summary.pass);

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
  const W = 440, H = 310;
  const g = res.geometry;
  const uls = res.uls;
  const sls = res.sls;

  const scale = Math.min(220 / Math.max(2, g.B_m + 1.6), 175 / Math.max(2, g.H_m + 0.8));
  const xToe = 82;
  const yBase = 236;
  const sx = x_m => xToe + x_m * scale;
  const sy = y_m => yBase - y_m * scale;

  const xB = sx(g.B_m);
  const topTier = g.tiers[g.tiers.length - 1];
  const xTopR = sx(topTier.xBack);
  const yTop = sy(g.H_m);
  const xSoilEnd = W - 24;
  const extraRun_m = (xSoilEnd - xTopR) / scale;
  const ySoilEnd = sy(g.H_m + extraRun_m * Math.tan(Math.max(0, g.beta_deg) * DEG2RAD));

  const backfillPoly = `
    <polygon points="${f1(xTopR)},${f1(yTop)} ${f1(xSoilEnd)},${f1(Math.max(18, ySoilEnd))} ${f1(xSoilEnd)},${f1(yBase)} ${f1(xB)},${f1(yBase)}" fill="#F5EFE6"/>
    <polygon points="${f1(xTopR)},${f1(yTop)} ${f1(xSoilEnd)},${f1(Math.max(18, ySoilEnd))} ${f1(xSoilEnd)},${f1(yBase)} ${f1(xB)},${f1(yBase)}" fill="url(#soilHatch)"/>
    <line x1="${f1(xTopR)}" y1="${f1(yTop)}" x2="${f1(xSoilEnd)}" y2="${f1(Math.max(18, ySoilEnd))}" stroke="#78716C" stroke-width="1.5"/>
  `;

  // Individual gabion tiers with rock-mesh pattern
  let tiersSvg = '';
  for (const t of g.tiers) {
    const rx = sx(t.xFront);
    const ry = sy(t.yTop);
    const rw = t.width * scale;
    const rh = t.height * scale;
    tiersSvg += `
      <rect x="${f1(rx)}" y="${f1(ry)}" width="${f1(rw)}" height="${f1(rh)}" fill="#E7E5E4" stroke="#334155" stroke-width="1.4"/>
      <rect x="${f1(rx)}" y="${f1(ry)}" width="${f1(rw)}" height="${f1(rh)}" fill="url(#gabionMesh)"/>
      <text x="${f1(rx + rw / 2)}" y="${f1(ry + rh / 2 + 3)}" text-anchor="middle" font-size="8.5" font-weight="700" font-family="ui-monospace, monospace" fill="#1E293B">T${t.idx}: ${t.width}m</text>
    `;
  }

  // Highlight internal joints
  let jointsSvg = '';
  for (const j of res.internal.joints) {
    const yj = sy(j.yJoint);
    const col = j.pass ? '#059669' : '#DC2626';
    jointsSvg += `<circle cx="${f1(xB + 8)}" cy="${f1(yj)}" r="3.2" fill="${col}"/>`;
  }

  const yPa = sy(uls.active.yPa_m);
  const paArrow = `
    <line x1="${f1(xB + 50)}" y1="${f1(yPa - 8)}" x2="${f1(xB + 14)}" y2="${f1(yPa)}" stroke="#C2410C" stroke-width="2" marker-end="url(#arrOrange)"/>
    <text x="${f1(xB + 53)}" y="${f1(yPa - 5)}" font-size="9" font-weight="700" font-family="ui-monospace, monospace" fill="#C2410C">Pah=${uls.active.Pah_kN}</text>
  `;

  const dims = `
    <line x1="${f1(xToe - 26)}" y1="${f1(yTop)}" x2="${f1(xToe - 26)}" y2="${f1(yBase)}" stroke="#475569" stroke-width="1"/>
    <text x="${f1(xToe - 30)}" y="${f1((yTop + yBase) / 2 + 3)}" text-anchor="end" font-size="9.5" font-weight="700" font-family="ui-monospace, monospace" fill="#1E293B">H=${g.H_m}m</text>
    <text x="${f1(xToe)}" y="${f1(yTop - 7)}" font-size="8.5" font-family="ui-monospace, monospace" fill="#334155">${g.nTiers} Tiers · Base Tilt=${g.baseTilt_deg}° · γ=${inputs.gammaGabion} kN/m³</text>
  `;

  const bearingSvg = drawBearingTrapezoid(xToe, xB, yBase, sls.qMax_trap, sls.qMin_trap, g.B_m, uls.Bprime_m, res.summary.pass);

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
  const W = 440, H = 265;
  const ep = res.earthPressure;
  const br = res.bearing;

  // Left panel: Active earth + water pressure profile
  const x0 = 56, yTop = 36, yBot = 215, hPx = yBot - yTop;
  const pMax = Math.max(10, ep.thrustF.pBot_kPa, ep.thrustF.pwBot_kPa);
  const wScale = 110 / pMax;
  const yWT = yBot - (ep.thrustF.Hw / Math.max(0.1, ep.H_m)) * hPx;
  const pTopW = ep.thrustF.pTop_kPa * wScale;
  const pWtW = ep.thrustF.pWT_kPa * wScale;
  const pBotW = ep.thrustF.pBot_kPa * wScale;
  const pwW = ep.thrustF.pwBot_kPa * wScale;

  const epSvg = `
    <text x="115" y="20" text-anchor="middle" font-size="10" font-weight="700" fill="#0F172A">Ch. 6 Factored Pressure Profile</text>
    <line x1="${x0}" y1="${yTop}" x2="${x0}" y2="${yBot}" stroke="#0F172A" stroke-width="2.2"/>
    <polygon points="${x0},${yTop} ${f1(x0 + pTopW)},${yTop} ${f1(x0 + pWtW)},${f1(yWT)} ${f1(x0 + pBotW)},${yBot} ${x0},${yBot}" fill="#EA580C" fill-opacity="0.2" stroke="#C2410C" stroke-width="1.5"/>
    ${ep.thrustF.Hw > 0.05 ? `<polygon points="${x0},${f1(yWT)} ${f1(x0 + pwW)},${yBot} ${x0},${yBot}" fill="#0284C7" fill-opacity="0.22" stroke="#0284C7" stroke-width="1.4"/>` : ''}
    <text x="${x0 - 6}" y="${f1((yTop + yBot) / 2)}" text-anchor="end" font-size="9" font-family="ui-monospace, monospace" fill="#334155">H=${ep.H_m}m</text>
    <text x="${f1(x0 + pBotW + 5)}" y="${yBot - 2}" font-size="8.5" font-weight="700" font-family="ui-monospace, monospace" fill="#C2410C">pa=${ep.thrustF.pBot_kPa}</text>
    <text x="115" y="238" text-anchor="middle" font-size="8.5" font-family="ui-monospace, monospace" fill="#C2410C">Pah=${ep.thrustF.Pah_kN} · Pw=${ep.thrustF.Pw_kN} kN/m</text>
    <text x="115" y="252" text-anchor="middle" font-size="8.5" font-family="ui-monospace, monospace" fill="#475569">Ka(CK)=${ep.ckA_f.Ka} · Kp(CK)=${ep.ckP_f.Kp}</text>
  `;

  // Right panel: Vesić Bearing Capacity & Effective Width B'
  const bxL = 250, bxW = 150, byBase = 138;
  const bpW = Math.max(16, (br.Bprime_m / Math.max(0.1, br.B_m)) * bxW);
  const barCol = br.passBearing ? '#0F766E' : '#DC2626';
  const loadRatio = Math.min(1.0, br.qApplied_kPa / Math.max(1, br.vesicF.qUlt_kPa));

  const brSvg = `
    <line x1="224" y1="16" x2="224" y2="252" stroke="#CBD5E1" stroke-dasharray="3,3"/>
    <text x="330" y="20" text-anchor="middle" font-size="10" font-weight="700" fill="#0F172A">Ch. 9 Vesić Bearing (B'=${br.Bprime_m}m)</text>
    <rect x="${bxL}" y="${byBase - 24}" width="${bxW}" height="24" fill="url(#rcFill)" stroke="#0F172A" stroke-width="1.6"/>
    <line x1="${f1(bxL + bpW / 2)}" y1="${byBase - 68}" x2="${f1(bxL + bpW / 2)}" y2="${byBase - 26}" stroke="#0F172A" stroke-width="2" marker-end="url(#arrDark)"/>
    <text x="${f1(bxL + bpW / 2 + 6)}" y="${byBase - 52}" font-size="8.5" font-weight="700" font-family="ui-monospace, monospace" fill="#0F172A">V=${br.V_kN}</text>
    <text x="${f1(bxL + bpW / 2 + 6)}" y="${byBase - 40}" font-size="8.5" font-family="ui-monospace, monospace" fill="#C2410C">H=${br.H_load_kN}</text>
    <rect x="${bxL}" y="${byBase}" width="${f1(bpW)}" height="28" fill="${barCol}" fill-opacity="0.2" stroke="${barCol}" stroke-width="1.4"/>
    <text x="${f1(bxL + bpW / 2)}" y="${byBase + 17}" text-anchor="middle" font-size="8.5" font-weight="700" font-family="ui-monospace, monospace" fill="${barCol}">qd=${br.qApplied_kPa} kPa</text>
    <rect x="250" y="186" width="150" height="14" rx="4" fill="#E2E8F0"/>
    <rect x="250" y="186" width="${f1(150 * loadRatio)}" height="14" rx="4" fill="${barCol}"/>
    <text x="325" y="218" text-anchor="middle" font-size="8.5" font-weight="700" font-family="ui-monospace, monospace" fill="${barCol}">q_ult,f = ${br.vesicF.qUlt_kPa} kPa (UR=${br.urBearing})</text>
    <text x="325" y="234" text-anchor="middle" font-size="8.5" font-family="ui-monospace, monospace" fill="#475569">Lumped FOS = ${br.fosBearing} (vs ≥ 3.0)</text>
    <text x="325" y="250" text-anchor="middle" font-size="8.5" font-family="ui-monospace, monospace" fill="#475569">e = ${br.eB_m} m vs B/6 = ${br.eccLim_m} m</text>
  `;

  return `<svg viewBox="0 0 ${W} ${H}" class="cad-svg">${GEO_DEFS}<rect width="${W}" height="${H}" fill="url(#draftGrid)" rx="6"/>${epSvg}${brSvg}</svg>`;
}
