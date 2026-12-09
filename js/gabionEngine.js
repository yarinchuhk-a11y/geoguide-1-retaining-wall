// HK GEO Geoguide 1 (2nd Edition, Chapter 9 & Cl. 9.5) — Stepped Gabion Retaining Wall Engine
// Covers:
//  1. Multi-tier stepped wire-mesh stone-filled gabions (2 to 6 courses, front-stepped or rear-stepped)
//  2. Optional 6° back-tilted base (classic Hong Kong slope gabion detailing)
//  3. External ULS Stability (Geoguide 1 Tables 6 & 7: Sliding, Overturning, Vesić Bearing) + SLS Middle-Third + Lumped FOS
//  4. Internal Inter-Tier Stability Checks at EVERY horizontal basket joint (Sliding & Eccentricity e_j <= w_j/6)

import {
  DEG2RAD, RAD2DEG, GAMMA_W, GEOGUIDE1_FACTORS,
  factorSoilStrength, calcActiveEarthPressureCoeff,
  integrateActiveEarthAndWater, calcVesicBearingCapacity
} from './geoCore.js';

export function checkGabionWallGG1(inputs) {
  const {
    ref = 'GAB-1',
    nTiers = 4,             // Number of gabion courses (2..6)
    tierH_m = 1.0,          // Height of each gabion basket (m)
    baseWidth_m = 2.5,      // Bottom course width w_1 (m)
    topWidth_m = 1.0,       // Top course width w_N (m)
    stepFace = 'front',     // 'front' (stepped front, vertical back) or 'rear' (vertical front, stepped back)
    baseTilt_deg = 6.0,     // Back-tilt angle of gabion base (deg, typical 6° in HK slopes)
    Df_m = 0.50,            // Toe embedment (m)
    beta_deg = 10,          // Backfill slope angle (deg)
    frontSlope_deg = 0,     // Front ground slope downward (deg)
    gammaGabion = 17.0,     // Bulk unit weight of rock-filled gabion (kN/m³, ~30% voids)
    phiGabion_deg = 38,     // Gabion-to-gabion interface friction angle (deg, Geoguide 1 Cl. 9.5)
    cGabion_kPa = 10,       // Wire-mesh lacing nominal cohesion (kPa, factored by γm)
    // Backfill & foundation soil
    gammaBack = 19.0,
    gammaSatBack = 20.5,
    phiBack_deg = 34,
    cBack_kPa = 0,
    gammaFound = 19.5,
    phiFound_deg = 34,
    cFound_kPa = 0,
    deltaBaseRatio = 0.90,  // Rough stone base interface friction ratio
    deltaWallRatio = 0.75,  // Rough gabion back friction ratio (up to 0.75–0.85 φ' per Geoguide 1)
    Hw_m = 0.0,             // Free-draining gabion body normally has Hw = 0; user can test blocked drainage
    qSurcharge_kPa = 10.0,
    gammaM = 1.2,
    gammaF_q = 1.5
  } = inputs;

  const N = Math.max(2, Math.min(6, Math.round(nTiers)));
  const H_m = +(N * tierH_m).toFixed(2);
  const B_m = Math.max(0.5, Number(baseWidth_m));
  const tiltRad = Math.max(0, baseTilt_deg) * DEG2RAD;
  const HwEff = Math.max(0, Math.min(H_m, Hw_m));

  // Build individual tier geometry from bottom (idx 0) to top (idx N-1)
  // Coordinates measured from bottom front toe (x = 0, y = 0)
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

  // Average back face inclination α from vertical (+ leans toward backfill when rear-stepped)
  const rearOffset = tiers[0].xBack - tiers[N - 1].xBack;
  const alphaBack_deg = +(Math.atan2(rearOffset, H_m) * RAD2DEG).toFixed(2);

  const W_total = tiers.reduce((s, t) => s + t.W, 0);
  const M_wall = tiers.reduce((s, t) => s + t.W * t.xCg, 0);
  const uHeel_kPa = GAMMA_W * HwEff * 0.5; // Permeable gabion base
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

    // Tilt base resolution (upward toward toe by tiltRad)
    const N_base = V_net * Math.cos(tiltRad) + H_drive * Math.sin(tiltRad);
    const T_base = Math.max(0, H_drive * Math.cos(tiltRad) - V_net * Math.sin(tiltRad));

    const M_res = M_wall + active.Pav_kN * x_pa;
    const M_ot = active.Mah_kNm + active.Mw_kNm + M_uplift_kNm;
    const M_net = M_res - M_ot;

    const xRes = V_net > 1e-3 ? M_net / V_net : 0;
    const ecc_m = B_m / 2 - xRes;
    const Bprime_m = Math.max(0.05, B_m - 2 * Math.abs(ecc_m));

    const R_slide = Math.max(0, N_base) * tanDeltaBaseF + 0.5 * foundSoil.cF_kPa * Bprime_m;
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
    const inMiddleThird = Math.abs(ecc_m) <= B_m / 6 + 1e-6;
    let qMax_trap, qMin_trap;
    if (V_net <= 0) { qMax_trap = 9999; qMin_trap = 0; }
    else if (inMiddleThird) {
      qMax_trap = (V_net / B_m) * (1 + (6 * ecc_m) / B_m);
      qMin_trap = (V_net / B_m) * (1 - (6 * ecc_m) / B_m);
    } else {
      const contactL = Math.max(0.05, 3 * (B_m / 2 - Math.abs(ecc_m)));
      qMax_trap = (2 * V_net) / contactL;
      qMin_trap = 0;
    }

    return {
      gm, gfQ, backSoil, foundSoil,
      tanDeltaBaseF: +tanDeltaBaseF.toFixed(4), deltaBaseF_deg: +deltaBaseF_deg.toFixed(2),
      deltaWallF: +deltaWallF.toFixed(2), epActive, active,
      V_net: +V_net.toFixed(1), H_drive: +H_drive.toFixed(1),
      N_base: +N_base.toFixed(1), T_base: +T_base.toFixed(1),
      M_res: +M_res.toFixed(1), M_ot: +M_ot.toFixed(1),
      ecc_m: +ecc_m.toFixed(3), Bprime_m: +Bprime_m.toFixed(3), inMiddleThird,
      R_slide: +R_slide.toFixed(1), vesic,
      qUniform_kPa: +qUniform_kPa.toFixed(1), qMax_trap: +qMax_trap.toFixed(1), qMin_trap: +qMin_trap.toFixed(1),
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

  // INTERNAL INTER-TIER STABILITY CHECKS (Geoguide 1 Cl. 9.5) at each horizontal joint above Tier j (j = 1 .. N-1)
  const tanPhiGabF = Math.tan(phiGabion_deg * DEG2RAD) / gammaM;
  const cGabF = cGabion_kPa / gammaM;
  const internalJoints = [];
  let maxUrInternal = 0;

  for (let j = 1; j < N; j++) {
    // Joint sits at top of tier j-1 (elevation yJoint = j * tierH_m), supporting upper tiers j..N-1
    const yJoint = +(j * tierH_m).toFixed(2);
    const H_above = +(H_m - yJoint).toFixed(2);
    const upperTiers = tiers.slice(j);
    const lowerTier = tiers[j - 1];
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
        label: 'External ULS Sliding, Overturning & Vesić Bearing (Geoguide 1 Tables 6 & 7)',
        formula: 'T_base ≤ R_slide,d ;  M_ot,d ≤ M_res,d ;  q_d = N_base/B\' ≤ q_ult,f',
        sub: `Slide UR=${uls.urSlide} (FOS=${sls.fosSlide}); Overturn UR=${uls.urOverturn} (FOS=${sls.fosOverturn}); Bearing q_d=${uls.qUniform_kPa}/${uls.vesic.qUlt_kPa} kPa (UR=${uls.urBearing}, FOS=${sls.fosBearing}); SLS e=${sls.ecc_m}/${eccLim_m.toFixed(3)} m`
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
    geometry: {
      nTiers: N, tierH_m, H_m, B_m, topWidth_m, stepFace, baseTilt_deg,
      Df_m, beta_deg, frontSlope_deg, alphaBack_deg, HwEff, tiers
    },
    weights: {
      W_total: +W_total.toFixed(1), M_wall: +M_wall.toFixed(1),
      U_uplift_kN: +U_uplift_kN.toFixed(1), M_uplift_kNm: +M_uplift_kNm.toFixed(1)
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
