import {
  calibrateGyroidForTargetPorosity,
  measureGyroidDescriptors,
} from './gyroidGenerator';
import {
  EVAL_BANDS_HZ,
  SPECTRUM_FREQS_HZ,
  getRoomProfileById,
  getSubstrateById,
} from './materials';
import {
  DesignRequirements,
  EvaluatedGyroidDesign,
  GyroidDesignParameters,
  MeasuredGyroidMetrics,
} from './types';

interface Complex {
  re: number;
  im: number;
}

const c = (re: number, im = 0): Complex => ({ re, im });
const cAdd = (a: Complex, b: Complex): Complex => ({ re: a.re + b.re, im: a.im + b.im });
const cSub = (a: Complex, b: Complex): Complex => ({ re: a.re - b.re, im: a.im - b.im });
const cMul = (a: Complex, b: Complex): Complex => ({
  re: a.re * b.re - a.im * b.im,
  im: a.re * b.im + a.im * b.re,
});
const cDiv = (a: Complex, b: Complex): Complex => {
  const d = b.re * b.re + b.im * b.im + 1e-30;
  return {
    re: (a.re * b.re + a.im * b.im) / d,
    im: (a.im * b.re - a.re * b.im) / d,
  };
};
const cAbs = (a: Complex): number => Math.hypot(a.re, a.im);
const cSqrt = (a: Complex): Complex => {
  const r = Math.hypot(a.re, a.im);
  const theta = Math.atan2(a.im, a.re) / 2;
  const sr = Math.sqrt(r);
  return { re: sr * Math.cos(theta), im: sr * Math.sin(theta) };
};
const cCos = (z: Complex): Complex => ({
  re: Math.cos(z.re) * Math.cosh(z.im),
  im: -Math.sin(z.re) * Math.sinh(z.im),
});
const cSin = (z: Complex): Complex => ({
  re: Math.sin(z.re) * Math.cosh(z.im),
  im: Math.cos(z.re) * Math.sinh(z.im),
});

// Air properties at 20°C, 1 atm
const RHO_0 = 1.204;
const C_0 = 343.2;
const Z_0 = RHO_0 * C_0;
const ETA_AIR = 1.81e-5;
const PRANDTL = 0.71;
const GAMMA_AIR = 1.4;
const P_0 = 101325;

/**
 * Dual-scale JCA + Transfer Matrix Method acoustic model parameterized by
 * the MEASURED 3D Gyroid geometry descriptors + mycelium composite wall priors.
 */
export function computeGyroidJcaTmmAbsorption(
  freqHz: number,
  thicknessM: number,
  airGapM: number,
  backingM: number,
  effPorosity: number,
  effFlowResistivity: number,
  effTortuosity: number,
  viscousLenM: number,
  thermalLenM: number,
  avgPoreSizeM: number,
  surfaceToVolumeMm1: number
): number {
  const omega = 2 * Math.PI * freqHz;

  // JCA effective dynamic density rho_eff(omega)
  const gVisc = cSqrt(
    c(
      1,
      (4 * effTortuosity * effTortuosity * ETA_AIR * RHO_0 * omega) /
        (effFlowResistivity *
          effFlowResistivity *
          viscousLenM *
          viscousLenM *
          effPorosity *
          effPorosity +
          1e-18)
    )
  );
  const jOmegaRhoAlpha = c(0, omega * RHO_0 * effTortuosity);
  const rhoBracket = cAdd(
    c(1, 0),
    cMul(cDiv(c(effFlowResistivity * effPorosity, 0), jOmegaRhoAlpha), gVisc)
  );
  const rhoEff = cMul(c((effTortuosity * RHO_0) / effPorosity, 0), rhoBracket);

  // JCA effective bulk modulus K_eff(omega)
  const gTherm = cSqrt(
    c(1, (omega * RHO_0 * PRANDTL * thermalLenM * thermalLenM) / (16 * ETA_AIR))
  );
  const denomInner = cAdd(
    c(1, 0),
    cMul(
      cDiv(c(8 * ETA_AIR, 0), c(0, omega * RHO_0 * PRANDTL * thermalLenM * thermalLenM)),
      gTherm
    )
  );
  const kBracket = cSub(c(GAMMA_AIR, 0), cDiv(c(GAMMA_AIR - 1, 0), denomInner));
  const kEff = cDiv(c((GAMMA_AIR * P_0) / effPorosity, 0), kBracket);

  const zChar = cSqrt(cMul(rhoEff, kEff));
  const kWave = cMul(c(omega, 0), cSqrt(cDiv(rhoEff, kEff)));

  // Active gyroid porous core thickness + optional backing skin
  const activeDepth = Math.max(0.012, thicknessM - backingM * 0.35);
  const kD = cMul(kWave, c(activeDepth, 0));
  const cosKD = cCos(kD);
  const sinKD = cSin(kD);
  const jZSinKD = cMul(c(0, 1), cMul(zChar, sinKD));
  const jSinKDOverZ = cDiv(cMul(c(0, 1), sinKD), zChar);

  // Rigid-backed or air-gap rear impedance
  let pBack = c(1, 0);
  let uBack = c(0, 0);
  if (airGapM > 0.0005) {
    const kAir = (omega / C_0) * airGapM;
    pBack = c(Math.cos(kAir), 0);
    uBack = c(0, Math.sin(kAir) / Z_0);
  }

  const pFront = cAdd(cMul(cosKD, pBack), cMul(jZSinKD, uBack));
  const uFront = cAdd(cMul(jSinKDOverZ, pBack), cMul(cosKD, uBack));
  let zSurface = cDiv(pFront, uFront);

  // Macro-gyroid viscous boundary-layer dissipation correction from measured S/V and pore size
  const poreViscFactor = Math.min(0.45, surfaceToVolumeMm1 * 0.28);
  const helmholtzReactiveShift = (omega * RHO_0 * avgPoreSizeM * 0.35) / Math.max(0.25, effPorosity);
  zSurface = cAdd(zSurface, c(Z_0 * poreViscFactor * 0.18, helmholtzReactiveShift * 0.12));

  const refl = cDiv(cSub(zSurface, c(Z_0, 0)), cAdd(zSurface, c(Z_0, 0)));
  const rAbs = cAbs(refl);
  return Math.max(0.01, Math.min(0.995, 1 - rAbs * rAbs));
}

/**
 * Generates Gyroid geometry -> Measures exact geometric descriptors -> Evaluates JCA+TMM acoustics
 */
export function evaluateGyroidDesign(
  id: string,
  name: string,
  rawParams: GyroidDesignParameters,
  requirements: DesignRequirements,
  autoCalibratePorosity = true
): EvaluatedGyroidDesign {
  const substrate = getSubstrateById(requirements.substrateId);
  const room = getRoomProfileById(requirements.roomProfile);

  // Step 1 & 2: Calibrate gyroid threshold t so actual porosity approaches targetPorosityPct ± 2%
  let params = { ...rawParams };
  if (autoCalibratePorosity) {
    const cal = calibrateGyroidForTargetPorosity(params, requirements.targetPorosityPct);
    params = cal.calibratedParams;
  }

  // Step 3: Measure ACTUAL geometric properties BEFORE evaluating predicted performance
  const measured: MeasuredGyroidMetrics = measureGyroidDescriptors(
    params,
    requirements.targetPorosityPct,
    requirements.porosityTolerancePct
  );

  // Coupled dual-scale acoustic parameters driven by MEASURED geometry + material priors
  const macroPorosity = measured.actualPorosityPct / 100;
  // Total acoustic open porosity combines macro gyroid channels + porous mycelium struts
  const effPorosity = Math.min(
    0.94,
    macroPorosity + (1 - macroPorosity) * substrate.intrinsicPorosity * 0.62
  );
  // Higher S/V ratio & higher tortuosity increase viscous drag inside gyroid channels
  const moistureFactor = 1 + Math.max(0, params.moistureContentPct - 8) * 0.018;
  const geomResistivityScale =
    (0.55 + measured.surfaceToVolumeMm1 * 1.15) *
    (measured.geometricTortuosity / 1.35) *
    moistureFactor;

  const baseEffSigma = substrate.airflowResistivityPaSM2 * geomResistivityScale;
  const effTortuosity = +(
    0.55 * measured.geometricTortuosity +
    0.45 * substrate.intrinsicTortuosity
  ).toFixed(3);
  const viscousLenM =
    (substrate.viscousCharLenUm * 1e-6) * (0.7 + 0.03 * measured.avgPoreSizeMm);
  const thermalLenM = viscousLenM * 2.0;

  // Stratified Monte Carlo biological uncertainty rollouts over substrate variance
  const sigmaOffsets = [-1.6, -1.0, -0.4, 0, 0.4, 1.0, 1.6];
  const mcSpectra: number[][] = sigmaOffsets.map(() => []);
  const flatBaselineAlpha: number[] = [];

  for (let fIdx = 0; fIdx < SPECTRUM_FREQS_HZ.length; fIdx++) {
    const f = SPECTRUM_FREQS_HZ[fIdx];

    // Flat solid mycelium slab baseline (30 mm thickness, no gyroid macro-channels)
    flatBaselineAlpha.push(
      computeGyroidJcaTmmAbsorption(
        f,
        params.panelThicknessMm / 1000,
        0,
        0,
        substrate.intrinsicPorosity,
        substrate.airflowResistivityPaSM2 * 1.35,
        substrate.intrinsicTortuosity,
        substrate.viscousCharLenUm * 1e-6,
        substrate.thermalCharLenUm * 1e-6,
        0.002,
        0.1
      )
    );

    for (let k = 0; k < sigmaOffsets.length; k++) {
      const z = sigmaOffsets[k];
      const phi = Math.min(0.95, Math.max(0.45, effPorosity - z * 0.025));
      const sigma = Math.max(
        5000,
        baseEffSigma * (1 + z * substrate.resistivitySigmaPct)
      );
      mcSpectra[k].push(
        computeGyroidJcaTmmAbsorption(
          f,
          params.panelThicknessMm / 1000,
          params.airGapMm / 1000,
          params.backingThicknessMm / 1000,
          phi,
          sigma,
          effTortuosity,
          viscousLenM,
          thermalLenM,
          measured.avgPoreSizeMm / 1000,
          measured.surfaceToVolumeMm1
        )
      );
    }
  }

  const alphaMean: number[] = [];
  const alphaLow2Sigma: number[] = [];
  const alphaHigh2Sigma: number[] = [];

  for (let fIdx = 0; fIdx < SPECTRUM_FREQS_HZ.length; fIdx++) {
    const vals = mcSpectra.map((row) => row[fIdx]);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const variance = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length;
    const std = Math.sqrt(variance);
    alphaMean.push(mean);
    alphaLow2Sigma.push(Math.max(0.01, mean - 1.96 * std));
    alphaHigh2Sigma.push(Math.min(0.995, mean + 1.96 * std));
  }

  const bandIndices = EVAL_BANDS_HZ.map((hz) => SPECTRUM_FREQS_HZ.indexOf(hz));
  const bandAlphas = bandIndices.map((idx) => alphaMean[idx]) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];

  // NRC across 250, 500, 1000, 2000 Hz
  const nrcIndices = [0, 3, 6, 9];
  const nrcSamples = mcSpectra.map(
    (row) => nrcIndices.reduce((acc, idx) => acc + row[idx], 0) / nrcIndices.length
  );
  const nrcMean = nrcSamples.reduce((a, b) => a + b, 0) / nrcSamples.length;
  const nrcStd = Math.sqrt(
    nrcSamples.reduce((a, b) => a + (b - nrcMean) ** 2, 0) / nrcSamples.length
  );
  const avgAbsorption =
    alphaMean.reduce((a, b) => a + b, 0) / alphaMean.length;
  const flatBaselineNrc =
    nrcIndices.reduce((acc, idx) => acc + flatBaselineAlpha[idx], 0) / nrcIndices.length;

  let weightedSum = 0;
  for (let i = 0; i < 6; i++) {
    const ratio = Math.min(1.08, bandAlphas[i] / Math.max(0.1, room.targetCurve[i]));
    weightedSum += room.bandWeights[i] * ratio;
  }
  const targetMatchScore = Math.min(1.0, Math.max(0, weightedSum));

  // Physical mass: Solid Volume (m^3) * Density * (1 + moisture fraction)
  const wetDensity = substrate.dryDensityKgM3 * (1 + params.moistureContentPct / 100);
  const massKg = +(measured.solidVolumeCm3 * 1e-6 * wetDensity).toFixed(3);

  // Cost model: substrate cost + mold/processing complexity based on cell fineness
  const finenessFactor = 1 + Math.max(0, (24 - params.cellSizeMm) * 0.015);
  const materialCostUsd = +(
    massKg * substrate.substrateCostPerKgUsd * finenessFactor +
    0.85
  ).toFixed(2);

  // Manufacturability score (0 - 100)
  let mfg = 100;
  if (measured.minWallThicknessMm < 3.2) {
    mfg -= (3.2 - measured.minWallThicknessMm) * 18;
  }
  if (measured.porosityErrorPctPts > requirements.porosityTolerancePct) {
    mfg -= (measured.porosityErrorPctPts - requirements.porosityTolerancePct) * 10;
  }
  if (!measured.isConnected) mfg -= 35;
  if (!measured.openPorePercolation) mfg -= 15;
  if (params.cellSizeMm < 14) mfg -= (14 - params.cellSizeMm) * 4;
  const manufacturabilityScore = +Math.max(5, Math.min(100, mfg)).toFixed(0);

  const constraintsPassed =
    measured.porosityErrorPctPts <= requirements.porosityTolerancePct &&
    measured.isConnected &&
    measured.minWallThicknessMm >= 2.8;

  return {
    id,
    name,
    application: requirements.application,
    highlightRole: null,
    paretoExplanation: '',
    params,
    measured,
    substrateId: substrate.id,
    archetypeId: 0,
    archetypeLabel: 'Unassigned',
    pcaCoords: [0, 0],
    frequenciesHz: SPECTRUM_FREQS_HZ,
    alphaMean,
    alphaLow2Sigma,
    alphaHigh2Sigma,
    flatBaselineAlpha,
    bandAlphas,
    avgAbsorption: +avgAbsorption.toFixed(4),
    nrcMean: +nrcMean.toFixed(4),
    nrcStd: +nrcStd.toFixed(4),
    flatBaselineNrc: +flatBaselineNrc.toFixed(4),
    mlPredictedAvgAlpha: +avgAbsorption.toFixed(4),
    targetMatchScore: +targetMatchScore.toFixed(4),
    massKg,
    materialCostUsd,
    manufacturabilityScore,
    constraintsPassed,
    isPareto: false,
    crowdingDistance: 0,
    shapBaseValue: 0.5,
    shapAttributions: [],
  };
}
