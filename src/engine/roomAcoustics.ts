import { EVAL_BANDS_HZ, getSubstrateById } from './materials';
import { EvaluatedGyroidDesign } from './types';

export type RoomTemplateId =
  | 'conference_room'
  | 'recording_studio'
  | 'open_cafeteria'
  | 'gallery_hall';

export type BaseSurfaceFinishId =
  | 'concrete_glass'
  | 'gypsum_wood'
  | 'carpeted_office';

export interface RoomTemplatePreset {
  id: RoomTemplateId;
  label: string;
  lengthM: number;
  widthM: number;
  heightM: number;
  targetRt60Sec: [number, number];
  defaultFinish: BaseSurfaceFinishId;
  notes: string;
}

export interface RoomSurfaceFinish {
  id: BaseSurfaceFinishId;
  label: string;
  bandAlphas: [number, number, number, number, number, number];
}

export const ROOM_TEMPLATES: RoomTemplatePreset[] = [
  {
    id: 'conference_room',
    label: 'Conference Room (5.5 × 4.2 × 2.9 m)',
    lengthM: 5.5,
    widthM: 4.2,
    heightM: 2.9,
    targetRt60Sec: [0.4, 0.6],
    defaultFinish: 'gypsum_wood',
    notes: 'Speech intelligibility target (STI / ISO 3382): 0.40–0.60 s mid-band RT₆₀.',
  },
  {
    id: 'recording_studio',
    label: 'Listening & Recording Room (4.0 × 3.5 × 2.8 m)',
    lengthM: 4.0,
    widthM: 3.5,
    heightM: 2.8,
    targetRt60Sec: [0.25, 0.45],
    defaultFinish: 'concrete_glass',
    notes: 'Tight near-field damping target: 0.25–0.45 s across 250–4000 Hz.',
  },
  {
    id: 'open_cafeteria',
    label: 'Collaborative Studio / Café (8.5 × 6.0 × 3.2 m)',
    lengthM: 8.5,
    widthM: 6.0,
    heightM: 3.2,
    targetRt60Sec: [0.45, 0.75],
    defaultFinish: 'concrete_glass',
    notes: 'High hard-surface reverberation; panels tame chatter buildup.',
  },
  {
    id: 'gallery_hall',
    label: 'Sculpture Gallery Hall (10.0 × 7.5 × 4.0 m)',
    lengthM: 10.0,
    widthM: 7.5,
    heightM: 4.0,
    targetRt60Sec: [0.55, 0.85],
    defaultFinish: 'concrete_glass',
    notes: 'Raw concrete and glass atrium requiring sculpted wall baffles.',
  },
];

export const ROOM_SURFACE_FINISHES: RoomSurfaceFinish[] = [
  {
    id: 'concrete_glass',
    label: 'Raw Concrete + Glass Windows',
    bandAlphas: [0.04, 0.05, 0.06, 0.07, 0.07, 0.08],
  },
  {
    id: 'gypsum_wood',
    label: 'Painted Drywall + Timber Floor',
    bandAlphas: [0.08, 0.07, 0.08, 0.09, 0.1, 0.11],
  },
  {
    id: 'carpeted_office',
    label: 'Acoustic Ceiling + Carpeted Office',
    bandAlphas: [0.1, 0.14, 0.19, 0.24, 0.27, 0.3],
  },
];

export interface BandRt60Row {
  freqHz: number;
  untreatedSec: number;
  flatSlabSec: number;
  treatedSec: number;
  panelAlpha: number;
  flatAlpha: number;
}

export interface RoomAcousticsSimulation {
  volumeM3: number;
  totalSurfaceM2: number;
  panelAreaM2: number;
  totalCoverageAreaM2: number;
  wallCeilingAreaM2: number;
  coveragePct: number;
  maxPanelsFit: number;
  appliedPanelCount: number;
  untreatedMidRt60: number;
  flatMidRt60: number;
  treatedMidRt60: number;
  rt60ReductionPct: number;
  splDropDb: number;
  bandRows: BandRt60Row[];
  recommendedPanelsForTarget: number;
  recipe: {
    perPanel: {
      drySubstrateKg: number;
      hydrationWaterKg: number;
      myceliumSpawnKg: number;
      wetPackMassKg: number;
      finishedMassKg: number;
      substrateCostUsd: number;
    };
    batchTotal: {
      drySubstrateKg: number;
      hydrationWaterKg: number;
      myceliumSpawnKg: number;
      wetPackMassKg: number;
      finishedMassKg: number;
      substrateCostUsd: number;
      co2SavedVsPuFoamKg: number;
      equivalentPuFoamKg: number;
    };
    growthWindowDays: string;
  };
}

function getBandIndices(frequenciesHz: number[]): number[] {
  return EVAL_BANDS_HZ.map((fTarget) => {
    let bestIdx = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < frequenciesHz.length; i++) {
      const diff = Math.abs(frequenciesHz[i] - fTarget);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    return bestIdx;
  });
}

function computeEyringRt60(
  volumeM3: number,
  surfaceAreaM2: number,
  weightedAbsorptionSum: number
): number {
  const meanAlpha = Math.min(0.94, Math.max(0.015, weightedAbsorptionSum / Math.max(1, surfaceAreaM2)));
  const eqArea = -surfaceAreaM2 * Math.log(1 - meanAlpha);
  return Math.min(4.5, (0.161 * volumeM3) / Math.max(0.5, eqArea));
}

export function simulateRoomAcousticsAndRecipe(
  design: EvaluatedGyroidDesign,
  room: {
    lengthM: number;
    widthM: number;
    heightM: number;
    finishId: BaseSurfaceFinishId;
    panelCount: number;
    targetMidRt60Sec: number;
  }
): RoomAcousticsSimulation {
  const L = Math.max(2, room.lengthM);
  const W = Math.max(2, room.widthM);
  const H = Math.max(2.2, room.heightM);
  const volumeM3 = +(L * W * H).toFixed(1);
  const floorAreaM2 = L * W;
  const totalSurfaceM2 = +(2 * (L * W + L * H + W * H)).toFixed(1);
  const wallCeilingAreaM2 = +(totalSurfaceM2 - floorAreaM2).toFixed(1);

  const panelAreaM2 =
    (design.params.panelLengthMm * design.params.panelWidthMm) / 1_000_000;
  const maxPanelsFit = Math.max(1, Math.floor((wallCeilingAreaM2 * 0.75) / Math.max(0.02, panelAreaM2)));
  const appliedPanelCount = Math.max(1, Math.min(maxPanelsFit, Math.round(room.panelCount)));
  const totalCoverageAreaM2 = +(appliedPanelCount * panelAreaM2).toFixed(2);
  const coveragePct = +((totalCoverageAreaM2 / wallCeilingAreaM2) * 100).toFixed(1);

  const finish =
    ROOM_SURFACE_FINISHES.find((f) => f.id === room.finishId) ?? ROOM_SURFACE_FINISHES[0];
  const flatBandIndices = getBandIndices(design.frequenciesHz);

  const bandRows: BandRt60Row[] = EVAL_BANDS_HZ.map((freqHz, idx) => {
    const baseAlpha = finish.bandAlphas[idx];
    const panelAlpha = design.bandAlphas[idx] ?? design.avgAbsorption;
    const flatAlpha = design.flatBaselineAlpha[flatBandIndices[idx]] ?? design.flatBaselineNrc;

    const remainingArea = Math.max(0, totalSurfaceM2 - totalCoverageAreaM2);
    const absUntreated = baseAlpha * totalSurfaceM2;
    const absFlat = baseAlpha * remainingArea + flatAlpha * totalCoverageAreaM2;
    const absTreated = baseAlpha * remainingArea + panelAlpha * totalCoverageAreaM2;

    return {
      freqHz,
      untreatedSec: +computeEyringRt60(volumeM3, totalSurfaceM2, absUntreated).toFixed(2),
      flatSlabSec: +computeEyringRt60(volumeM3, totalSurfaceM2, absFlat).toFixed(2),
      treatedSec: +computeEyringRt60(volumeM3, totalSurfaceM2, absTreated).toFixed(2),
      panelAlpha: +panelAlpha.toFixed(2),
      flatAlpha: +flatAlpha.toFixed(2),
    };
  });

  // Standard 500–2000 Hz average RT60 for speech/room clarity
  const midRows = bandRows.filter((r) => r.freqHz >= 500 && r.freqHz <= 2000);
  const avg = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);

  const untreatedMidRt60 = +avg(midRows.map((r) => r.untreatedSec)).toFixed(2);
  const flatMidRt60 = +avg(midRows.map((r) => r.flatSlabSec)).toFixed(2);
  const treatedMidRt60 = +avg(midRows.map((r) => r.treatedSec)).toFixed(2);

  const rt60ReductionPct = +Math.max(
    0,
    ((untreatedMidRt60 - treatedMidRt60) / Math.max(0.05, untreatedMidRt60)) * 100
  ).toFixed(1);

  const splDropDb = +Math.max(
    0,
    10 * Math.log10(Math.max(1, untreatedMidRt60 / Math.max(0.05, treatedMidRt60)))
  ).toFixed(1);

  // Recommend panel count that brings 500–2000 Hz RT60 near user target
  let recommendedPanelsForTarget = maxPanelsFit;
  for (let n = 1; n <= maxPanelsFit; n++) {
    const covArea = n * panelAreaM2;
    const remArea = Math.max(0, totalSurfaceM2 - covArea);
    const estMidRt60 = avg(
      midRows.map((r, i) => {
        const bAlpha = finish.bandAlphas[i + 1];
        const eq = bAlpha * remArea + r.panelAlpha * covArea;
        return computeEyringRt60(volumeM3, totalSurfaceM2, eq);
      })
    );
    if (estMidRt60 <= room.targetMidRt60Sec) {
      recommendedPanelsForTarget = n;
      break;
    }
  }

  // Wet-mix bio-casting recipe & embodied carbon vs. polyurethane acoustic foam
  const substrate = getSubstrateById(design.substrateId);
  const solidVolM3 = design.measured.solidVolumeCm3 / 1_000_000;
  const dryMassPerPanelKg = +(
    solidVolM3 * substrate.dryDensityKgM3 +
    (design.params.backingThicknessMm > 0
      ? ((design.params.panelLengthMm *
          design.params.panelWidthMm *
          design.params.backingThicknessMm) /
          1_000_000_000) *
        substrate.dryDensityKgM3
      : 0)
  ).toFixed(3);

  // Typical mycelium composite colonization wet-pack ratios:
  // ~1.65 kg water per kg dry lignocellulosic waste (~62% wet-basis), 12% colonized grain spawn
  const hydrationWaterPerPanel = +(dryMassPerPanelKg * 1.65).toFixed(3);
  const spawnPerPanel = +(dryMassPerPanelKg * 0.12).toFixed(3);
  const wetPackPerPanel = +(
    dryMassPerPanelKg +
    hydrationWaterPerPanel +
    spawnPerPanel
  ).toFixed(3);

  // Equivalent volume of molded polyurethane acoustic foam (~32 kg/m3, ~4.8 kg CO2e/kg cradle-to-gate)
  // vs biogenic carbon uptake & low-energy mycelium growth (~ -0.95 kg CO2e/kg net benchmark)
  const panelBoundingVolM3 =
    (design.params.panelLengthMm *
      design.params.panelWidthMm *
      design.params.panelThicknessMm) /
    1_000_000_000;
  const equivPuFoamPerPanelKg = panelBoundingVolM3 * 32;
  const puEmissionsTotal = equivPuFoamPerPanelKg * appliedPanelCount * 4.8;
  const mycoNetEmissionsTotal = design.massKg * appliedPanelCount * -0.95;
  const co2SavedVsPuFoamKg = +(puEmissionsTotal - mycoNetEmissionsTotal).toFixed(1);

  return {
    volumeM3,
    totalSurfaceM2,
    panelAreaM2,
    totalCoverageAreaM2,
    wallCeilingAreaM2,
    coveragePct,
    maxPanelsFit,
    appliedPanelCount,
    untreatedMidRt60,
    flatMidRt60,
    treatedMidRt60,
    rt60ReductionPct,
    splDropDb,
    bandRows,
    recommendedPanelsForTarget,
    recipe: {
      perPanel: {
        drySubstrateKg: dryMassPerPanelKg,
        hydrationWaterKg: hydrationWaterPerPanel,
        myceliumSpawnKg: spawnPerPanel,
        wetPackMassKg: wetPackPerPanel,
        finishedMassKg: +design.massKg.toFixed(2),
        substrateCostUsd: +design.materialCostUsd.toFixed(2),
      },
      batchTotal: {
        drySubstrateKg: +(dryMassPerPanelKg * appliedPanelCount).toFixed(2),
        hydrationWaterKg: +(hydrationWaterPerPanel * appliedPanelCount).toFixed(2),
        myceliumSpawnKg: +(spawnPerPanel * appliedPanelCount).toFixed(2),
        wetPackMassKg: +(wetPackPerPanel * appliedPanelCount).toFixed(2),
        finishedMassKg: +(design.massKg * appliedPanelCount).toFixed(2),
        substrateCostUsd: +(design.materialCostUsd * appliedPanelCount).toFixed(2),
        co2SavedVsPuFoamKg,
        equivalentPuFoamKg: +(equivPuFoamPerPanelKg * appliedPanelCount).toFixed(2),
      },
      growthWindowDays:
        design.params.panelThicknessMm >= 40 ? '7–9 days' : '5–7 days',
    },
  };
}
