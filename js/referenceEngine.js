// HK GEO Geoguide 1 (Ch. 6 & Ch. 9 / Fig. A2) — Earth Pressure & Vesić Bearing Capacity Reference Toolbox
// Side-by-side comparison of Rankine, Coulomb, Caquot–Kerisel (Log-Spiral) & At-Rest K0,
// plus full Vesić (1975) shallow foundation bearing capacity check with all modification factors.

import {
  factorSoilStrength, calcActiveEarthPressureCoeff, calcPassiveEarthPressureCoeff,
  calcAtRestK0, integrateActiveEarthAndWater, calcVesicBearingCapacity
} from './geoCore.js';

function validateReferenceInputs(d) {
  const errs = [];
  if (!(d.phi_deg > 0)) errs.push('Soil friction angle φ\' must be > 0° (內摩擦角 φ\' 必須 > 0°).');
  if (d.c_kPa < 0) errs.push('Soil cohesion c\' cannot be negative (黏聚力 c\' 不可為負數).');
  if (!(d.gamma_kN3 > 0) || !(d.gammaSat_kN3 > 0)) errs.push('Unit weights γ must be > 0 kN/m³ (重度必須 > 0).');
  if (!(d.H_m > 0)) errs.push('Wall height H must be > 0 m (擋土高 H 必須 > 0 m).');
  if (d.Hw_m < 0 || d.qSurcharge_kPa < 0 || d.Df_m < 0) errs.push('Water height, surcharge, and embedment cannot be negative (水位、超載及埋深不可為負數).');
  if (!(d.B_m > 0) || !(d.L_m > 0)) errs.push('Foundation width B and length L must be > 0 m (基礎寬 B 與長 L 必須 > 0 m).');
  if (!(d.V_kN > 0) || d.H_load_kN < 0) errs.push('Vertical load V must be > 0 and horizontal load H ≥ 0 (豎向力必須 > 0、水平力 ≥ 0).');
  if (d.eB_m < 0 || d.eB_m >= d.B_m / 2) errs.push(`Eccentricity eB must satisfy 0 ≤ eB < B/2 (${(d.B_m / 2).toFixed(2)} m) (偏心距須小於 B/2).`);
  if (d.beta_deg < 0 || d.groundSlope_deg < 0 || d.baseTilt_deg < 0) errs.push('Slope and tilt angles cannot be negative (坡角及傾角不可為負數).');
  if (d.ocr < 1.0 || d.gammaM < 1.0 || d.gammaF_q < 1.0) errs.push('OCR and partial factors must be ≥ 1.0 (OCR 及分項係數必須 ≥ 1.0).');
  return errs;
}

export function checkGeotechReferenceGG1(inputs) {
  const {
    ref = 'GEO-REF-1',
    phi_deg = 35,
    c_kPa = 5,
    gamma_kN3 = 19.0,
    gammaSat_kN3 = 20.5,
    beta_deg = 15,
    alpha_deg = 0,
    deltaRatio = 0.67,
    ocr = 1.0,
    H_m = 4.0,
    Hw_m = 1.0,
    qSurcharge_kPa = 10.0,
    gammaM = 1.2,
    gammaF_q = 1.5,
    B_m = 2.8,
    L_m = 20.0,
    Df_m = 1.0,
    V_kN = 280,
    H_load_kN = 85,
    eB_m = 0.30,
    groundSlope_deg = 0,
    baseTilt_deg = 0
  } = inputs;

  const validationErrors = validateReferenceInputs({
    phi_deg, c_kPa, gamma_kN3, gammaSat_kN3, H_m, Hw_m, qSurcharge_kPa, Df_m,
    B_m, L_m, V_kN, H_load_kN, eB_m, beta_deg, groundSlope_deg, baseTilt_deg, ocr, gammaM, gammaF_q
  });
  if (validationErrors.length > 0) {
    return {
      element: 'reference',
      invalid: true,
      validationErrors,
      summary: { pass: false, maxUR: null, governingCheck: 'Invalid Input Parameters' }
    };
  }

  const soilF = factorSoilStrength(phi_deg, c_kPa, gammaM);
  const deltaChar = Math.min(phi_deg, phi_deg * deltaRatio);
  const deltaFact = Math.min(soilF.phiF_deg, soilF.phiF_deg * deltaRatio);

  const rankineA_f = calcActiveEarthPressureCoeff(soilF.phiF_deg, beta_deg, 0, 0, 'rankine');
  const coulombA_f = calcActiveEarthPressureCoeff(soilF.phiF_deg, beta_deg, alpha_deg, deltaFact, 'coulomb');
  const ckA_f      = calcActiveEarthPressureCoeff(soilF.phiF_deg, beta_deg, alpha_deg, deltaFact, 'caquot_kerisel');

  const rankineP_f = calcPassiveEarthPressureCoeff(soilF.phiF_deg, -beta_deg, 0, 0, 'rankine');
  const coulombP_f = calcPassiveEarthPressureCoeff(soilF.phiF_deg, 0, alpha_deg, deltaFact, 'coulomb');
  const ckP_f      = calcPassiveEarthPressureCoeff(soilF.phiF_deg, 0, alpha_deg, deltaFact, 'caquot_kerisel');

  const rankineA_c = calcActiveEarthPressureCoeff(phi_deg, beta_deg, 0, 0, 'rankine');
  const coulombA_c = calcActiveEarthPressureCoeff(phi_deg, beta_deg, alpha_deg, deltaChar, 'coulomb');
  const ckA_c      = calcActiveEarthPressureCoeff(phi_deg, beta_deg, alpha_deg, deltaChar, 'caquot_kerisel');
  const ckP_c      = calcPassiveEarthPressureCoeff(phi_deg, 0, alpha_deg, deltaChar, 'caquot_kerisel');

  const K0_char = calcAtRestK0(phi_deg, ocr, beta_deg);
  const K0_fact = calcAtRestK0(soilF.phiF_deg, ocr, beta_deg);

  const thrustF = integrateActiveEarthAndWater({
    H_m, Hw_m, gamma_kN3, gammaSat_kN3,
    q_kPa: gammaF_q * qSurcharge_kPa,
    Kah: ckA_f.Kah, Kav: ckA_f.Kav,
    cF_kPa: soilF.cF_kPa, Kac: ckA_f.Kac,
    drainageReduction: 1.0
  });

  const Bprime_m = Math.max(0.05, +(B_m - 2 * Math.abs(eB_m)).toFixed(3));
  const Lprime_m = Math.max(Bprime_m, Number(L_m) || 1e6);
  const isStrip = Lprime_m > 100 * Bprime_m;
  const gammaEff = Hw_m > 0 ? Math.max(1, gammaSat_kN3 - 9.81) : gamma_kN3;
  const qOverburden = gammaEff * Df_m;

  const V_calc = isStrip ? V_kN : V_kN * Lprime_m;
  const H_calc = isStrip ? H_load_kN : H_load_kN * Lprime_m;

  const vesicF = calcVesicBearingCapacity({
    phiDeg: soilF.phiF_deg, c_kPa: soilF.cF_kPa,
    gammaBase_kN3: gammaEff, qOverburden_kPa: qOverburden,
    Bprime_m, Lprime_m, V_kN: V_calc, H_kN: H_calc,
    groundSlopeDeg: groundSlope_deg, baseTiltDeg: baseTilt_deg
  });

  const vesicC = calcVesicBearingCapacity({
    phiDeg: phi_deg, c_kPa,
    gammaBase_kN3: gammaEff, qOverburden_kPa: qOverburden,
    Bprime_m, Lprime_m, V_kN: V_calc, H_kN: H_calc,
    groundSlopeDeg: groundSlope_deg, baseTiltDeg: baseTilt_deg
  });

  const qApplied_kPa = +(V_kN / Bprime_m).toFixed(1);
  const urBearing = +(qApplied_kPa / Math.max(0.1, vesicF.qUlt_kPa)).toFixed(3);
  const fosBearing = +(vesicC.qUlt_kPa / Math.max(0.1, qApplied_kPa)).toFixed(2);
  const eccLim_m = +(B_m / 6).toFixed(3);
  const urEcc = +(Math.abs(eB_m) / Math.max(0.01, eccLim_m)).toFixed(3);

  const formulaSheets = {
    earthPressure: [
      {
        label: `Geoguide 1 Table 7 Factored Shear Strength (γm = ${gammaM})`,
        formula: "φ'_f = atan(tan φ' / γm) ;  c'_f = c' / γm ;  δ_f = r_δ·φ'_f",
        sub: `Characteristic: φ'=${phi_deg}°, c'=${c_kPa} kPa → Factored: φ'_f=${soilF.phiF_deg}°, c'_f=${soilF.cF_kPa} kPa, δ_f=${deltaFact.toFixed(2)}°`
      },
      {
        label: 'Earth Pressure Theory Comparison (Geoguide 1 Ch. 6)',
        formula: 'Rankine (δ=0) vs Coulomb (planar) vs Caquot–Kerisel (log-spiral safe Kp)',
        sub: `Factored Ka: Rankine=${rankineA_f.Ka}, Coulomb=${coulombA_f.Ka}, CK=${ckA_f.Ka} | Factored Kp: Rankine=${rankineP_f.Kp}, Coulomb=${coulombP_f.Kp}, CK=${ckP_f.Kp} | K0=${K0_char}`
      }
    ],
    bearing: [
      {
        label: 'Vesić (1975) Bearing Capacity Factors & Modifiers (Geoguide 1 Ch. 9)',
        formula: "q_ult,f = c'_f·Nc·sc·ic·gc·tc + q'_0·Nq·sq·iq·gq·tq + 0.5·γ'·B'·Nγ·sγ·iγ·gγ·tγ",
        sub: `B'=${Bprime_m} m, Nc=${vesicF.Nc}, Nq=${vesicF.Nq}, Nγ=${vesicF.Ngamma} | sc/sq/sγ=${vesicF.sc}/${vesicF.sq}/${vesicF.sgamma} | ic/iq/iγ=${vesicF.ic}/${vesicF.iq}/${vesicF.igamma}`
      },
      {
        label: 'Applied Stress vs Factored Ultimate (Governing) & Ref. Lumped FOS',
        formula: "q_d = V / B' ≤ q_ult,f  (Ref. Lumped FOS = q_ult,char / q_d, non-governing)",
        sub: `q_d = ${qApplied_kPa} kPa vs q_ult,f = ${vesicF.qUlt_kPa} kPa (UR = ${urBearing}); Ref. Unfactored q_ult = ${vesicC.qUlt_kPa} kPa (Ref. FOS = ${fosBearing})`
      }
    ]
  };

  const maxUR = Math.max(urBearing, urEcc);
  const gov = urBearing >= urEcc ? 'ULS Vesić Bearing Capacity (Ch. 9)' : 'SLS Middle-Third Eccentricity (e ≤ B/6)';

  return {
    element: 'reference',
    invalid: false,
    validationErrors: [],
    soil: { phi_deg, c_kPa, gamma_kN3, gammaSat_kN3, gammaM, soilF, deltaChar: +deltaChar.toFixed(2), deltaFact: +deltaFact.toFixed(2) },
    earthPressure: {
      H_m, Hw_m, beta_deg, alpha_deg, qSurcharge_kPa, gammaF_q,
      rankineA_f, coulombA_f, ckA_f,
      rankineP_f, coulombP_f, ckP_f,
      rankineA_c, coulombA_c, ckA_c, ckP_c,
      K0_char, K0_fact, thrustF
    },
    bearing: {
      B_m, L_m, Df_m, eB_m, Bprime_m, Lprime_m, isStrip,
      V_kN, H_load_kN, groundSlope_deg, baseTilt_deg,
      qOverburden: +qOverburden.toFixed(1),
      vesicF, vesicC, qApplied_kPa, urBearing, fosBearing,
      eccLim_m, urEcc, passBearing: urBearing <= 1.0, passEcc: urEcc <= 1.0
    },
    formulaSheets,
    summary: {
      pass: maxUR <= 1.0,
      maxUR: +maxUR.toFixed(3),
      governingCheck: gov
    }
  };
}
