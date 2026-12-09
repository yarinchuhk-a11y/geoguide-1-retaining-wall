// HK GEO Geoguide 1 (2nd Edition, Chapter 9) — Mass Concrete / Masonry Gravity Retaining Wall Engine
// Covers:
//  1. Trapezoidal / Battered Gravity Wall with optional Back-Tilted Base (ω)
//  2. Coulomb / Caquot–Kerisel Active Earth Pressure with Wall Friction δ on Battered Rear Face
//  3. Geoguide 1 Partial Factor ULS (Sliding Cl. 9.3.1 cb=0, Overturning, Vesić Bearing)
//  4. SLS Middle-Third Eccentricity (e <= B/6), Reference Lumped FOS (non-governing) & Internal Concrete Stress Check

import {
  DEG2RAD, RAD2DEG, GAMMA_W, GAMMA_MC, GEOGUIDE1_FACTORS,
  factorSoilStrength, calcActiveEarthPressureCoeff, calcPassiveEarthPressureCoeff,
  integrateActiveEarthAndWater, calcVesicBearingCapacity
} from './geoCore.js';

function validateGravityInputs(d) {
  const errs = [];
  if (!(d.H_m > 0)) errs.push('Wall height H must be > 0 m (牆高 H 必須 > 0 m).');
  if (!(d.B_m > 0)) errs.push('Base width B must be > 0 m (底寬 B 必須 > 0 m).');
  if (!(d.bTop_m > 0)) errs.push('Crest width b_top must be > 0 m (頂寬 b_top 必須 > 0 m).');
  if (d.frontBatter_m < 0) errs.push('Front batter cannot be negative (前坡收分不可為負數).');
  if (d.bTop_m + d.frontBatter_m > d.B_m) errs.push(`Crest (${d.bTop_m} m) + front batter (${d.frontBatter_m} m) exceeds base width B (${d.B_m} m) (頂寬加前坡收分不可超過底寬).`);
  if (d.Df_m < 0 || d.baseTilt_deg < 0 || d.beta_deg < 0 || d.frontSlope_deg < 0) errs.push('Embedment, base tilt, and slope angles cannot be negative (埋深、傾角及坡角不可為負數).');
  if (!(d.gammaWall > 0) || !(d.fcu > 0)) errs.push('Wall unit weight and concrete strength must be > 0 (牆體重度及強度必須 > 0).');
  if (!(d.phiBack_deg > 0) || !(d.phiFound_deg > 0)) errs.push('Soil friction angles φ\' must be > 0° (內摩擦角必須 > 0°).');
  if (d.cBack_kPa < 0 || d.cFound_kPa < 0 || d.Hw_m < 0 || d.qSurcharge_kPa < 0) errs.push('Cohesion, water height Hw, and surcharge q cannot be negative (黏聚力、水位及超載不可為負數).');
  if (d.gammaM < 1.0 || d.gammaF_q < 1.0) errs.push('Partial factors must be ≥ 1.0 (分項係數必須 ≥ 1.0).');
  return errs;
}

function calcEdgeBearingPressures(V_net, B_m, ecc_m) {
  const inMiddleThird = Math.abs(ecc_m) <= B_m / 6 + 1e-6;
  let qToe_kPa, qHeel_kPa;
  if (V_net <= 0) {
    qToe_kPa = 9999; qHeel_kPa = 0;
  } else if (inMiddleThird) {
    qToe_kPa = (V_net / B_m) * (1 + (6 * ecc_m) / B_m);
    qHeel_kPa = (V_net / B_m) * (1 - (6 * ecc_m) / B_m);
  } else if (ecc_m >= 0) {
    qToe_kPa = (2 * V_net) / Math.max(0.05, 3 * (B_m / 2 - ecc_m));
    qHeel_kPa = 0;
  } else {
    qToe_kPa = 0;
    qHeel_kPa = (2 * V_net) / Math.max(0.05, 3 * (B_m / 2 - Math.abs(ecc_m)));
  }
  return {
    inMiddleThird,
    qToe_kPa: +qToe_kPa.toFixed(1),
    qHeel_kPa: +qHeel_kPa.toFixed(1),
    qMax_trap: +Math.max(qToe_kPa, qHeel_kPa).toFixed(1),
    qMin_trap: +Math.min(qToe_kPa, qHeel_kPa).toFixed(1)
  };
}

export function checkGravityWallGG1(inputs) {
  const {
    ref = 'GW-1',
    H_m = 3.5,
    bTop_m = 0.60,
    B_m = 2.10,
    frontBatter_m = 0.35,
    Df_m = 0.75,
    baseTilt_deg = 0,
    beta_deg = 10,
    frontSlope_deg = 0,
    gammaWall = GAMMA_MC,
    fcu = 25,
    gammaBack = 19.0,
    gammaSatBack = 20.5,
    phiBack_deg = 35,
    cBack_kPa = 0,
    gammaFound = 19.5,
    phiFound_deg = 35,
    cFound_kPa = 0,
    deltaWallRatio = 0.67,
    deltaBaseRatio = 0.85,
    Hw_m = 0.6,
    qSurcharge_kPa = 10.0,
    epMethod = 'coulomb',
    gammaM = 1.2,
    gammaF_q = 1.5,
    includePassive = false
  } = inputs;

  const validationErrors = validateGravityInputs({
    H_m, bTop_m, B_m, frontBatter_m, Df_m, baseTilt_deg, beta_deg, frontSlope_deg,
    gammaWall, fcu, phiBack_deg, phiFound_deg, cBack_kPa, cFound_kPa, Hw_m, qSurcharge_kPa, gammaM, gammaF_q
  });
  if (validationErrors.length > 0) {
    return {
      element: 'gravity',
      invalid: true,
      validationErrors,
      summary: { pass: false, maxUR: null, governingCheck: 'Invalid Input Parameters' }
    };
  }

  const rearBatter_m = +(B_m - bTop_m - frontBatter_m).toFixed(3);
  const alphaBack_deg = +(Math.atan2(rearBatter_m, H_m) * RAD2DEG).toFixed(2);
  const HwEff = Math.max(0, Math.min(H_m, Hw_m));
  const tiltRad = baseTilt_deg * DEG2RAD;

  const W_frontTri = gammaWall * 0.5 * frontBatter_m * H_m;
  const x_frontTri = (2 / 3) * frontBatter_m;
  const W_core = gammaWall * bTop_m * H_m;
  const x_core = frontBatter_m + bTop_m / 2;
  const W_rearTri = gammaWall * 0.5 * rearBatter_m * H_m;
  const x_rearTri = frontBatter_m + bTop_m + rearBatter_m / 3;

  const W_wall = W_frontTri + W_core + W_rearTri;
  const M_wall = W_frontTri * x_frontTri + W_core * x_core + W_rearTri * x_rearTri;

  // Geoguide 1 Ch. 5 Cl. 5.3, Ch. 7 Cl. 7.3 & Ch. 9 Cl. 9.2: full hydrostatic uplift at heel (linear to 0 at drained toe)
  const uHeel_kPa = GAMMA_W * HwEff;
  const U_uplift_kN = 0.5 * uHeel_kPa * B_m;
  const M_uplift_kNm = U_uplift_kN * ((2 / 3) * B_m);

  function evaluateState(usePartialFactors) {
    const gm = usePartialFactors ? gammaM : 1.0;
    const gfQ = usePartialFactors ? gammaF_q : 1.0;

    const backSoil = factorSoilStrength(phiBack_deg, cBack_kPa, gm);
    const foundSoil = factorSoilStrength(phiFound_deg, cFound_kPa, gm);
    const tanDeltaBaseF = (Math.tan(phiFound_deg * DEG2RAD) * deltaBaseRatio) / gm;
    const deltaBaseF_deg = Math.atan(tanDeltaBaseF) * RAD2DEG;
    const deltaWallF = epMethod === 'rankine' ? 0 : Math.min(backSoil.phiF_deg, backSoil.phiF_deg * deltaWallRatio);

    const epActive = calcActiveEarthPressureCoeff(backSoil.phiF_deg, beta_deg, alphaBack_deg, deltaWallF, epMethod);
    const active = integrateActiveEarthAndWater({
      H_m,
      Hw_m: HwEff,
      gamma_kN3: gammaBack,
      gammaSat_kN3: gammaSatBack,
      q_kPa: gfQ * qSurcharge_kPa,
      Kah: epActive.Kah,
      Kav: epActive.Kav,
      cF_kPa: backSoil.cF_kPa,
      Kac: epActive.Kac,
      drainageReduction: 1.0
    });

    const x_pa = frontBatter_m + bTop_m + rearBatter_m * (1 - active.yPa_m / H_m);

    const epPassive = calcPassiveEarthPressureCoeff(foundSoil.phiF_deg, -frontSlope_deg, 0, Math.min(foundSoil.phiF_deg * 0.5, deltaBaseF_deg), 'caquot_kerisel');
    const gammaFrontSub = HwEff > 0 ? Math.max(1, gammaFound - GAMMA_W) : gammaFound;
    const Pp_mob = includePassive
      ? 0.5 * (0.5 * epPassive.Kph * gammaFrontSub * Df_m * Df_m + epPassive.Kpc * foundSoil.cF_kPa * Df_m)
      : 0;

    const V_net = W_wall + active.Pav_kN - U_uplift_kN;
    const H_drive = active.Pah_kN + active.Pw_kN;

    const N_base = V_net * Math.cos(tiltRad) + H_drive * Math.sin(tiltRad);
    const T_base = Math.max(0, H_drive * Math.cos(tiltRad) - V_net * Math.sin(tiltRad));

    const M_res = M_wall + active.Pav_kN * x_pa;
    const M_ot = active.Mah_kNm + active.Mw_kNm + M_uplift_kNm;
    const M_net = M_res - M_ot;

    const xRes = V_net > 1e-3 ? M_net / V_net : 0;
    const ecc_m = B_m / 2 - xRes;
    const Bprime_m = Math.max(0.05, B_m - 2 * Math.abs(ecc_m));

    // Geoguide 1 Cl. 9.3.1: Base adhesion cb = 0 unless proven by site-specific testing
    const R_slide = Math.max(0, N_base) * tanDeltaBaseF + Pp_mob;

    const qOverburden = gammaFrontSub * Df_m;
    const vesic = calcVesicBearingCapacity({
      phiDeg: foundSoil.phiF_deg,
      c_kPa: foundSoil.cF_kPa,
      gammaBase_kN3: gammaFrontSub,
      qOverburden_kPa: qOverburden,
      Bprime_m,
      Lprime_m: 1e6,
      V_kN: Math.max(1, N_base),
      H_kN: Math.max(0, T_base - Pp_mob),
      groundSlopeDeg: frontSlope_deg,
      baseTiltDeg: baseTilt_deg
    });

    const qUniform_kPa = N_base > 0 ? N_base / Bprime_m : 9999;
    const edges = calcEdgeBearingPressures(V_net, B_m, ecc_m);

    return {
      gm, gfQ, backSoil, foundSoil,
      tanDeltaBaseF: +tanDeltaBaseF.toFixed(4),
      deltaBaseF_deg: +deltaBaseF_deg.toFixed(2),
      deltaWallF: +deltaWallF.toFixed(2),
      epActive, active, x_pa: +x_pa.toFixed(3), Pp_mob: +Pp_mob.toFixed(1),
      V_net: +V_net.toFixed(1), H_drive: +H_drive.toFixed(1),
      N_base: +N_base.toFixed(1), T_base: +T_base.toFixed(1),
      M_res: +M_res.toFixed(1), M_ot: +M_ot.toFixed(1),
      xRes: +xRes.toFixed(3), ecc_m: +ecc_m.toFixed(3), Bprime_m: +Bprime_m.toFixed(3),
      R_slide: +R_slide.toFixed(1), vesic,
      qUniform_kPa: +qUniform_kPa.toFixed(1),
      ...edges,
      urSlide: +(T_base / Math.max(0.1, R_slide)).toFixed(3),
      urOverturn: +(M_ot / Math.max(0.1, M_res)).toFixed(3),
      urBearing: +(qUniform_kPa / Math.max(0.1, vesic.qUlt_kPa)).toFixed(3),
      fosSlide: +(R_slide / Math.max(0.1, T_base)).toFixed(2),
      fosOverturn: +(M_res / Math.max(0.1, M_ot)).toFixed(2),
      fosBearing: +(vesic.qUlt_kPa / Math.max(0.1, qUniform_kPa)).toFixed(2)
    };
  }

  const uls = evaluateState(true);
  const sls = evaluateState(false);
  const eccLim_m = B_m / 6;
  const urEccSLS = +(Math.abs(sls.ecc_m) / Math.max(0.01, eccLim_m)).toFixed(3);

  const sigmaAllow_kPa = 250 * fcu;
  const urBodyComp = +(sls.qMax_trap / sigmaAllow_kPa).toFixed(4);
  const surchargeWarn = qSurcharge_kPa < GEOGUIDE1_FACTORS.minSurcharge_kPa;

  const formulaSheets = {
    earthPressure: [
      {
        label: `Factored Soil & Battered Back Face (α = ${alphaBack_deg}°, δ_f = ${uls.deltaWallF}°; Geoguide 1 Ch. 5/7)`,
        formula: "φ'_f = atan(tan φ' / γm) ;  Ka = f(φ'_f, β, α, δ_f) ;  u_heel = γ_w·H_w",
        sub: `φ'_f=${uls.backSoil.phiF_deg}°, Ka=${uls.epActive.Ka} (Kah=${uls.epActive.Kah}, Kav=${uls.epActive.Kav}) → Pah=${uls.active.Pah_kN} kN/m, Pav=${uls.active.Pav_kN} kN/m, Pw=${uls.active.Pw_kN} kN/m, Uplift U=${U_uplift_kN.toFixed(1)} kN/m`
      }
    ],
    sliding: [
      {
        label: `ULS Sliding along Base (Base Tilt = ${baseTilt_deg}°, δ_bf = ${uls.deltaBaseF_deg}°, Cl. 9.3.1 c_b = 0)`,
        formula: 'T_base = H·cos(ω) − V·sin(ω)  ≤  R_slide,d = N_base·tan(δ_bf)  (Geoguide 1 Cl. 9.3.1: c_b = 0)',
        sub: `T_base = ${uls.T_base} kN/m vs R_slide,d = ${uls.R_slide} kN/m → UR = ${uls.urSlide} (Ref. Lumped FOS = ${sls.fosSlide}, non-governing)`
      }
    ],
    overturning: [
      {
        label: 'ULS Overturning & SLS Middle-Third No-Tension Check',
        formula: 'M_ot,d ≤ M_res,d  ;  |e_SLS| ≤ B/6 (Mass concrete no tension)',
        sub: `ULS: M_ot=${uls.M_ot} vs M_res=${uls.M_res} kNm/m (UR=${uls.urOverturn}, Ref. FOS=${sls.fosOverturn}); SLS: e=${sls.ecc_m} m vs B/6=${eccLim_m.toFixed(3)} m (UR=${urEccSLS}; Toe=${sls.qToe_kPa}, Heel=${sls.qHeel_kPa} kPa)`
      }
    ],
    bearing: [
      {
        label: 'ULS Vesić Bearing Capacity (incl. Base Tilt tc/tq/tγ & Ground Slope)',
        formula: "q_d = N_base / B'  ≤  q_ult,f = c'_f·Nc·ic·gc·tc + q'_0·Nq·iq·gq·tq + 0.5·γ'·B'·Nγ·iγ·gγ·tγ",
        sub: `B'=${uls.Bprime_m} m, iq=${uls.vesic.iq}, tq=${uls.vesic.tq} → q_d=${uls.qUniform_kPa} vs q_ult,f=${uls.vesic.qUlt_kPa} kPa (UR=${uls.urBearing}, Ref. FOS=${sls.fosBearing})`
      }
    ]
  };

  const checks = [
    { key: 'ULS Sliding (Geoguide 1 Tbl 6–7)', ur: uls.urSlide },
    { key: 'ULS Overturning (Geoguide 1 Tbl 6–7)', ur: uls.urOverturn },
    { key: 'ULS Vesić Bearing Capacity (Ch. 9)', ur: uls.urBearing },
    { key: 'SLS Middle-Third No-Tension (e ≤ B/6)', ur: urEccSLS }
  ];
  let governing = checks[0];
  for (const c of checks) if (c.ur > governing.ur) governing = c;

  return {
    element: 'gravity',
    invalid: false,
    validationErrors: [],
    geometry: {
      H_m, bTop_m, B_m, frontBatter_m, rearBatter_m, alphaBack_deg,
      Df_m, baseTilt_deg, beta_deg, frontSlope_deg, HwEff
    },
    weights: {
      W_frontTri: +W_frontTri.toFixed(1), x_frontTri: +x_frontTri.toFixed(3),
      W_core: +W_core.toFixed(1), x_core: +x_core.toFixed(3),
      W_rearTri: +W_rearTri.toFixed(1), x_rearTri: +x_rearTri.toFixed(3),
      W_wall: +W_wall.toFixed(1), M_wall: +M_wall.toFixed(1),
      uHeel_kPa: +uHeel_kPa.toFixed(2), U_uplift_kN: +U_uplift_kN.toFixed(1), M_uplift_kNm: +M_uplift_kNm.toFixed(1)
    },
    uls,
    sls: { ...sls, eccLim_m: +eccLim_m.toFixed(3), urEcc: urEccSLS, passEcc: urEccSLS <= 1.0 },
    lumped: {
      fosSlide: sls.fosSlide, passSlide: sls.fosSlide >= GEOGUIDE1_FACTORS.fosSlideMin,
      fosOverturn: sls.fosOverturn, passOverturn: sls.fosOverturn >= GEOGUIDE1_FACTORS.fosOverturnMin,
      fosBearing: sls.fosBearing, passBearing: sls.fosBearing >= GEOGUIDE1_FACTORS.fosBearingMin
    },
    bodyStress: {
      sigmaMax_kPa: sls.qMax_trap,
      sigmaAllow_kPa,
      ur: urBodyComp,
      pass: urBodyComp <= 1.0 && urEccSLS <= 1.0
    },
    surchargeWarn,
    formulaSheets,
    summary: {
      pass: governing.ur <= 1.0,
      maxUR: +governing.ur.toFixed(3),
      governingCheck: governing.key
    }
  };
}
