// Automated Verification Suite for HK GEO Geoguide 1 Retaining Wall Design Web App
// Run with: /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -m verify_geoguide1.mjs

import {
  GEOGUIDE1_FACTORS, factorSoilStrength, calcActiveEarthPressureCoeff,
  calcPassiveEarthPressureCoeff, calcAtRestK0, calcVesicBearingCapacity,
  checkRCSectionCoP2013
} from './js/geoCore.js';
import { checkCantileverWallGG1 } from './js/cantileverEngine.js';
import { checkGravityWallGG1 } from './js/gravityEngine.js';
import { checkGabionWallGG1 } from './js/gabionEngine.js';
import { checkGeotechReferenceGG1 } from './js/referenceEngine.js';
import {
  renderCantileverSVG, renderGravitySVG, renderGabionSVG, renderReferenceSVG
} from './js/geoSvg.js';
import { I18N } from './js/i18n.js';
import { buildGeoguide1CalcXlsx } from './js/exportExcel.js';

let passed = 0, failed = 0;
function assert(cond, msg) {
  if (cond) passed++;
  else {
    failed++;
    print(`FAIL: ${msg}`);
  }
}
function near(a, b, tol, msg) {
  assert(Math.abs(a - b) <= tol, `${msg} (got ${a}, expected ${b} ± ${tol})`);
}
function assertCleanSVG(svg, label) {
  assert(typeof svg === 'string' && svg.includes('<svg'), `${label} renders`);
  assert(!svg.includes('NaN'), `${label} contains no NaN`);
  assert(!svg.includes('undefined'), `${label} contains no undefined`);
  assert(!svg.includes('Infinity'), `${label} contains no Infinity`);
}

// ==================== 1. GEOGUIDE 1 CORE INVARIANTS ====================
near(GEOGUIDE1_FACTORS.gammaM_soil, 1.2, 1e-6, 'Table 7 default gammaM = 1.2');
near(GEOGUIDE1_FACTORS.gammaF_surcharge, 1.5, 1e-6, 'Table 6 adverse surcharge gammaF = 1.5');
near(GEOGUIDE1_FACTORS.minSurcharge_kPa, 10.0, 1e-6, 'Cl. 5.5 minimum surcharge = 10 kPa');

// Factored soil strength: phi=35°, c=12 kPa, gammaM=1.2
const sf = factorSoilStrength(35, 12, 1.2);
near(sf.tanPhiF, Math.tan(35 * Math.PI / 180) / 1.2, 1e-4, 'tan(phi_f) = tan(35)/1.2');
near(sf.phiF_deg, 30.26, 0.05, 'phi_f(35, 1.2) = 30.26°');
near(sf.cF_kPa, 10.0, 1e-4, 'c_f(12, 1.2) = 10.0 kPa');

// Rankine Ka & Kp at phi=30°, beta=0 -> exact 1/3 and 3.0
const rkA = calcActiveEarthPressureCoeff(30, 0, 0, 0, 'rankine');
const rkP = calcPassiveEarthPressureCoeff(30, 0, 0, 0, 'rankine');
near(rkA.Ka, 1 / 3, 0.001, 'Rankine Ka(30°, 0) = 0.3333');
near(rkP.Kp, 3.0, 0.01, 'Rankine Kp(30°, 0) = 3.00');

// Caquot-Kerisel passive Kp < Coulomb Kp at high wall friction delta = 2/3 phi (Geoguide 1 safety!)
const cbP = calcPassiveEarthPressureCoeff(35, 0, 0, 35 * 2 / 3, 'coulomb');
const ckP = calcPassiveEarthPressureCoeff(35, 0, 0, 35 * 2 / 3, 'caquot_kerisel');
assert(ckP.Kp < cbP.Kp && ckP.Kp > rkP.Kp, `Caquot-Kerisel Kp (${ckP.Kp}) safely below Coulomb (${cbP.Kp})`);

// At-Rest K0 at phi=30°, OCR=1 -> 0.50
near(calcAtRestK0(30, 1.0, 0), 0.50, 0.001, 'Jaky K0(30°, OCR=1) = 0.50');

// Vesić (1975) Bearing Capacity at phi=30° -> Nq=18.40, Nc=30.14, Ngamma=22.40
const v30 = calcVesicBearingCapacity({ phiDeg: 30, c_kPa: 0, gammaBase_kN3: 20, qOverburden_kPa: 20, Bprime_m: 2.0, V_kN: 200, H_kN: 0 });
near(v30.Nq, 18.40, 0.05, 'Vesić Nq(30°) = 18.40');
near(v30.Nc, 30.14, 0.05, 'Vesić Nc(30°) = 30.14');
near(v30.Ngamma, 22.40, 0.05, 'Vesić Ngamma(30°) = 22.40');
near(v30.qUlt_kPa, 20 * 18.40 + 0.5 * 20 * 2.0 * 22.40, 1.5, 'Vesić strip vertical q_ult exact');

// Inclination reduces bearing capacity strongly
const v30Incl = calcVesicBearingCapacity({ phiDeg: 30, c_kPa: 0, gammaBase_kN3: 20, qOverburden_kPa: 20, Bprime_m: 2.0, V_kN: 200, H_kN: 60 });
assert(v30Incl.iq < 0.55 && v30Incl.igamma < v30Incl.iq && v30Incl.qUlt_kPa < v30.qUlt_kPa * 0.55, 'Load inclination H=60 reduces Vesić q_ult');

// HKBD CoP Concrete 2013 RC check (C35, fy=500, h=450, c=50, T20@150)
const rcTest = checkRCSectionCoP2013({ M_kNm_m: 180, V_kN_m: 120, h_mm: 450, cover_mm: 50, fcu: 35, fy: 500, barDia: 20, barSpacing: 150 });
assert(rcTest.pass && rcTest.kPrime === 0.156, 'HKBD CoP 2013 stem section passes');

// ==================== 2. MODULE 1: RC CANTILEVER WALL ====================
const cantIn = {
  ref: 'RW-1', H_m: 4.5, tBase_m: 0.55, tTop_m: 0.30, tBot_m: 0.45,
  Btoe_m: 1.00, Bheel_m: 2.25, Df_m: 1.00, keyDepth_m: 0.0, keyWidth_m: 0.45,
  beta_deg: 10, frontSlope_deg: 0, gammaBack: 19.0, gammaSatBack: 20.5, phiBack_deg: 36, cBack_kPa: 0,
  gammaFound: 19.5, phiFound_deg: 36, cFound_kPa: 5, deltaBaseRatio: 0.90,
  Hw_m: 0.8, drainageWeep: true, qSurcharge_kPa: 10.0,
  epMethod: 'rankine', deltaBackRatio: 0.5, gammaM: 1.2, gammaF_q: 1.5, includePassive: false,
  fcu: 35, fy: 500, cover_mm: 50, stemDia: 20, stemSpacing: 150, toeDia: 16, toeSpacing: 150, heelDia: 16, heelSpacing: 150
};
const cantRes = checkCantileverWallGG1(cantIn);
assert(cantRes.summary.pass, 'Cantilever RW-1 passes all Geoguide 1 + CoP 2013 checks');
assert(cantRes.uls.W_qHeel === 0, 'Table 6: Favorable stabilizing surcharge on heel = 0 at ULS');
assert(cantRes.sls.W_qHeel > 0, 'SLS includes characteristic surcharge on heel');
assert(cantRes.lumped.fosSlide >= 1.5 && cantRes.lumped.fosOverturn >= 2.0 && cantRes.lumped.fosBearing >= 3.0, 'RW-1 satisfies traditional Lumped FOS (1.5/2.0/3.0)');
assertCleanSVG(renderCantileverSVG(cantIn, cantRes), 'Cantilever SVG');

// Low surcharge warning (< 10 kPa)
const cantLowQ = checkCantileverWallGG1({ ...cantIn, qSurcharge_kPa: 5 });
assert(cantLowQ.surchargeWarn === true, 'Cl. 5.5 flags surcharge < 10 kPa');

// ==================== 3. MODULE 2: MASS CONCRETE GRAVITY WALL ====================
const gravIn = {
  ref: 'GW-1', H_m: 3.5, bTop_m: 0.60, B_m: 2.30, frontBatter_m: 0.40,
  Df_m: 0.80, baseTilt_deg: 0, beta_deg: 10, frontSlope_deg: 0, gammaWall: 23.5, fcu: 25,
  gammaBack: 19.0, gammaSatBack: 20.5, phiBack_deg: 36, cBack_kPa: 0,
  gammaFound: 19.5, phiFound_deg: 36, cFound_kPa: 5, deltaWallRatio: 0.67, deltaBaseRatio: 0.90,
  Hw_m: 0.5, drainageWeep: true, qSurcharge_kPa: 10.0,
  epMethod: 'coulomb', gammaM: 1.2, gammaF_q: 1.5, includePassive: false
};
const gravRes = checkGravityWallGG1(gravIn);
assert(gravRes.summary.pass, 'Gravity GW-1 passes all Geoguide 1 checks');
assert(gravRes.sls.passEcc && gravRes.sls.qMin_trap >= 0, 'Gravity GW-1 maintains zero base tension (middle-third)');
assertCleanSVG(renderGravitySVG(gravIn, gravRes), 'Gravity SVG');

// Base tilt improves sliding stability
const gravTilted = checkGravityWallGG1({ ...gravIn, baseTilt_deg: 6.0 });
assert(gravTilted.uls.urSlide < gravRes.uls.urSlide, '6° base tilt improves sliding UR');

// ==================== 4. MODULE 3: STEPPED GABION WALL ====================
const gabIn = {
  ref: 'GAB-1', nTiers: 4, tierH_m: 1.0, baseWidth_m: 2.8, topWidth_m: 1.2,
  stepFace: 'front', baseTilt_deg: 6.0, Df_m: 0.60, beta_deg: 10, frontSlope_deg: 0,
  gammaGabion: 17.5, phiGabion_deg: 38, cGabion_kPa: 10,
  gammaBack: 19.0, gammaSatBack: 20.5, phiBack_deg: 35, cBack_kPa: 0,
  gammaFound: 19.5, phiFound_deg: 35, cFound_kPa: 5, deltaBaseRatio: 0.90, deltaWallRatio: 0.75,
  Hw_m: 0.0, qSurcharge_kPa: 10.0, gammaM: 1.2, gammaF_q: 1.5
};
const gabRes = checkGabionWallGG1(gabIn);
assert(gabRes.summary.pass, '4-Tier Gabion GAB-1 passes external & internal checks');
assert(gabRes.internal.joints.length === 3, '4-Tier gabion checks all 3 internal inter-tier joints');
assertCleanSVG(renderGabionSVG(gabIn, gabRes), 'Gabion SVG');

// ==================== 5. MODULE 4: REFERENCE TOOLBOX ====================
const refIn = {
  ref: 'GEO-REF-1', phi_deg: 36, c_kPa: 5, gamma_kN3: 19.0, gammaSat_kN3: 20.5,
  beta_deg: 15, alpha_deg: 0, deltaRatio: 0.67, ocr: 1.0, H_m: 4.5, Hw_m: 1.0,
  qSurcharge_kPa: 10.0, gammaM: 1.2, gammaF_q: 1.5,
  B_m: 3.0, L_m: 30.0, Df_m: 1.0, V_kN: 320, H_load_kN: 95, eB_m: 0.35, groundSlope_deg: 0, baseTilt_deg: 0
};
const refRes = checkGeotechReferenceGG1(refIn);
assert(refRes.summary.pass, 'Reference GEO-REF-1 passes bearing & eccentricity');
assertCleanSVG(renderReferenceSVG(refIn, refRes), 'Reference SVG');

// ==================== 6. i18n PARITY & EXCEL (.XLSX) EXPORT ====================
const enKeys = Object.keys(I18N.en).sort();
const zhKeys = Object.keys(I18N.zh).sort();
assert(enKeys.length === zhKeys.length && enKeys.every((k, i) => k === zhKeys[i]), 'i18n EN & ZH 100% key parity');

const cases = [
  ['cantilever', cantIn, cantRes],
  ['gravity', gravIn, gravRes],
  ['gabion', gabIn, gabRes],
  ['reference', refIn, refRes]
];
for (const [mod, inp, res] of cases) {
  for (const lang of ['en', 'zh']) {
    const out = buildGeoguide1CalcXlsx(mod, inp, res, lang);
    assert(out.bytes instanceof Uint8Array && out.bytes.length > 5000, `${mod} (${lang}) xlsx > 5KB`);
    assert(out.bytes[0] === 0x50 && out.bytes[1] === 0x4B, `${mod} (${lang}) valid ZIP PK signature`);
    assert(out.filename.startsWith(`Geoguide_1_${mod.toUpperCase()}_`) && out.filename.endsWith('.xlsx'), `${mod} (${lang}) valid filename`);
    assert(out.sheetNames.length === 2, `${mod} (${lang}) has 2 worksheets`);
  }
}

print(`\n=== HK GEO Geoguide 1 Verification: ${passed} passed, ${failed} failed ===`);
if (failed > 0) throw new Error(`${failed} verification assertions failed`);
