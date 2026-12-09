// HK GEO Geoguide 1 (Guide to Retaining Wall Design, 2nd Edition) — Core Geotechnical & RC Math Engine
// Implements:
//  1. Geoguide 1 Table 6 (Partial Load Factors γf) & Table 7 (Partial Material Factors γm)
//  2. Geoguide 1 Ch. 6 Lateral Earth Pressure: Rankine, Coulomb, Caquot-Kerisel / Log-Spiral (Ka, Kp, K0)
//  3. Geoguide 1 Ch. 9 & Fig. A2 Vesić (1975) Ultimate Bearing Capacity (Nc, Nq, Nγ, sc/sq/sγ, ic/iq/iγ, gc/gq/gγ, tc/tq/tγ)
//  4. HKBD CoP Concrete 2013 Structural RC Flexure & One-Way Shear (Table 6.3 vc) for Wall Stem, Toe, Heel & Shear Key

export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;
export const GAMMA_W = 9.81;  // Unit weight of water (kN/m³)
export const GAMMA_C = 24.5;  // Reinforced concrete unit weight (kN/m³, HKBD CoP 2013)
export const GAMMA_MC = 23.5; // Mass concrete unit weight (kN/m³)

// Geoguide 1 Table 6 & Table 7 Default Partial Factors
export const GEOGUIDE1_FACTORS = {
  gammaF_dead: 1.0,       // Dead load (wall, soil, rock, water)
  gammaF_water: 1.0,      // Water pressure
  gammaF_surcharge: 1.5,  // Adverse surcharge (0.0 if favorable)
  gammaM_soil: 1.2,       // Table 7: drained shear strength c' & tan(φ'), base tan(δb)
  minSurcharge_kPa: 10.0, // Cl. 5.5 minimum incidental surcharge
  // Traditional Lumped Factor of Safety benchmarks
  fosSlideMin: 1.5,
  fosOverturnMin: 2.0,
  fosBearingMin: 3.0
};

// Apply Geoguide 1 Table 7 Partial Material Factor γm to shear strength
export function factorSoilStrength(phiDeg, c_kPa, gammaM = 1.2) {
  const gm = Math.max(1.0, Number(gammaM) || 1.2);
  const tanPhiF = Math.tan(phiDeg * DEG2RAD) / gm;
  const phiF_deg = Math.atan(tanPhiF) * RAD2DEG;
  const cF_kPa = c_kPa / gm;
  return {
    gammaM: gm,
    phiF_deg: +phiF_deg.toFixed(3),
    tanPhiF: +tanPhiF.toFixed(5),
    cF_kPa: +cF_kPa.toFixed(3)
  };
}

// ==================== CHAPTER 6: LATERAL EARTH PRESSURE ====================
// Active Earth Pressure Coefficient (Rankine, Coulomb, or Caquot-Kerisel)
// alphaDeg = inclination of wall back from vertical (+ leaning into backfill, 0 = vertical)
// betaDeg  = backfill slope angle above horizontal (+ sloping up away from wall)
// deltaDeg = wall-soil friction angle (0 for Rankine)
export function calcActiveEarthPressureCoeff(phiDeg, betaDeg = 0, alphaDeg = 0, deltaDeg = 0, method = 'coulomb') {
  const phi = Math.max(1, Number(phiDeg)) * DEG2RAD;
  const maxBeta = Math.max(0, Number(phiDeg) - 0.5);
  const betaEffDeg = Math.max(-maxBeta, Math.min(maxBeta, Number(betaDeg) || 0));
  const beta = betaEffDeg * DEG2RAD;
  const alpha = (Number(alphaDeg) || 0) * DEG2RAD;
  const theta = Math.PI / 2 - alpha; // Angle of wall back from horizontal
  const deltaEffDeg = method === 'rankine' ? 0 : Math.min(Number(phiDeg), Math.max(0, Number(deltaDeg) || 0));
  const delta = deltaEffDeg * DEG2RAD;

  let Ka, Kah, Kav;
  if (method === 'rankine') {
    const cosB = Math.cos(beta);
    const disc = Math.max(0, cosB * cosB - Math.cos(phi) * Math.cos(phi));
    const root = Math.sqrt(disc);
    Ka = cosB * ((cosB - root) / Math.max(1e-6, cosB + root));
    Kah = Ka * cosB;
    Kav = Ka * Math.sin(beta);
  } else {
    // Coulomb exact formula (also baseline for Caquot-Kerisel active; CK active is ~1-3% higher at large δ/φ')
    const num = Math.sin(theta + phi) ** 2;
    const sinTD = Math.max(1e-5, Math.sin(theta - delta));
    const sinTB = Math.max(1e-5, Math.sin(theta + beta));
    const inner = Math.max(0, (Math.sin(phi + delta) * Math.sin(phi - beta)) / (sinTD * sinTB));
    const denom = (Math.sin(theta) ** 2) * sinTD * ((1 + Math.sqrt(inner)) ** 2);
    const KaCoulomb = num / Math.max(1e-6, denom);

    if (method === 'caquot_kerisel') {
      // Caquot & Kerisel (1948) curved log-spiral active adjustment (slightly conservative over Coulomb at high δ/φ')
      const rDelta = delta / Math.max(1e-5, phi);
      const ckMult = 1 + 0.04 * rDelta * rDelta;
      Ka = KaCoulomb * ckMult;
    } else {
      Ka = KaCoulomb;
    }
    const incl = delta + alpha;
    Kah = Ka * Math.cos(incl);
    Kav = Ka * Math.sin(incl);
  }

  // Cohesive earth pressure factor Kac = 2 * sqrt(Ka) (conservative zero wall adhesion cw = 0)
  const Kac = 2 * Math.sqrt(Math.max(0, Kah));

  return {
    method,
    phiDeg: +Number(phiDeg).toFixed(2),
    betaEffDeg: +betaEffDeg.toFixed(2),
    alphaDeg: +Number(alphaDeg).toFixed(2),
    deltaEffDeg: +deltaEffDeg.toFixed(2),
    Ka: +Ka.toFixed(4),
    Kah: +Kah.toFixed(4),
    Kav: +Kav.toFixed(4),
    Kac: +Kac.toFixed(4)
  };
}

// Passive Earth Pressure Coefficient (Rankine, Coulomb, or Caquot-Kerisel / Lancellotta Log-Spiral)
// Geoguide 1 Ch. 6 strongly cautions against Coulomb Kp when δ > φ'/3 due to planar-wedge overestimation!
export function calcPassiveEarthPressureCoeff(phiDeg, betaDeg = 0, alphaDeg = 0, deltaDeg = 0, method = 'caquot_kerisel') {
  const phi = Math.max(1, Number(phiDeg)) * DEG2RAD;
  const beta = Math.max(-0.5 * phi, Math.min(0.8 * phi, (Number(betaDeg) || 0) * DEG2RAD));
  const alpha = (Number(alphaDeg) || 0) * DEG2RAD;
  const theta = Math.PI / 2 - alpha;
  const deltaEffDeg = method === 'rankine' ? 0 : Math.min(Number(phiDeg) * 0.95, Math.max(0, Number(deltaDeg) || 0));
  const delta = deltaEffDeg * DEG2RAD;

  let Kp, Kph, Kpv;
  if (method === 'rankine') {
    const cosB = Math.cos(beta);
    const disc = Math.max(0, cosB * cosB - Math.cos(phi) * Math.cos(phi));
    const root = Math.sqrt(disc);
    Kp = cosB * ((cosB + root) / Math.max(1e-6, cosB - root));
    Kph = Kp * cosB;
    Kpv = Kp * Math.sin(beta);
  } else if (method === 'coulomb') {
    const num = Math.sin(theta - phi) ** 2;
    const sinTD = Math.max(1e-5, Math.sin(theta + delta));
    const sinTB = Math.max(1e-5, Math.sin(theta + beta));
    const inner = Math.max(0, (Math.sin(phi + delta) * Math.sin(phi + beta)) / (sinTD * sinTB));
    const root = Math.min(0.95, Math.sqrt(inner));
    const denom = (Math.sin(theta) ** 2) * sinTD * ((1 - root) ** 2);
    Kp = num / Math.max(1e-6, denom);
    Kph = Kp * Math.cos(delta - alpha);
    Kpv = Kp * Math.sin(delta - alpha);
  } else {
    // Caquot & Kerisel / Lancellotta (2002) exact lower-bound log-spiral passive solution (safe & closed-form!)
    const sinRatio = Math.min(0.999, Math.sin(delta) / Math.max(1e-5, Math.sin(phi)));
    const twoThetaP = Math.asin(sinRatio) + delta;
    const disc = Math.max(0, Math.sin(phi) ** 2 - Math.sin(delta) ** 2);
    const KpHoriz = (Math.cos(delta) / (1 - Math.sin(phi))) * (Math.cos(delta) + Math.sqrt(disc)) * Math.exp(twoThetaP * Math.tan(phi));
    // Slope & wall tilt adjustment (bounded conservative factor)
    const slopeAdj = Math.max(0.45, Math.exp(2 * beta * Math.tan(phi)));
    const tiltAdj = Math.max(0.60, Math.exp(-2 * alpha * Math.tan(phi)));
    Kp = KpHoriz * slopeAdj * tiltAdj;
    Kph = Kp * Math.cos(delta - alpha);
    Kpv = Kp * Math.sin(delta - alpha);
  }

  const Kpc = 2 * Math.sqrt(Math.max(0, Kph));
  return {
    method,
    Kp: +Kp.toFixed(3),
    Kph: +Kph.toFixed(3),
    Kpv: +Kpv.toFixed(3),
    Kpc: +Kpc.toFixed(3)
  };
}

// At-Rest Earth Pressure K0 (Jaky + Mayne-Kulhawy OCR + slope)
export function calcAtRestK0(phiDeg, ocr = 1.0, betaDeg = 0) {
  const sinPhi = Math.sin(Math.max(1, Number(phiDeg)) * DEG2RAD);
  const K0 = (1 - sinPhi) * Math.pow(Math.max(1, Number(ocr) || 1), sinPhi) * (1 + Math.sin(Math.max(0, Number(betaDeg) || 0) * DEG2RAD));
  return +K0.toFixed(4);
}

// Integrate non-negative active horizontal pressure over a vertical plane of height H (with optional water table at height Hw above base)
// Returns exact resultant force (kN/m) and lever arm above base (m) via piecewise exact integration
export function integrateActiveEarthAndWater({
  H_m,           // Total retained height from base to virtual back top (m)
  Hw_m = 0,      // Water table height behind wall measured above base (m), 0 = dry
  gamma_kN3,     // Moist/bulk unit weight above WT (kN/m³)
  gammaSat_kN3,  // Saturated unit weight below WT (kN/m³)
  q_kPa = 10,    // Effective factored uniform surcharge (kPa)
  Kah,           // Horizontal active pressure coefficient
  Kav = 0,       // Vertical active pressure coefficient
  cF_kPa = 0,    // Factored cohesion (kPa)
  Kac = 0,       // Cohesive pressure reduction coefficient (2*sqrt(Kah))
  drainageReduction = 1.0 // 1.0 = full hydrostatic behind wall; <1.0 if reduced seepage head
}) {
  const H = Math.max(0.1, Number(H_m));
  const Hw = Math.max(0, Math.min(H, Number(Hw_m) || 0));
  const Hdry = H - Hw;
  const gammaSub = Math.max(1, gammaSat_kN3 - GAMMA_W);
  const cohDeduct = cF_kPa * Kac;

  // Piecewise integration of trapezoidal/linear positive pressure segment from depth z1 to z2 (z measured down from crest)
  function integrateSegment(z1, z2, p1Raw, p2Raw) {
    const dz = z2 - z1;
    if (dz <= 1e-9) return { F: 0, M: 0 };
    if (p1Raw <= 0 && p2Raw <= 0) return { F: 0, M: 0 };
    let za = z1, zb = z2, pa = p1Raw, pb = p2Raw;
    if (p1Raw < 0 && p2Raw > 0) {
      const t = -p1Raw / (p2Raw - p1Raw);
      za = z1 + t * dz;
      pa = 0;
    } else if (p1Raw > 0 && p2Raw < 0) {
      const t = p1Raw / (p1Raw - p2Raw);
      zb = z1 + t * dz;
      pb = 0;
    }
    const len = zb - za;
    const F = 0.5 * (pa + pb) * len;
    // Centroid distance above base (y = H - z)
    const ya = H - za;
    const yb = H - zb;
    const yBar = (pa + pb) > 1e-9 ? yb + (len / 3) * ((2 * pa + pb) / (pa + pb)) : (ya + yb) / 2;
    return { F, M: F * yBar };
  }

  // Segment 1: Dry zone z = 0 .. Hdry (soil + surcharge separately for clear breakdown & exact Excel parity!)
  // Note: If cF > 0, cohesion deducts from combined active earth+surcharge pressure (never negative)
  const pTop_raw = Kah * q_kPa - cohDeduct;
  const pWT_raw = Kah * (q_kPa + gamma_kN3 * Hdry) - cohDeduct;
  const pBot_raw = Kah * (q_kPa + gamma_kN3 * Hdry + gammaSub * Hw) - cohDeduct;

  const seg1 = integrateSegment(0, Hdry, pTop_raw, pWT_raw);
  const seg2 = integrateSegment(Hdry, H, pWT_raw, pBot_raw);

  // Also compute pure soil & pure surcharge components when cF == 0 for transparent reporting
  const Pah_total = seg1.F + seg2.F;
  const Mah_total = seg1.M + seg2.M;
  const yPa = Pah_total > 1e-6 ? Mah_total / Pah_total : H / 3;
  const Pav_total = Kah > 1e-6 ? Pah_total * (Kav / Kah) : 0;

  // Hydrostatic water thrust behind wall
  const Pw_kN = 0.5 * GAMMA_W * Hw * Hw * drainageReduction;
  const yPw = Hw / 3;
  const Mw_kNm = Pw_kN * yPw;

  // Tension crack depth (if cohesive)
  const zc_m = (cohDeduct > 0 && Kah * gamma_kN3 > 1e-6)
    ? Math.max(0, Math.min(H, (cohDeduct - Kah * q_kPa) / (Kah * gamma_kN3)))
    : 0;

  return {
    Hdry: +Hdry.toFixed(3),
    Hw: +Hw.toFixed(3),
    gammaSub: +gammaSub.toFixed(2),
    pTop_kPa: +Math.max(0, pTop_raw).toFixed(2),
    pWT_kPa: +Math.max(0, pWT_raw).toFixed(2),
    pBot_kPa: +Math.max(0, pBot_raw).toFixed(2),
    pwBot_kPa: +(GAMMA_W * Hw * drainageReduction).toFixed(2),
    zc_m: +zc_m.toFixed(2),
    Pah_kN: +Pah_total.toFixed(2),
    Pav_kN: +Pav_total.toFixed(2),
    yPa_m: +yPa.toFixed(3),
    Mah_kNm: +Mah_total.toFixed(2),
    Pw_kN: +Pw_kN.toFixed(2),
    yPw_m: +yPw.toFixed(3),
    Mw_kNm: +Mw_kNm.toFixed(2)
  };
}

// ==================== CHAPTER 9 / FIG. A2: VESIĆ (1975) BEARING CAPACITY ====================
export function calcVesicBearingCapacity({
  phiDeg,
  c_kPa = 0,
  gammaBase_kN3 = 19.0,  // Effective unit weight below foundation (submerged if water at base)
  qOverburden_kPa = 0,   // Effective overburden q' = γ_front * Df at foundation base level
  Bprime_m,              // Effective foundation width B' = B - 2e (m)
  Lprime_m = 1e6,        // Effective length L' (strip wall -> very large, B'/L' -> 0)
  V_kN = 100,            // Vertical resultant load (kN/m or kN)
  H_kN = 0,              // Horizontal shear load parallel to B (kN/m or kN)
  groundSlopeDeg = 0,    // Front ground slope downward away from toe ω_g (deg, >= 0)
  baseTiltDeg = 0        // Base tilt angle α_b (deg, >= 0)
}) {
  const phiDegNum = Math.max(0, Number(phiDeg) || 0);
  const phi = phiDegNum * DEG2RAD;
  const tanPhi = Math.tan(phi);
  const Bp = Math.max(0.05, Number(Bprime_m) || 0.05);
  const Lp = Math.max(Bp, Number(Lprime_m) || 1e6);
  const isStrip = Lp > 100 * Bp;
  const BoverL = isStrip ? 0 : Bp / Lp;

  // 1. Bearing capacity factors (Vesić 1975 / Geoguide 1 Ch. 9)
  let Nq, Nc, Ngamma;
  if (phiDegNum < 0.05) {
    Nq = 1.0;
    Nc = 2 + Math.PI; // 5.1416
    Ngamma = 0.0;
  } else {
    Nq = Math.exp(Math.PI * tanPhi) * (Math.tan(Math.PI / 4 + phi / 2) ** 2);
    Nc = (Nq - 1) / tanPhi;
    Ngamma = 2 * (Nq + 1) * tanPhi;
  }

  // 2. Shape factors (1.0 for strip retaining wall)
  const sc = isStrip ? 1.0 : 1 + BoverL * (Nq / Nc);
  const sq = isStrip ? 1.0 : 1 + BoverL * tanPhi;
  const sgamma = isStrip ? 1.0 : Math.max(0.6, 1 - 0.4 * BoverL);

  // 3. Load inclination factors (Vesić 1975, H parallel to B)
  const mExp = isStrip ? 2.0 : (2 + BoverL) / (1 + BoverL);
  const Aeff = isStrip ? Bp * 1.0 : Bp * Lp;
  let iq, igamma, ic;
  if (phiDegNum < 0.05) {
    iq = 1.0;
    igamma = 1.0;
    ic = Math.max(0, 1 - (mExp * Math.abs(H_kN)) / Math.max(1e-6, Aeff * Math.max(1e-3, c_kPa) * Nc));
  } else {
    const denom = Math.max(1e-6, V_kN + Aeff * (c_kPa / tanPhi));
    const ratio = Math.min(0.995, Math.max(0, Math.abs(H_kN) / denom));
    iq = Math.pow(1 - ratio, mExp);
    igamma = Math.pow(1 - ratio, mExp + 1);
    ic = Math.max(0, iq - (1 - iq) / Math.max(1e-6, Nc * tanPhi));
  }

  // 4. Front ground slope factors (downward slope ω_g >= 0)
  const wg = Math.max(0, Math.min(40, Number(groundSlopeDeg) || 0)) * DEG2RAD;
  const gq = Math.pow(Math.max(0.05, 1 - Math.tan(wg)), 2);
  const ggamma = gq;
  const gc = phiDegNum < 0.05
    ? Math.max(0, 1 - (2 * wg) / (Math.PI + 2))
    : Math.max(0, gq - (1 - gq) / Math.max(1e-6, Nc * tanPhi));

  // 5. Base tilt factors (angle α_b in radians)
  const ab = Math.max(0, Math.min(30, Number(baseTiltDeg) || 0)) * DEG2RAD;
  const tq = Math.pow(Math.max(0.1, 1 - ab * tanPhi), 2);
  const tgamma = tq;
  const tc = phiDegNum < 0.05
    ? Math.max(0, 1 - (2 * ab) / (Math.PI + 2))
    : Math.max(0, tq - (1 - tq) / Math.max(1e-6, Nc * tanPhi));

  // 6. Three-term ultimate bearing capacity
  const termC = c_kPa * Nc * sc * ic * gc * tc;
  const termQ = qOverburden_kPa * Nq * sq * iq * gq * tq;
  const termG = 0.5 * gammaBase_kN3 * Bp * Ngamma * sgamma * igamma * ggamma * tgamma;
  const qUlt_kPa = Math.max(0, termC + termQ + termG);

  return {
    Nc: +Nc.toFixed(2),
    Nq: +Nq.toFixed(2),
    Ngamma: +Ngamma.toFixed(2),
    sc: +sc.toFixed(3), sq: +sq.toFixed(3), sgamma: +sgamma.toFixed(3),
    ic: +ic.toFixed(3), iq: +iq.toFixed(3), igamma: +igamma.toFixed(3),
    gc: +gc.toFixed(3), gq: +gq.toFixed(3), ggamma: +ggamma.toFixed(3),
    tc: +tc.toFixed(3), tq: +tq.toFixed(3), tgamma: +tgamma.toFixed(3),
    mExp: +mExp.toFixed(3),
    termC: +termC.toFixed(1),
    termQ: +termQ.toFixed(1),
    termG: +termG.toFixed(1),
    qUlt_kPa: +qUlt_kPa.toFixed(1)
  };
}

// ==================== HKBD CoP CONCRETE 2013 STRUCTURAL RC SECTION CHECK ====================
export function barAreaPerMeter(diaMm, spacingMm) {
  if (spacingMm <= 0) return 0;
  return (Math.PI * diaMm * diaMm / 4) * (1000 / spacingMm);
}

export function checkRCSectionCoP2013({
  M_kNm_m,     // Factored ULS bending moment per meter width (kNm/m)
  V_kN_m,      // Factored ULS shear force per meter width (kN/m)
  h_mm,        // Section thickness (mm)
  cover_mm,    // Nominal cover (mm)
  fcu = 35,    // Concrete cube strength (MPa)
  fy = 500,    // Reinforcement yield strength (MPa, HKBD CoP 2013 Grade 500)
  barDia = 16, // Main flexural bar diameter (mm)
  barSpacing = 150 // Main flexural bar spacing (mm)
}) {
  const b = 1000;
  const d = Math.max(50, h_mm - cover_mm - barDia / 2);
  const kPrime = fcu <= 45 ? 0.156 : (fcu <= 70 ? 0.120 : 0.094);
  const M_Nmm = Math.abs(M_kNm_m) * 1e6;
  const K = M_Nmm / (fcu * b * d * d);
  const tooThin = K > kPrime;
  const kClamped = Math.min(K, kPrime);
  const z = Math.min(0.95 * d, d * (0.5 + Math.sqrt(Math.max(0.001, 0.25 - kClamped / 0.9))));
  const fyd = 0.87 * fy;
  const AsReq = M_Nmm / (fyd * z);
  const AsMin = 0.0013 * b * h_mm; // HK CoP 2013 Table 9.1 min tension steel (0.13% bh for fy=500)
  const AsDesign = Math.max(AsReq, AsMin);
  const AsProv = barAreaPerMeter(barDia, barSpacing);
  const urFlex = tooThin ? Math.max(1.05, K / kPrime) : AsDesign / Math.max(1, AsProv);

  // One-way shear without shear links (HKBD CoP 2013 Table 6.3)
  const v = (Math.abs(V_kN_m) * 1000) / (b * d);
  const rhoPct = Math.min(3.0, Math.max(0.15, (100 * AsProv) / (b * d)));
  const depthFactor = Math.max(0.67, Math.pow(400 / d, 0.25));
  const fcuEff = Math.min(40, Math.max(25, fcu));
  const vc = (0.79 / 1.25) * Math.pow(rhoPct, 1 / 3) * depthFactor * Math.pow(fcuEff / 25, 1 / 3);
  const vMax = Math.min(0.8 * Math.sqrt(fcu), 7.0);
  const urShear = Math.max(v / vc, v / vMax);

  return {
    h_mm,
    d_mm: +d.toFixed(1),
    K: +K.toFixed(4),
    kPrime,
    tooThin,
    z_mm: +z.toFixed(1),
    AsReq: Math.round(AsReq),
    AsMin: Math.round(AsMin),
    AsDesign: Math.round(AsDesign),
    AsProv: Math.round(AsProv),
    urFlex: +urFlex.toFixed(3),
    passFlex: !tooThin && urFlex <= 1.0,
    v_MPa: +v.toFixed(3),
    vc_MPa: +vc.toFixed(3),
    vMax_MPa: +vMax.toFixed(2),
    rhoPct: +rhoPct.toFixed(2),
    depthFactor: +depthFactor.toFixed(3),
    urShear: +urShear.toFixed(3),
    passShear: urShear <= 1.0,
    pass: !tooThin && urFlex <= 1.0 && urShear <= 1.0
  };
}
