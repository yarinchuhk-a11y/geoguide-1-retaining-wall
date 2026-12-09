// HK GEO Geoguide 1 (2nd Edition, Chapter 9 & Cl. 9.5) — Stepped Gabion Retaining Wall Engine
// Covers:
//  1. Multi-tier stepped wire-mesh stone-filled gabions (2 to 6 courses, front-stepped or rear-stepped)
//  2. Optional 6° back-tilted base (classic Hong Kong slope gabion detailing)
//  3. External ULS Stability (Geoguide 1 Tables 6–7, Cl. 9.3.1 cb=0, Vesić Bearing) + SLS Middle-Third + Ref. Lumped FOS
//  4. Internal Inter-Tier Stability Checks at EVERY horizontal basket joint (Sliding & Eccentricity e_j <= w_j/6)

import {
  DEG2RAD, RAD2DEG, GAMMA_W, GEOGUIDE1_FACTORS,
  factorSoilStrength, calcActiveEarthPressureCoeff,
  integrateActiveEarthAndWater, calcVesicBearingCapacity
} from './geoCore.js';

function validateGabionInputs(d) {
  const errs = [];
  if (!(d.nTiers >= 2 && d.nTiers <= 6)) errs.push('Number of gabion tiers must be between 2 and 6 (石籠層數須介乎 2 至 6 層).');
  if (!(d.tierH_m > 0)) errs.push('Tier height must be > 0 m (單層高度必須 > 0 m).');
  if (!(d.baseWidth_m > 0) || !(d.topWidth_m > 0)) errs.push('Base width and top width must be > 0 m (底層寬與頂層寬必須 > 0 m).');
  if (d.topWidth_m > d.baseWidth_m) errs.push(`Top width (${d.topWidth_m} m) cannot exceed base width (${d.baseWidth_m} m) (頂層寬不可大於底層寬).`);
  if (d.Df_m < 0 || d.baseTilt_deg < 0 || d.beta_deg < 0 || d.frontSlope_deg < 0) errs.push('Embedment, tilt, and slope angles cannot be negative (埋深、傾角及坡角不可為負數).');
  if (!(d.gammaGabion > 0) || !(d.phiGabion_deg > 0) || d.cGabion_kPa < 0) errs.push('Gabion unit weight and joint friction must be > 0, cohesion ≥ 0 (石籠參數無效).');
  if (!(d.phiBack_deg > 0) || !(d.phiFound_deg > 0) || d.cBack_kPa < 0 || d.cFound_kPa < 0) errs.push('Soil shear strength parameters must be valid (土體抗剪參數無效).');
  if (d.Hw_m < 0 || d.qSurcharge_kPa < 0 || d.gammaM < 1.0 || d.gammaF_q < 1.0) errs.push('Water height, surcharge, and partial factors must be valid (水位、超載及分項係數無效).');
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

export function checkGabionWallGG1(inputs) {
  const {
    ref = 'GAB-1',
    nTiers = 4,
    tierH_m = 1.0,
    baseWidth_m = 2.5,
    topWidth_m = 1.0,
    stepFace = 'front',
    baseTilt_deg = 6.0,
    Df_m = 0.50,
    beta_deg = 10,
    frontSlope_deg = 0,
    gammaGabion = 17.0,
    phiGabion_deg = 38,
    cGabion_kPa = 10,
    gammaBack = 19.0,
    gammaSatBack = 20.5,
    phiBack_deg = 34,
    cBack_kPa = 0,
    gammaFound = 19.5,
    phiFound_deg = 34,
    cFound_kPa = 0,
    deltaBaseRatio = 0.90,
    deltaWallRatio = 0.75,
    Hw_m = 0.0,
    qSurcharge_kPa = 10.0,
    gammaM = 1.2,
    gammaF_q = 1.5
  } = inputs;

  const validationErrors = validateGabionInputs({
    nTiers, tierH_m, baseWidth_m, topWidth_m, Df_m, baseTilt_deg, beta_deg, frontSlope_deg,
    gammaGabion, phiGabion_deg, cGabion_kPa, phiBack_deg, phiFound_deg, cBack_kPa, cFound_kPa,
    Hw_m, qSurcharge_kPa, gammaM, gammaF_q
  });
  if (validationErrors.length > 0) {
    return {
      element: 'gabion',
      invalid: true,
      validationErrors,
      summary: { pass: false, maxUR: null, governingCheck: 'Invalid Input Parameters' }
    };
  }

  const N = Math.round(nTiers);
  const H_m = +(N * tierH_m).toFixed(2);
  const B_m = Number(baseWidth_m);
  const tiltRad = baseTilt_deg * DEG2RAD;
  const HwEff = Math.max(0, Math.min(H_m, Hw_m));

  const tiers = [];
  for (let i = 0; i < N; i++) {
    const frac = N > 1 ? i / (N - 1) : 0;
    const width = +(B_m - frac * (B_m - topWidth_m)).toFixed(3);
    const xFront = stepFace === 'front' ? +(B_m - width).toFixed(3) : 0;
    const xBack = +(xFront + width).toFixed(3);
    const yBot = +(i * tierH_m).toFixed(3);
    const yTop = +((i + 1) * tierH_m).toFixed(3);
    const W = +(gammaGabion * width * tierH_m).toFixed(2);
    const xCg = +(xFront + width / 2).toFixed(3);
    tiers.push({ idx: i + 1, width, height: tierH_m, xFront, xBack, yBot, yTop, W, xCg });
  }

  const rearOffset = tiers[0].xBack - tiers[N - 1].xBack;
  const alphaBack_deg = +(Math.atan2(rearOffset, H_m) * RAD2DEG).toFixed(2);

  const W_total = tiers.reduce((s, t) => s + t.W, 0);
  const M_wall = tiers.reduce((s, t) => s + t.W * t.xCg, 0);

  // Geoguide 1 Ch. 5/7/9: Full hydrostatic uplift if Hw > 0 (no ungrounded 0.5 factor; free-draining gabions have Hw = 0)
  const uHeel_kPa = GAMMA_W * HwEff;
  const U_uplift_kN = 0.5 * uHeel_kPa * B_m;
  const M_uplift_kNm = U_uplift_kN * ((2 / 3) * B_m);

  function evaluateExternal(usePartialFactors) {
    const gm = usePartialFactors ? gammaM : 1.0;
    const gfQ = usePartialFactors ? gammaF_q : 1.0;

    const backSoil = factorSoilStrength(phiBack_deg, cBack_kPa, gm);
    const foundSoil = factorSoilStrength(phiFound_deg, cFound_kPa, gm);
    const tanDeltaBaseF = (Math.tan(phiFound_deg * DEG2RAD) * deltaBaseRatio) / gm;
    const deltaBaseF_deg = Math.atan(tanDeltaBaseF) * RAD2DEG;
    const deltaWallF = Math.min(backSoil.phiF_deg, backSoil.phiF_deg * deltaWallRatio);

    const epActive = calcActiveEarthPressureCoeff(backSoil.phiF_deg, beta_deg, alphaBack_deg, deltaWallF, 'coulomb');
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

    const x_pa = tiers[0].xBack - rearOffset * (active.yPa_m / H_m);
    const V_net = W_total + active.Pav_kN - U_uplift_kN;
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
    const R_slide = Math.max(0, N_base) * tanDeltaBaseF;
    const gammaFrontSub = HwEff > 0 ? Math.max(1, gammaFound - GAMMA_W) : gammaFound;
    const vesic = calcVesicBearingCapacity({
      phiDeg: foundSoil.phiF_deg,
      c_kPa: foundSoil.cF_kPa,
      gammaBase_kN3: gammaFrontSub,
      qOverburden_kPa: gammaFrontSub * Df_m,
      Bprime_m,
      Lprime_m: 1e6,
      V_kN: Math.max(1, N_base),
      H_kN: Math.max(0, T_base),
      groundSlopeDeg: frontSlope_deg,
      baseTiltDeg: baseTilt_deg
    });

    const qUniform_kPa = N_base > 0 ? N_base / Bprime_m : 9999;
    const edges = calcEdgeBearingPressures(V_net, B_m, ecc_m);

    return {
      gm, gfQ, backSoil, foundSoil,
      tanDeltaBaseF: +tanDeltaBaseF.toFixed(4), deltaBaseF_deg: +deltaBaseF_deg.toFixed(2),
      deltaWallF: +deltaWallF.toFixed(2), epActive, active,
      V_net: +V_net.toFixed(1), H_drive: +H_drive.toFixed(1),
      N_base: +N_base.toFixed(1), T_base: +T_base.toFixed(1),
      M_res: +M_res.toFixed(1), M_ot: +M_ot.toFixed(1),
      ecc_m: +ecc_m.toFixed(3), Bprime_m: +Bprime_m.toFixed(3),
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

  const uls = evaluateExternal(true);
  const sls = evaluateExternal(false);
  const eccLim_m = B_m / 6;
  const urEccSLS = +(Math.abs(sls.ecc_m) / Math.max(0.01, eccLim_m)).toFixed(3);

  const tanPhiGabF = Math.tan(phiGabion_deg * DEG2RAD) / gammaM;
  const cGabF = cGabion_kPa / gammaM;
  const internalJoints = [];
  let maxUrInternal = 0;

  for (let j = 1; j < N; j++) {
    const yJoint = +(j * tierH_m).toFixed(2);
    const H_above = +(H_m - yJoint).toFixed(2);
    const upperTiers = tiers.slice(j);
    const upperBaseTier = tiers[j];
    const xJointToe = upperBaseTier.xFront;
    const wJoint = upperBaseTier.width;

    const W_above = upperTiers.reduce((s, t) => s + t.W, 0);
    const M_aboveRes = upperTiers.reduce((s, t) => s + t.W * (t.xCg - xJointToe), 0);

    const HwAbove = Math.max(0, HwEff - yJoint);
    const epJ = integrateActiveEarthAndWater({
      H_m: H_above,
      Hw_m: HwAbove,
      gamma_kN3: gammaBack,
      gammaSat_kN3: gammaSatBack,
      q_kPa: gammaF_q * qSurcharge_kPa,
      Kah: uls.epActive.Kah,
      Kav: uls.epActive.Kav,
      cF_kPa: uls.backSoil.cF_kPa,
      Kac: uls.epActive.Kac,
      drainageReduction: 1.0
    });

    const V_j = W_above + epJ.Pav_kN;
    const H_j = epJ.Pah_kN + epJ.Pw_kN;
    const N_j = V_j * Math.cos(tiltRad) + H_j * Math.sin(tiltRad);
    const T_j = Math.max(0, H_j * Math.cos(tiltRad) - V_j * Math.sin(tiltRad));

    const R_slideJ = Math.max(0, N_j) * tanPhiGabF + cGabF * wJoint;
    const urSlideJ = +(T_j / Math.max(0.1, R_slideJ)).toFixed(3);

    const M_resJ = M_aboveRes + epJ.Pav_kN * wJoint;
    const M_otJ = epJ.Mah_kNm + epJ.Mw_kNm;
    const xResJ = V_j > 1e-3 ? (M_resJ - M_otJ) / V_j : 0;
    const eccJ = +(wJoint / 2 - xResJ).toFixed(3);
    const eccLimJ = +(wJoint / 6).toFixed(3);
    const urEccJ = +(Math.abs(eccJ) / Math.max(0.01, eccLimJ)).toFixed(3);
    const urGovJ = Math.max(urSlideJ, urEccJ);
    if (urGovJ > maxUrInternal) maxUrInternal = urGovJ;

    internalJoints.push({
      jointLabel: `Tier ${j + 1} / Tier ${j}`,
      yJoint, H_above, wJoint,
      W_above: +W_above.toFixed(1),
      Pah_j: +epJ.Pah_kN.toFixed(1),
      T_j: +T_j.toFixed(1), R_slideJ: +R_slideJ.toFixed(1), urSlideJ,
      eccJ, eccLimJ, urEccJ,
      urGovJ: +urGovJ.toFixed(3),
      pass: urGovJ <= 1.0
    });
  }

  const surchargeWarn = qSurcharge_kPa < GEOGUIDE1_FACTORS.minSurcharge_kPa;

  const formulaSheets = {
    earthPressure: [
      {
        label: `Gabion Active Earth Pressure (${N} Tiers, H = ${H_m} m, Base Tilt = ${baseTilt_deg}°)`,
        formula: "φ'_f = atan(tan φ' / γm) ;  δ_f = r_δ·φ'_f ;  Kah = Ka·cos(δ_f + α)",
        sub: `φ'_f=${uls.backSoil.phiF_deg}°, α=${alphaBack_deg}°, Ka=${uls.epActive.Ka} (Kah=${uls.epActive.Kah}, Kav=${uls.epActive.Kav}) → Pah=${uls.active.Pah_kN} kN/m, Pav=${uls.active.Pav_kN} kN/m`
      }
    ],
    external: [
      {
        label: 'External ULS Sliding (Cl. 9.3.1 c_b = 0), Overturning & Vesić Bearing (Geoguide 1 Tables 6–7)',
        formula: "T_base ≤ N_base·tan(δ_bf) (c_b=0) ;  M_ot,d ≤ M_res,d ;  q_d = N_base/B' ≤ q_ult,f",
        sub: `Slide UR=${uls.urSlide} (Ref. FOS=${sls.fosSlide}); Overturn UR=${uls.urOverturn} (Ref. FOS=${sls.fosOverturn}); Bearing q_d=${uls.qUniform_kPa}/${uls.vesic.qUlt_kPa} kPa (UR=${uls.urBearing}, Ref. FOS=${sls.fosBearing}); SLS e=${sls.ecc_m}/${eccLim_m.toFixed(3)} m (Toe=${sls.qToe_kPa}, Heel=${sls.qHeel_kPa} kPa)`
      }
    ],
    internal: [
      {
        label: `Internal Inter-Tier Stability (Cl. 9.5: φ_g=${phiGabion_deg}°, c_g=${cGabion_kPa} kPa, γm=${gammaM})`,
        formula: 'T_j ≤ N_j·(tan φ_g / γm) + (c_g / γm)·w_j  ;  |e_j| ≤ w_j / 6',
        sub: internalJoints.map(j => `${j.jointLabel} (w=${j.wJoint}m): Slide UR=${j.urSlideJ}, Ecc UR=${j.urEccJ}`).join(' | ')
      }
    ]
  };

  const checks = [
    { key: 'External ULS Sliding (Geoguide 1)', ur: uls.urSlide },
    { key: 'External ULS Overturning (Geoguide 1)', ur: uls.urOverturn },
    { key: 'External ULS Vesić Bearing (Ch. 9)', ur: uls.urBearing },
    { key: 'SLS Base Middle-Third (e ≤ B/6)', ur: urEccSLS },
    { key: 'Internal Inter-Tier Joint Stability (Cl. 9.5)', ur: +maxUrInternal.toFixed(3) }
  ];
  let governing = checks[0];
  for (const c of checks) if (c.ur > governing.ur) governing = c;

  return {
    element: 'gabion',
    invalid: false,
    validationErrors: [],
    geometry: {
      nTiers: N, tierH_m, H_m, B_m, topWidth_m, stepFace, baseTilt_deg,
      Df_m, beta_deg, frontSlope_deg, alphaBack_deg, HwEff, tiers
    },
    weights: {
      W_total: +W_total.toFixed(1), M_wall: +M_wall.toFixed(1),
      uHeel_kPa: +uHeel_kPa.toFixed(2), U_uplift_kN: +U_uplift_kN.toFixed(1), M_uplift_kNm: +M_uplift_kNm.toFixed(1)
    },
    uls,
    sls: { ...sls, eccLim_m: +eccLim_m.toFixed(3), urEcc: urEccSLS, passEcc: urEccSLS <= 1.0 },
    lumped: {
      fosSlide: sls.fosSlide, passSlide: sls.fosSlide >= GEOGUIDE1_FACTORS.fosSlideMin,
      fosOverturn: sls.fosOverturn, passOverturn: sls.fosOverturn >= GEOGUIDE1_FACTORS.fosOverturnMin,
      fosBearing: sls.fosBearing, passBearing: sls.fosBearing >= GEOGUIDE1_FACTORS.fosBearingMin
    },
    internal: {
      tanPhiGabF: +tanPhiGabF.toFixed(4),
      cGabF: +cGabF.toFixed(2),
      joints: internalJoints,
      maxUR: +maxUrInternal.toFixed(3),
      pass: maxUrInternal <= 1.0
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
