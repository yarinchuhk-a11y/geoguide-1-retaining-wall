// HK GEO Geoguide 1 (2nd Edition, Chapter 9) — Mass Concrete / Masonry Gravity Retaining Wall Engine
// Covers:
//  1. Trapezoidal / Battered Gravity Wall with optional Back-Tilted Base (α_b)
//  2. Coulomb / Caquot–Kerisel Active Earth Pressure with Wall Friction δ on Battered Rear Face
//  3. Geoguide 1 Partial Factor ULS (Sliding, Overturning, Vesić Bearing with Base Tilt & Ground Slope)
//  4. SLS Middle-Third Eccentricity (e <= B/6), Lumped FOS (1.5/2.0/3.0) & Internal Concrete Stress Check

import {
  DEG2RAD, RAD2DEG, GAMMA_W, GAMMA_MC, GEOGUIDE1_FACTORS,
  factorSoilStrength, calcActiveEarthPressureCoeff, calcPassiveEarthPressureCoeff,
  integrateActiveEarthAndWater, calcVesicBearingCapacity
} from './geoCore.js';

export function checkGravityWallGG1(inputs) {
  const {
    ref = 'GW-1',
    H_m = 3.5,             // Total wall height (m)
    bTop_m = 0.60,         // Crest width (m)
    B_m = 2.10,            // Base width (m)
    frontBatter_m = 0.35,  // Horizontal front batter offset at base (m)
    Df_m = 0.75,           // Front embedment depth (m)
    baseTilt_deg = 0,      // Base upward tilt toward toe (deg, >= 0 helps sliding!)
    beta_deg = 10,         // Backfill slope angle (deg)
    frontSlope_deg = 0,    // Front downward ground slope (deg)
    gammaWall = GAMMA_MC,  // Mass concrete / masonry unit weight (kN/m³)
    fcu = 25,              // Mass concrete grade (MPa)
    // Soil parameters
    gammaBack = 19.0,
    gammaSatBack = 20.5,
    phiBack_deg = 35,
    cBack_kPa = 0,
    gammaFound = 19.5,
    phiFound_deg = 35,
    cFound_kPa = 0,
    deltaWallRatio = 0.67, // Wall-soil friction δ / φ'_f (Geoguide 1 Table 12: 0.5–0.67 for concrete)
    deltaBaseRatio = 0.85, // Base-soil friction ratio
    // Water & surcharge
    Hw_m = 0.6,
    drainageWeep = true,
    qSurcharge_kPa = 10.0,
    // Design factors
    epMethod = 'coulomb',  // 'coulomb' | 'caquot_kerisel' | 'rankine'
    gammaM = 1.2,
    gammaF_q = 1.5,
    includePassive = false
  } = inputs;

  const rearBatter_m = Math.max(0, +(B_m - bTop_m - frontBatter_m).toFixed(3));
  // Rear face inclination angle α from vertical (+ leans toward backfill so soil rests on battered back!)
  const alphaBack_deg = +(Math.atan2(rearBatter_m, H_m) * RAD2DEG).toFixed(2);
  const HwEff = Math.max(0, Math.min(H_m, Hw_m));
  const tiltRad = Math.max(0, baseTilt_deg) * DEG2RAD;

  // Mass concrete cross-section divided into 3 shapes about toe (x = 0)
  const W_frontTri = gammaWall * 0.5 * frontBatter_m * H_m;
  const x_frontTri = (2 / 3) * frontBatter_m;

  const W_core = gammaWall * bTop_m * H_m;
  const x_core = frontBatter_m + bTop_m / 2;

  const W_rearTri = gammaWall * 0.5 * rearBatter_m * H_m;
  const x_rearTri = frontBatter_m + bTop_m + rearBatter_m / 3;

  const W_wall = W_frontTri + W_core + W_rearTri;
  const M_wall = W_frontTri * x_frontTri + W_core * x_core + W_rearTri * x_rearTri;

  // Uplift pressure under base
  const uHeel_kPa = GAMMA_W * HwEff * (drainageWeep ? 0.5 : 1.0);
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

    // Point of application of Pa on battered back face (at elevation yPa above base)
    const x_pa = frontBatter_m + bTop_m + rearBatter_m * (1 - active.yPa_m / H_m);

    // Optional passive resistance at front toe
    const epPassive = calcPassiveEarthPressureCoeff(foundSoil.phiF_deg, -frontSlope_deg, 0, Math.min(foundSoil.phiF_deg * 0.5, deltaBaseF_deg), 'caquot_kerisel');
    const gammaFrontSub = HwEff > 0 ? Math.max(1, gammaFound - GAMMA_W) : gammaFound;
    const Pp_mob = includePassive
      ? 0.5 * (0.5 * epPassive.Kph * gammaFrontSub * Df_m * Df_m + epPassive.Kpc * foundSoil.cF_kPa * Df_m)
      : 0;

    const V_net = W_wall + active.Pav_kN - U_uplift_kN;
    const H_drive = active.Pah_kN + active.Pw_kN;

    // Resolve sliding along tilted base (tilt upward toward toe by baseTilt_deg)
    const N_base = V_net * Math.cos(tiltRad) + H_drive * Math.sin(tiltRad);
    const T_base = Math.max(0, H_drive * Math.cos(tiltRad) - V_net * Math.sin(tiltRad));

    const M_res = M_wall + active.Pav_kN * x_pa;
    const M_ot = active.Mah_kNm + active.Mw_kNm + M_uplift_kNm;
    const M_net = M_res - M_ot;

    const xRes = V_net > 1e-3 ? M_net / V_net : 0;
    const ecc_m = B_m / 2 - xRes;
    const Bprime_m = Math.max(0.05, B_m - 2 * Math.abs(ecc_m));

    const R_slide = Math.max(0, N_base) * tanDeltaBaseF + 0.5 * foundSoil.cF_kPa * Bprime_m + Pp_mob;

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
      tanDeltaBaseF: +tanDeltaBaseF.toFixed(4),
      deltaBaseF_deg: +deltaBaseF_deg.toFixed(2),
      deltaWallF: +deltaWallF.toFixed(2),
      epActive, active, x_pa: +x_pa.toFixed(3), Pp_mob: +Pp_mob.toFixed(1),
      V_net: +V_net.toFixed(1), H_drive: +H_drive.toFixed(1),
      N_base: +N_base.toFixed(1), T_base: +T_base.toFixed(1),
      M_res: +M_res.toFixed(1), M_ot: +M_ot.toFixed(1),
      xRes: +xRes.toFixed(3), ecc_m: +ecc_m.toFixed(3), Bprime_m: +Bprime_m.toFixed(3),
      inMiddleThird, R_slide: +R_slide.toFixed(1), vesic,
      qUniform_kPa: +qUniform_kPa.toFixed(1), qMax_trap: +qMax_trap.toFixed(1), qMin_trap: +qMin_trap.toFixed(1),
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

  // Internal mass concrete compressive stress check at base (permissible ~0.25*fcu in MPa = 250*fcu kPa)
  const sigmaAllow_kPa = 250 * fcu;
  const urBodyComp = +(sls.qMax_trap / sigmaAllow_kPa).toFixed(4);
  const surchargeWarn = qSurcharge_kPa < GEOGUIDE1_FACTORS.minSurcharge_kPa;

  const formulaSheets = {
    earthPressure: [
      {
        label: `Factored Soil & Battered Back Face (α = ${alphaBack_deg}°, δ_f = ${uls.deltaWallF}°)`,
        formula: "φ'_f = atan(tan φ' / γm) ;  Ka = f(φ'_f, β, α, δ_f) ;  Kah = Ka·cos(δ_f + α)",
        sub: `φ'_f=${uls.backSoil.phiF_deg}°, Ka=${uls.epActive.Ka} (Kah=${uls.epActive.Kah}, Kav=${uls.epActive.Kav}) → Pah=${uls.active.Pah_kN} kN/m, Pav=${uls.active.Pav_kN} kN/m, Pw=${uls.active.Pw_kN} kN/m`
      }
    ],
    sliding: [
      {
        label: `ULS Sliding along Base (Base Tilt = ${baseTilt_deg}°, δ_bf = ${uls.deltaBaseF_deg}°)`,
        formula: "T_base = H·cos(ω) − V·sin(ω)  ≤  R_slide,d = N_base·tan(δ_bf) + 0.5·c'_bf·B' + P_p",
        sub: `T_base = ${uls.T_base} kN/m vs R_slide,d = ${uls.R_slide} kN/m → UR = ${uls.urSlide} (Lumped FOS = ${sls.fosSlide})`
      }
    ],
    overturning: [
      {
        label: 'ULS Overturning & SLS Middle-Third No-Tension Check',
        formula: 'M_ot,d ≤ M_res,d  ;  |e_SLS| ≤ B/6 (Mass concrete no tension)',
        sub: `ULS: M_ot=${uls.M_ot} vs M_res=${uls.M_res} kNm/m (UR=${uls.urOverturn}, FOS=${sls.fosOverturn}); SLS: e=${sls.ecc_m} m vs B/6=${eccLim_m.toFixed(3)} m (UR=${urEccSLS})`
      }
    ],
    bearing: [
      {
        label: 'ULS Vesić Bearing Capacity (incl. Base Tilt tc/tq/tγ & Ground Slope)',
        formula: "q_d = N_base / B'  ≤  q_ult,f = c'_f·Nc·ic·gc·tc + q'_0·Nq·iq·gq·tq + 0.5·γ'·B'·Nγ·iγ·gγ·tγ",
        sub: `B'=${uls.Bprime_m} m, iq=${uls.vesic.iq}, tq=${uls.vesic.tq} → q_d=${uls.qUniform_kPa} vs q_ult,f=${uls.vesic.qUlt_kPa} kPa (UR=${uls.urBearing}, FOS=${sls.fosBearing})`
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
