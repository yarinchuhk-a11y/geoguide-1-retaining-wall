// HK GEO Geoguide 1 (2nd Edition) — RC Cantilever Retaining Wall Design Engine
// Covers:
//  1. Geoguide 1 Tables 6 & 7 Limit State Partial Factors (ULS Sliding, Overturning, Vesić Bearing)
//  2. Geoguide 1 SLS Middle-Third Eccentricity Check (e <= B/6) & Traditional Lumped FOS (1.5 / 2.0 / 3.0)
//  3. HKBD CoP Concrete 2013 Structural RC Flexure & One-Way Shear (Table 6.3) for Stem, Toe & Heel

import {
  DEG2RAD, GAMMA_W, GAMMA_C, GEOGUIDE1_FACTORS,
  factorSoilStrength, calcActiveEarthPressureCoeff, calcPassiveEarthPressureCoeff,
  integrateActiveEarthAndWater, calcVesicBearingCapacity, checkRCSectionCoP2013
} from './geoCore.js';

export function checkCantileverWallGG1(inputs) {
  const {
    ref = 'RW-1',
    // Wall geometry (m)
    H_m = 4.5,             // Total height from base soffit to top of stem (m)
    tBase_m = 0.55,        // Base slab thickness (m)
    tTop_m = 0.30,         // Stem top thickness (m)
    tBot_m = 0.45,         // Stem bottom thickness (m)
    Btoe_m = 0.90,         // Front toe projection (m)
    Bheel_m = 1.95,        // Rear heel projection (m)
    Df_m = 1.00,           // Embedment depth in front of wall (m)
    keyDepth_m = 0.0,      // Optional shear key depth below base soffit (m)
    keyWidth_m = 0.45,     // Shear key width (m)
    beta_deg = 10,         // Backfill slope angle above horizontal (deg)
    frontSlope_deg = 0,    // Front ground downward slope angle (deg)
    // Backfill & foundation soil
    gammaBack = 19.0,      // Backfill bulk unit weight (kN/m³)
    gammaSatBack = 20.5,   // Backfill saturated unit weight (kN/m³)
    phiBack_deg = 35,      // Backfill effective friction angle φ' (deg)
    cBack_kPa = 0,         // Backfill effective cohesion c' (kPa)
    gammaFound = 19.5,     // Foundation soil effective unit weight (kN/m³)
    phiFound_deg = 35,     // Foundation soil φ'_b (deg)
    cFound_kPa = 0,        // Foundation soil c'_b (kPa)
    deltaBaseRatio = 0.85, // Base-soil friction ratio tan(δb)/tan(φ'_b) (cast-in-situ RC ~0.85–1.0)
    // Groundwater & surcharge
    Hw_m = 1.0,            // Groundwater table height behind wall above base soffit (m)
    drainageWeep = true,   // Subsoil drain / weepholes reduce uplift under heel by 50%
    qSurcharge_kPa = 10.0, // Uniform backfill surcharge (Geoguide 1 Cl. 5.5 min 10 kPa)
    // Geoguide 1 design options
    epMethod = 'rankine',  // 'rankine' | 'coulomb' | 'caquot_kerisel'
    deltaBackRatio = 0.5,  // Wall friction ratio on virtual back (ignored if rankine)
    gammaM = 1.2,          // Geoguide 1 Table 7 partial material factor
    gammaF_q = 1.5,        // Geoguide 1 Table 6 partial load factor on adverse surcharge
    includePassive = false,// Geoguide 1 cautions against relying on shallow passive resistance
    // Structural RC (HKBD CoP Concrete 2013)
    fcu = 35,              // Concrete grade (MPa)
    fy = 500,              // Rebar grade (MPa)
    cover_mm = 50,         // Earth-face nominal cover (mm)
    stemDia = 20, stemSpacing = 150,
    toeDia = 16,  toeSpacing = 150,
    heelDia = 16, heelSpacing = 150
  } = inputs;

  // 1. GEOMETRY & VIRTUAL BACK PLANE
  const B_m = +(Btoe_m + tBot_m + Bheel_m).toFixed(3);
  const Hstem_m = Math.max(0.5, +(H_m - tBase_m).toFixed(3));
  const betaRad = Math.max(0, beta_deg) * DEG2RAD;
  const Hslope_m = Bheel_m * Math.tan(betaRad); // Backfill rise over heel
  const Heff_m = +(H_m + Hslope_m).toFixed(3);  // Virtual back height at rear edge of heel

  // 2. GRAVITY DEAD LOADS (Unfactored kN/m & Moments about Front Toe x = 0)
  // Wall concrete components (γc = 24.5 kN/m³)
  const W_base = GAMMA_C * B_m * tBase_m;
  const x_base = B_m / 2;

  const W_stemRect = GAMMA_C * tTop_m * Hstem_m;
  const x_stemRect = Btoe_m + (tBot_m - tTop_m) + tTop_m / 2; // Taper on front face or rear: assume front vertical, rear battered -> let's keep front face vertical!
  // Front face vertical at x = Btoe_m; rear face batters from (Btoe + tTop) at crest to (Btoe + tBot) at base
  const x_stemRectV = Btoe_m + tTop_m / 2;
  const W_stemTri = GAMMA_C * 0.5 * Math.max(0, tBot_m - tTop_m) * Hstem_m;
  const x_stemTri = Btoe_m + tTop_m + Math.max(0, tBot_m - tTop_m) / 3;

  const W_key = keyDepth_m > 0 ? GAMMA_C * keyDepth_m * keyWidth_m : 0;
  const x_key = Btoe_m + tBot_m / 2;

  // Backfill soil prism above heel (plus wedge on battered rear stem face)
  const HwEff = Math.max(0, Math.min(Heff_m, Hw_m));
  const HwAboveBase = Math.max(0, Math.min(Hstem_m, HwEff - tBase_m));
  const HdryAboveBase = Math.max(0, Hstem_m - HwAboveBase);
  const W_soilHeelDry = gammaBack * Bheel_m * HdryAboveBase;
  const W_soilHeelSat = gammaSatBack * Bheel_m * HwAboveBase;
  const W_soilHeel = W_soilHeelDry + W_soilHeelSat;
  const x_soilHeel = Btoe_m + tBot_m + Bheel_m / 2;

  const W_soilSlope = gammaBack * 0.5 * Bheel_m * Hslope_m;
  const x_soilSlope = Btoe_m + tBot_m + (2 / 3) * Bheel_m;

  const W_soilBatter = gammaBack * 0.5 * Math.max(0, tBot_m - tTop_m) * Hstem_m;
  const x_soilBatter = Btoe_m + tTop_m + (2 / 3) * Math.max(0, tBot_m - tTop_m);

  // Soil in front of toe (above base slab) — often omitted conservatively, kept tracked separately
  const W_deadTotal = W_base + W_stemRect + W_stemTri + W_key + W_soilHeel + W_soilSlope + W_soilBatter;
  const M_deadTotal =
    W_base * x_base +
    W_stemRect * x_stemRectV +
    W_stemTri * x_stemTri +
    W_key * x_key +
    W_soilHeel * x_soilHeel +
    W_soilSlope * x_soilSlope +
    W_soilBatter * x_soilBatter;

  // Water uplift under base slab (reduces linearly from heel to toe)
  const uHeel_kPa = GAMMA_W * HwEff * (drainageWeep ? 0.5 : 1.0);
  const uToe_kPa = 0; // Drained front toe
  const U_uplift_kN = 0.5 * (uHeel_kPa + uToe_kPa) * B_m;
  const x_uplift = (2 / 3) * B_m; // Triangular uplift centroid at 2B/3 from toe
  const M_uplift_kNm = U_uplift_kN * x_uplift;

  // Helper to evaluate a complete stability state (ULS Partial Factor OR Unfactored SLS/Lumped)
  function evaluateState(usePartialFactors) {
    const gm = usePartialFactors ? gammaM : 1.0;
    const gfQ_adv = usePartialFactors ? gammaF_q : 1.0;
    const gfQ_fav = usePartialFactors ? 0.0 : 1.0; // Geoguide 1 Table 6: favorable surcharge = 0 at ULS!

    const backSoil = factorSoilStrength(phiBack_deg, cBack_kPa, gm);
    const foundSoil = factorSoilStrength(phiFound_deg, cFound_kPa, gm);
    const tanDeltaBaseF = (Math.tan(phiFound_deg * DEG2RAD) * deltaBaseRatio) / gm;
    const deltaBaseF_deg = Math.atan(tanDeltaBaseF) * (180 / Math.PI);

    // Virtual back friction angle: Rankine uses 0; Coulomb/CK on vertical virtual back uses min(beta, deltaBackRatio*phiF) or deltaBackRatio*phiF
    const deltaVirtual = epMethod === 'rankine' ? 0 : Math.min(backSoil.phiF_deg, backSoil.phiF_deg * deltaBackRatio);
    const epActive = calcActiveEarthPressureCoeff(backSoil.phiF_deg, beta_deg, 0, deltaVirtual, epMethod);

    const active = integrateActiveEarthAndWater({
      H_m: Heff_m,
      Hw_m: HwEff,
      gamma_kN3: gammaBack,
      gammaSat_kN3: gammaSatBack,
      q_kPa: gfQ_adv * qSurcharge_kPa,
      Kah: epActive.Kah,
      Kav: epActive.Kav,
      cF_kPa: backSoil.cF_kPa,
      Kac: epActive.Kac,
      drainageReduction: 1.0
    });

    // Optional passive toe + shear key resistance (factored)
    const epPassive = calcPassiveEarthPressureCoeff(foundSoil.phiF_deg, -frontSlope_deg, 0, Math.min(foundSoil.phiF_deg * 0.5, deltaBaseF_deg), 'caquot_kerisel');
    const Dp_m = Df_m + keyDepth_m;
    const gammaFrontSub = HwEff > 0 ? Math.max(1, gammaFound - GAMMA_W) : gammaFound;
    const Pp_raw = includePassive
      ? (0.5 * epPassive.Kph * gammaFrontSub * Dp_m * Dp_m + epPassive.Kpc * foundSoil.cF_kPa * Dp_m)
      : 0;
    // Geoguide 1: if passive is used, apply additional 0.5 mobilization reduction on shallow passive unless key is deep
    const Pp_mob = includePassive ? 0.5 * Pp_raw : 0;

    // Stabilizing surcharge on heel (0 at ULS per Table 6; 1.0 at SLS)
    const W_qHeel = gfQ_fav * qSurcharge_kPa * Bheel_m;
    const M_qHeel = W_qHeel * x_soilHeel;

    // Vertical downward active earth component on virtual back (at x = B_m)
    const V_pav = active.Pav_kN;
    const M_pav = V_pav * B_m;

    // Net vertical resultant V and horizontal driving H
    const V_net = W_deadTotal + W_qHeel + V_pav - U_uplift_kN;
    const H_drive = active.Pah_kN + active.Pw_kN;

    // Moments about front toe (x = 0)
    const M_res = M_deadTotal + M_qHeel + M_pav;
    const M_ot = active.Mah_kNm + active.Mw_kNm + M_uplift_kNm;
    const M_net = M_res - M_ot;

    const xRes = V_net > 1e-3 ? M_net / V_net : 0;
    const ecc_m = B_m / 2 - xRes;
    const Bprime_m = Math.max(0.05, B_m - 2 * Math.abs(ecc_m));

    // Sliding resistance along base
    const R_fric = Math.max(0, V_net) * tanDeltaBaseF;
    const R_coh = foundSoil.cF_kPa * Bprime_m * 0.5; // Conservative 0.5 cohesion adhesion
    const R_slide = R_fric + R_coh + Pp_mob;

    // Bearing capacity (Vesić 1975 / Geoguide 1 Ch. 9)
    const qOverburden = gammaFrontSub * Df_m;
    const vesic = calcVesicBearingCapacity({
      phiDeg: foundSoil.phiF_deg,
      c_kPa: foundSoil.cF_kPa,
      gammaBase_kN3: gammaFrontSub,
      qOverburden_kPa: qOverburden,
      Bprime_m,
      Lprime_m: 1e6,
      V_kN: Math.max(1, V_net),
      H_kN: Math.max(0, H_drive - Pp_mob),
      groundSlopeDeg: frontSlope_deg,
      baseTiltDeg: 0
    });

    const qUniform_kPa = V_net > 0 ? V_net / Bprime_m : 9999;
    // Trapezoidal pressures (for SLS / structural base design)
    const inMiddleThird = Math.abs(ecc_m) <= B_m / 6 + 1e-6;
    let qMax_trap, qMin_trap;
    if (V_net <= 0) {
      qMax_trap = 9999; qMin_trap = 0;
    } else if (inMiddleThird) {
      qMax_trap = (V_net / B_m) * (1 + (6 * ecc_m) / B_m);
      qMin_trap = (V_net / B_m) * (1 - (6 * ecc_m) / B_m);
    } else {
      const contactL = Math.max(0.05, 3 * (B_m / 2 - Math.abs(ecc_m)));
      qMax_trap = (2 * V_net) / contactL;
      qMin_trap = 0;
    }

    return {
      gm, gfQ_adv, gfQ_fav,
      backSoil, foundSoil,
      tanDeltaBaseF: +tanDeltaBaseF.toFixed(4),
      deltaBaseF_deg: +deltaBaseF_deg.toFixed(2),
      epActive, epPassive, active,
      Pp_mob: +Pp_mob.toFixed(1),
      W_qHeel: +W_qHeel.toFixed(1),
      V_net: +V_net.toFixed(1),
      H_drive: +H_drive.toFixed(1),
      M_res: +M_res.toFixed(1),
      M_ot: +M_ot.toFixed(1),
      xRes: +xRes.toFixed(3),
      ecc_m: +ecc_m.toFixed(3),
      Bprime_m: +Bprime_m.toFixed(3),
      inMiddleThird,
      R_slide: +R_slide.toFixed(1),
      vesic,
      qUniform_kPa: +qUniform_kPa.toFixed(1),
      qMax_trap: +qMax_trap.toFixed(1),
      qMin_trap: +qMin_trap.toFixed(1),
      // Ratios
      urSlide: +(H_drive / Math.max(0.1, R_slide)).toFixed(3),
      urOverturn: +(M_ot / Math.max(0.1, M_res)).toFixed(3),
      urBearing: +(qUniform_kPa / Math.max(0.1, vesic.qUlt_kPa)).toFixed(3),
      fosSlide: +(R_slide / Math.max(0.1, H_drive)).toFixed(2),
      fosOverturn: +(M_res / Math.max(0.1, M_ot)).toFixed(2),
      fosBearing: +(vesic.qUlt_kPa / Math.max(0.1, qUniform_kPa)).toFixed(2)
    };
  }

  // Run BOTH Geoguide 1 Partial Factor ULS and Unfactored SLS / Lumped FOS
  const uls = evaluateState(true);
  const sls = evaluateState(false);

  // SLS Middle-Third UR: |e_sls| / (B/6)
  const eccLim_m = B_m / 6;
  const urEccSLS = +(Math.abs(sls.ecc_m) / Math.max(0.01, eccLim_m)).toFixed(3);

  // 3. STRUCTURAL RC DESIGN (HKBD CoP Concrete 2013 ULS: 1.4 Earth/Water/Dead, 1.6 Surcharge)
  // 3a. Wall Stem (height Hstem_m, unfactored characteristic soil φ' with structural load factors 1.4/1.6)
  const epStem = calcActiveEarthPressureCoeff(phiBack_deg, beta_deg, 0, epMethod === 'rankine' ? 0 : Math.min(phiBack_deg, phiBack_deg * deltaBackRatio), epMethod);
  const stemEarth = integrateActiveEarthAndWater({
    H_m: Hstem_m,
    Hw_m: HwAboveBase,
    gamma_kN3: gammaBack,
    gammaSat_kN3: gammaSatBack,
    q_kPa: 0, // Surcharge handled separately with 1.6 factor!
    Kah: epStem.Kah,
    Kav: 0,
    cF_kPa: cBack_kPa,
    Kac: epStem.Kac,
    drainageReduction: 1.0
  });
  const Pq_stem = epStem.Kah * qSurcharge_kPa * Hstem_m;
  const Mq_stem = Pq_stem * (Hstem_m / 2);

  const V_stem_uls = +(1.4 * (stemEarth.Pah_kN + stemEarth.Pw_kN) + 1.6 * Pq_stem).toFixed(1);
  const M_stem_uls = +(1.4 * (stemEarth.Mah_kNm + stemEarth.Mw_kNm) + 1.6 * Mq_stem).toFixed(1);
  const rcStem = checkRCSectionCoP2013({
    M_kNm_m: M_stem_uls, V_kN_m: V_stem_uls,
    h_mm: Math.round(tBot_m * 1000), cover_mm, fcu, fy,
    barDia: stemDia, barSpacing: stemSpacing
  });

  // 3b. Base Toe Slab (cantilever Btoe_m, factored upward pressure 1.4 * sls trapezoid minus 1.0 * toe self-weight)
  const qToeEdge = 1.4 * sls.qMax_trap;
  const qToeStem = 1.4 * (sls.qMax_trap - ((sls.qMax_trap - sls.qMin_trap) * Btoe_m) / B_m);
  const wToeSelf = 1.0 * (GAMMA_C * tBase_m);
  const qNetEdge = Math.max(0, qToeEdge - wToeSelf);
  const qNetStem = Math.max(0, qToeStem - wToeSelf);
  const V_toe_uls = +(0.5 * (qNetEdge + qNetStem) * Btoe_m).toFixed(1);
  const M_toe_uls = +(qNetStem * Btoe_m * Btoe_m / 2 + 0.5 * (qNetEdge - qNetStem) * Btoe_m * (2 * Btoe_m / 3)).toFixed(1);
  const rcToe = checkRCSectionCoP2013({
    M_kNm_m: M_toe_uls, V_kN_m: V_toe_uls,
    h_mm: Math.round(tBase_m * 1000), cover_mm, fcu, fy,
    barDia: toeDia, barSpacing: toeSpacing
  });

  // 3c. Base Heel Slab (cantilever Bheel_m, downward 1.4*(soil+base) + 1.6*q minus 1.0*min bearing under heel)
  const qHeelEdge = 1.0 * sls.qMin_trap;
  const qHeelStem = 1.0 * (sls.qMin_trap + ((sls.qMax_trap - sls.qMin_trap) * Bheel_m) / B_m);
  const wHeelDown = 1.4 * (GAMMA_C * tBase_m + gammaBack * HdryAboveBase + gammaSatBack * HwAboveBase + 0.5 * gammaBack * Hslope_m) + 1.6 * qSurcharge_kPa;
  const qHeelNetEdge = Math.max(0, wHeelDown - qHeelEdge);
  const qHeelNetStem = Math.max(0, wHeelDown - qHeelStem);
  const V_heel_uls = +(0.5 * (qHeelNetEdge + qHeelNetStem) * Bheel_m).toFixed(1);
  const M_heel_uls = +(qHeelNetStem * Bheel_m * Bheel_m / 2 + 0.5 * (qHeelNetEdge - qHeelNetStem) * Bheel_m * (2 * Bheel_m / 3)).toFixed(1);
  const rcHeel = checkRCSectionCoP2013({
    M_kNm_m: M_heel_uls, V_kN_m: V_heel_uls,
    h_mm: Math.round(tBase_m * 1000), cover_mm, fcu, fy,
    barDia: heelDia, barSpacing: heelSpacing
  });

  const urRC = Math.max(rcStem.urFlex, rcStem.urShear, rcToe.urFlex, rcToe.urShear, rcHeel.urFlex, rcHeel.urShear);
  const surchargeWarn = qSurcharge_kPa < GEOGUIDE1_FACTORS.minSurcharge_kPa;

  const formulaSheets = {
    earthPressure: [
      {
        label: `Geoguide 1 Table 7 Factored Soil Strength (γm = ${gammaM})`,
        formula: "φ'_f = atan(tan φ' / γm) ;  c'_f = c' / γm ;  δ_bf = atan(tan δ_b / γm)",
        sub: `Backfill φ'=${phiBack_deg}° → φ'_f=${uls.backSoil.phiF_deg}°, c'_f=${uls.backSoil.cF_kPa} kPa; Base δ_bf=${uls.deltaBaseF_deg}° (tan δ_bf=${uls.tanDeltaBaseF})`
      },
      {
        label: `Active Earth Pressure (${epMethod.toUpperCase()}, Virtual Back Heff = ${Heff_m} m, γf,q = ${gammaF_q})`,
        formula: 'p_a(z) = max(0, K_ah·(γ·z + γf,q·q) − c\'_f·K_ac) ;  P_w = 0.5·γ_w·H_w²',
        sub: `Ka=${uls.epActive.Ka} (Kah=${uls.epActive.Kah}, Kav=${uls.epActive.Kav}) → Pah=${uls.active.Pah_kN} kN/m (y=${uls.active.yPa_m}m), Pw=${uls.active.Pw_kN} kN/m (y=${uls.active.yPw_m}m)`
      }
    ],
    sliding: [
      {
        label: 'ULS Sliding Check (Geoguide 1 Tables 6 & 7: H_d ≤ R_slide,d)',
        formula: "H_d = P_ah,d + P_w  ≤  R_slide,d = V_d·tan(δ_bf) + 0.5·c'_bf·B' + P_p,mob",
        sub: `H_d = ${uls.H_drive} kN/m vs R_slide,d = ${uls.R_slide} kN/m → UR = ${uls.urSlide} (Lumped FOS = ${sls.fosSlide} vs ≥ 1.50)`
      }
    ],
    overturning: [
      {
        label: 'ULS Overturning & SLS Middle-Third Eccentricity Check (about Toe)',
        formula: 'M_ot,d ≤ M_res,d  ;  |e_SLS| = |B/2 − (M_res,SLS − M_ot,SLS)/V_SLS| ≤ B/6',
        sub: `ULS: M_ot=${uls.M_ot} vs M_res=${uls.M_res} kNm/m (UR=${uls.urOverturn}, Lumped FOS=${sls.fosOverturn}); SLS: e=${sls.ecc_m} m vs B/6=${eccLim_m.toFixed(3)} m (UR=${urEccSLS})`
      }
    ],
    bearing: [
      {
        label: 'ULS Vesić (1975) Bearing Capacity (Geoguide 1 Ch. 9 & Fig. A2)',
        formula: "B' = B − 2|e_d| ;  q_d = V_d / B' ≤ q_ult,f = c'_f·Nc·ic·gc + q'_0·Nq·iq·gq + 0.5·γ'·B'·Nγ·iγ·gγ",
        sub: `B'=${uls.Bprime_m} m, Nc=${uls.vesic.Nc}, Nq=${uls.vesic.Nq}, Nγ=${uls.vesic.Ngamma}, iq=${uls.vesic.iq}, iγ=${uls.vesic.igamma} → q_d=${uls.qUniform_kPa} vs q_ult,f=${uls.vesic.qUlt_kPa} kPa (UR=${uls.urBearing}, Lumped FOS=${sls.fosBearing})`
      }
    ],
    structural: [
      {
        label: 'Wall Stem ULS Flexure & Shear (HKBD CoP Concrete 2013: 1.4·E + 1.6·Q)',
        formula: 'M_stem = 1.4·(M_ah + M_w) + 1.6·M_q ;  As = M/(0.87·fy·z) ;  v ≤ vc (Table 6.3)',
        sub: `M=${M_stem_uls} kNm/m, V=${V_stem_uls} kN/m → As,req=${rcStem.AsDesign}/${rcStem.AsProv} mm²/m (UR=${rcStem.urFlex}), v=${rcStem.v_MPa}/${rcStem.vc_MPa} MPa (UR=${rcStem.urShear})`
      },
      {
        label: 'Toe & Heel Base Slabs ULS Flexure & Shear (CoP Concrete 2013)',
        formula: 'Toe: M_toe (bot steel) ;  Heel: M_heel (top steel) ;  v ≤ vc',
        sub: `Toe: M=${M_toe_uls} kNm/m (As=${rcToe.AsDesign}/${rcToe.AsProv}, UR=${Math.max(rcToe.urFlex, rcToe.urShear).toFixed(3)}); Heel: M=${M_heel_uls} kNm/m (As=${rcHeel.AsDesign}/${rcHeel.AsProv}, UR=${Math.max(rcHeel.urFlex, rcHeel.urShear).toFixed(3)})`
      }
    ]
  };

  const checks = [
    { key: 'ULS Sliding (Geoguide 1 Tbl 6–7)', ur: uls.urSlide },
    { key: 'ULS Overturning (Geoguide 1 Tbl 6–7)', ur: uls.urOverturn },
    { key: 'ULS Vesić Bearing Capacity (Ch. 9)', ur: uls.urBearing },
    { key: 'SLS Middle-Third Eccentricity (e ≤ B/6)', ur: urEccSLS },
    { key: 'Structural RC Stem/Toe/Heel (CoP 2013)', ur: +urRC.toFixed(3) }
  ];
  let governing = checks[0];
  for (const c of checks) if (c.ur > governing.ur) governing = c;

  return {
    element: 'cantilever',
    geometry: {
      H_m, tBase_m, tTop_m, tBot_m, Btoe_m, Bheel_m, B_m, Hstem_m, Df_m,
      keyDepth_m, keyWidth_m, beta_deg, frontSlope_deg, Hslope_m: +Hslope_m.toFixed(3), Heff_m, HwEff
    },
    weights: {
      W_base: +W_base.toFixed(1), x_base: +x_base.toFixed(3),
      W_stemRect: +W_stemRect.toFixed(1), x_stemRect: +x_stemRectV.toFixed(3),
      W_stemTri: +W_stemTri.toFixed(1), x_stemTri: +x_stemTri.toFixed(3),
      W_key: +W_key.toFixed(1), x_key: +x_key.toFixed(3),
      W_soilHeel: +W_soilHeel.toFixed(1), x_soilHeel: +x_soilHeel.toFixed(3),
      W_soilSlope: +W_soilSlope.toFixed(1), x_soilSlope: +x_soilSlope.toFixed(3),
      W_soilBatter: +W_soilBatter.toFixed(1), x_soilBatter: +x_soilBatter.toFixed(3),
      W_deadTotal: +W_deadTotal.toFixed(1), M_deadTotal: +M_deadTotal.toFixed(1),
      uHeel_kPa: +uHeel_kPa.toFixed(2), U_uplift_kN: +U_uplift_kN.toFixed(1), M_uplift_kNm: +M_uplift_kNm.toFixed(1)
    },
    uls,
    sls: { ...sls, eccLim_m: +eccLim_m.toFixed(3), urEcc: urEccSLS, passEcc: urEccSLS <= 1.0 },
    lumped: {
      fosSlide: sls.fosSlide, passSlide: sls.fosSlide >= GEOGUIDE1_FACTORS.fosSlideMin,
      fosOverturn: sls.fosOverturn, passOverturn: sls.fosOverturn >= GEOGUIDE1_FACTORS.fosOverturnMin,
      fosBearing: sls.fosBearing, passBearing: sls.fosBearing >= GEOGUIDE1_FACTORS.fosBearingMin
    },
    structural: {
      stem: { ...rcStem, M_uls: M_stem_uls, V_uls: V_stem_uls, barDia: stemDia, barSpacing: stemSpacing },
      toe:  { ...rcToe,  M_uls: M_toe_uls,  V_uls: V_toe_uls,  barDia: toeDia,  barSpacing: toeSpacing },
      heel: { ...rcHeel, M_uls: M_heel_uls, V_uls: V_heel_uls, barDia: heelDia, barSpacing: heelSpacing },
      ur: +urRC.toFixed(3),
      pass: rcStem.pass && rcToe.pass && rcHeel.pass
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
