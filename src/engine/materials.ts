import { RoomProfile, SubstratePreset } from './types';

export const EVAL_BANDS_HZ: [number, number, number, number, number, number] = [
  250, 500, 1000, 1600, 2000, 4000,
];

// Proposed evaluation range: 250–4000 Hz (per specification v1.0)
export const SPECTRUM_FREQS_HZ: number[] = [
  250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000,
];

export const SUBSTRATE_PRESETS: SubstratePreset[] = [
  {
    id: 'trametes_hemp',
    name: 'Trametes versicolor + Hemp Hurds',
    fungalSpecies: 'Trametes versicolor',
    feedstock: 'Retted Hemp Hurds (5–15 mm)',
    citations: [
      'Elsacker et al. (2019), PLoS ONE, DOI: 10.1371/journal.pone.0213954',
      'Alaneme et al. (2023), Alexandria Eng. J., DOI: 10.1016/j.aej.2023.10.012',
    ],
    dryDensityKgM3: 118,
    densitySigmaPct: 0.14,
    intrinsicPorosity: 0.86,
    airflowResistivityPaSM2: 24500,
    resistivitySigmaPct: 0.22,
    intrinsicTortuosity: 1.24,
    viscousCharLenUm: 95,
    thermalCharLenUm: 190,
    thermalConductivityWmk: 0.041,
    compressiveModulusMpa: 0.58,
    defaultMoisturePct: 9.5,
    substrateCostPerKgUsd: 2.1,
    tintHex: '#D8CFC2',
    notes:
      'Balanced lignocellulosic mycelium composite with low density and open-cell viscous damping.',
  },
  {
    id: 'pleurotus_cardboard',
    name: 'Pleurotus ostreatus + Waste Cardboard',
    fungalSpecies: 'Pleurotus ostreatus',
    feedstock: 'Shredded Corrugated Cardboard',
    citations: [
      'Walter & Gürsoy (2022), Biomimetics, DOI: 10.3390/biomimetics7030100',
    ],
    dryDensityKgM3: 142,
    densitySigmaPct: 0.16,
    intrinsicPorosity: 0.82,
    airflowResistivityPaSM2: 33000,
    resistivitySigmaPct: 0.24,
    intrinsicTortuosity: 1.34,
    viscousCharLenUm: 72,
    thermalCharLenUm: 145,
    thermalConductivityWmk: 0.048,
    compressiveModulusMpa: 0.72,
    defaultMoisturePct: 10.5,
    substrateCostPerKgUsd: 1.15,
    tintHex: '#CBBBA6',
    notes:
      'Upcycled paper-waste mycelium composite; higher intrinsic flow resistivity benefits compact 30 mm panels.',
  },
  {
    id: 'ganoderma_straw',
    name: 'Ganoderma lucidum + Wheat Straw',
    fungalSpecies: 'Ganoderma lucidum',
    feedstock: 'Desilicated Chopped Wheat Straw',
    citations: [
      'Gezer & Kuştaş (2024), BioResources, DOI: 10.15376/biores.19.1.1348-1364',
      'Pelletier et al. (2019), Ind. Crops Prod., DOI: 10.1016/j.indcrop.2019.111533',
    ],
    dryDensityKgM3: 104,
    densitySigmaPct: 0.17,
    intrinsicPorosity: 0.89,
    airflowResistivityPaSM2: 19500,
    resistivitySigmaPct: 0.25,
    intrinsicTortuosity: 1.18,
    viscousCharLenUm: 112,
    thermalCharLenUm: 224,
    thermalConductivityWmk: 0.039,
    compressiveModulusMpa: 0.44,
    defaultMoisturePct: 8.8,
    substrateCostPerKgUsd: 1.35,
    tintHex: '#E0D6C6',
    notes:
      'Lightweight straw-based composite ideal for low-weight wall and ceiling acoustic modules.',
  },
  {
    id: 'trametes_flax',
    name: 'Trametes versicolor + Flax Waste',
    fungalSpecies: 'Trametes versicolor',
    feedstock: 'Scutched Flax Shives & Tow',
    citations: [
      'Elsacker et al. (2019), PLoS ONE, DOI: 10.1371/journal.pone.0213954',
      'Hýsek et al. (2025), Polymers, DOI: 10.3390/polym17182506',
    ],
    dryDensityKgM3: 134,
    densitySigmaPct: 0.13,
    intrinsicPorosity: 0.84,
    airflowResistivityPaSM2: 29000,
    resistivitySigmaPct: 0.20,
    intrinsicTortuosity: 1.29,
    viscousCharLenUm: 84,
    thermalCharLenUm: 168,
    thermalConductivityWmk: 0.044,
    compressiveModulusMpa: 0.65,
    defaultMoisturePct: 9.8,
    substrateCostPerKgUsd: 1.85,
    tintHex: '#D2C5B4',
    notes:
      'Entangled flax bast fibers improve strut integrity for thin-walled TPMS gyroid casting or 3D extrusion.',
  },
];

export const ROOM_PROFILES: RoomProfile[] = [
  {
    id: 'speech_conference',
    label: 'Acoustic Wall Panel — Balanced Speech (250–4000 Hz)',
    description:
      'Balanced acoustic wall panel prioritizing 500–2000 Hz speech absorption while maintaining broad 250–4000 Hz damping.',
    bandWeights: [0.14, 0.26, 0.28, 0.16, 0.10, 0.06],
    targetCurve: [0.42, 0.72, 0.85, 0.86, 0.85, 0.82],
  },
  {
    id: 'broadband_studio',
    label: 'Acoustic Wall Panel — Studio Broadband',
    description:
      'Even acoustic absorption across 250–4000 Hz for recording rooms and quiet collaborative workspaces.',
    bandWeights: [0.22, 0.22, 0.20, 0.14, 0.12, 0.10],
    targetCurve: [0.55, 0.76, 0.84, 0.85, 0.84, 0.82],
  },
  {
    id: 'low_freq_atrium',
    label: 'Acoustic Wall Panel — Low-Mid Control',
    description:
      'Emphasizes 250–1000 Hz attenuation using deeper gyroid cells, higher tortuosity, and rear air plenum.',
    bandWeights: [0.34, 0.30, 0.20, 0.08, 0.05, 0.03],
    targetCurve: [0.60, 0.78, 0.80, 0.74, 0.70, 0.68],
  },
  {
    id: 'ceiling_baffle',
    label: 'Ceiling Acoustic Panel — Weight-Critical',
    description:
      'Prioritizes acoustic absorption per kilogram for suspended modular ceiling installations.',
    bandWeights: [0.16, 0.24, 0.24, 0.16, 0.12, 0.08],
    targetCurve: [0.46, 0.72, 0.82, 0.82, 0.80, 0.78],
  },
];

export function getSubstrateById(id: string): SubstratePreset {
  return SUBSTRATE_PRESETS.find((s) => s.id === id) ?? SUBSTRATE_PRESETS[0];
}

export function getRoomProfileById(id: string): RoomProfile {
  return ROOM_PROFILES.find((r) => r.id === id) ?? ROOM_PROFILES[0];
}
