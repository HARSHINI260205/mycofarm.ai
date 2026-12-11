export type RoomProfileId =
  | 'speech_conference'
  | 'broadband_studio'
  | 'low_freq_atrium'
  | 'ceiling_baffle';

export type ApplicationType = 'wall_panel' | 'ceiling_panel';

export type GeometryFamily = 'gyroid' | 'schwarz_p' | 'diamond';

export type OptimizationMode = 'balanced' | 'acoustic_priority' | 'lightweight_priority';

export interface SubstratePreset {
  id: string;
  name: string;
  fungalSpecies: string;
  feedstock: string;
  citations: string[];
  dryDensityKgM3: number;
  densitySigmaPct: number;
  intrinsicPorosity: number;
  airflowResistivityPaSM2: number;
  resistivitySigmaPct: number;
  intrinsicTortuosity: number;
  viscousCharLenUm: number;
  thermalCharLenUm: number;
  thermalConductivityWmk: number;
  compressiveModulusMpa: number;
  defaultMoisturePct: number;
  substrateCostPerKgUsd: number;
  tintHex: string;
  notes: string;
}

export interface RoomProfile {
  id: RoomProfileId;
  label: string;
  description: string;
  bandWeights: [number, number, number, number, number, number]; // 250, 500, 1000, 1600, 2000, 4000 Hz
  targetCurve: [number, number, number, number, number, number];
}

export interface GyroidDesignParameters {
  geometryFamily: GeometryFamily;
  panelLengthMm: number;       // Default 600 mm
  panelWidthMm: number;        // Default 300 mm
  panelThicknessMm: number;    // Default 30 mm
  cellSizeMm: number;          // Unit-cell size: 12 - 36 mm
  surfaceOffsetC: number;      // Level-set offset c: -0.45 to 0.45
  wallThresholdT: number;      // Auto-calibrated level-set half-width t for target porosity
  orientationDeg: number;      // Cell rotation around Z/Y axis: 0 - 45 deg
  backingThicknessMm: number;  // Optional thin porous/solid backing skin: 0 - 6 mm
  airGapMm: number;            // Rear acoustic mounting air gap: 0 - 30 mm
  moistureContentPct: number;  // Environmental / residual moisture: 6 - 16%
}

export interface MeasuredGyroidMetrics {
  actualPorosityPct: number;       // V_void / V_total * 100
  porosityErrorPctPts: number;     // |P_actual - targetPorosityPct|
  solidFraction: number;           // 1 - P_actual/100
  solidVolumeCm3: number;
  voidVolumeCm3: number;
  totalVolumeCm3: number;
  surfaceAreaCm2: number;
  surfaceToVolumeMm1: number;      // S_internal / V_solid (mm^-1)
  avgPoreSizeMm: number;           // Characteristic hydraulic pore diameter
  geometricTortuosity: number;     // Measured 3D void-path tortuosity
  minWallThicknessMm: number;      // Estimated minimum strut/wall thickness
  connectedComponents: number;     // 6-connected solid components (must be 1)
  openPorePercolation: boolean;    // Void pathway spans front-to-back
  isConnected: boolean;
  isManufacturable: boolean;
  calibrationIterations: number;
}

export interface DesignRequirements {
  application: ApplicationType;
  geometryFamily: GeometryFamily;
  roomProfile: RoomProfileId;
  substrateId: string;
  panelLengthMm: number;
  panelWidthMm: number;
  panelThicknessMm: number;
  targetPorosityPct: number;
  porosityTolerancePct: number; // ±2 percentage points default
  optimizationMode: OptimizationMode;
  robustnessWeight: number;
  enforceConstraints: boolean;
}

export interface ShapAttribution {
  feature: string;
  valueLabel: string;
  contribution: number;
}

export type CandidateHighlightRole =
  | 'High Acoustic Priority'
  | 'Material Efficiency'
  | 'Lower Weight Priority'
  | 'Balanced Compromise'
  | null;

export interface EvaluatedGyroidDesign {
  id: string;
  name: string;
  application: ApplicationType;
  highlightRole: CandidateHighlightRole;
  paretoExplanation: string;
  params: GyroidDesignParameters;
  measured: MeasuredGyroidMetrics;
  substrateId: string;
  archetypeId: number;
  archetypeLabel: string;
  pcaCoords: [number, number];
  frequenciesHz: number[];       // 250 - 4000 Hz evaluation range
  alphaMean: number[];
  alphaLow2Sigma: number[];
  alphaHigh2Sigma: number[];
  flatBaselineAlpha: number[];
  bandAlphas: [number, number, number, number, number, number]; // 250, 500, 1000, 1600, 2000, 4000 Hz
  avgAbsorption: number;
  nrcMean: number;
  nrcStd: number;
  flatBaselineNrc: number;
  mlPredictedAvgAlpha: number;
  targetMatchScore: number;
  massKg: number;
  materialCostUsd: number;
  manufacturabilityScore: number;
  constraintsPassed: boolean;
  isPareto: boolean;
  crowdingDistance: number;
  shapBaseValue: number;
  shapAttributions: ShapAttribution[];
}

export interface SurrogateBenchmarkResult {
  modelName: string;
  purpose: string;
  splitMethod: string;
  testR2: number;
  testRmse: number;
  testMae: number;
  cvR2Mean: number;
  inferenceMsPer1k: number;
  trainSamples: number;
  testSamples: number;
  isSelected: boolean;
}

export interface DatasetRecord {
  id: string;
  source: 'JCA-TMM Gyroid Simulation' | 'Literature Material Prior';
  substrateId: string;
  geometryFamily: GeometryFamily;
  actualPorosityPct: number;
  densityKgM3: number;
  thicknessMm: number;
  cellSizeMm: number;
  surfaceOffsetC: number;
  geometricTortuosity: number;
  avgPoreSizeMm: number;
  surfaceToVolumeMm1: number;
  moistureContentPct: number;
  avgAbsorption250_4000: number;
  massKg: number;
}

export interface GlobalFeatureImportanceItem {
  feature: string;
  meanAbsShap: number;
}

export interface OptimizationRunSummary {
  runId: string;
  timestampIso: string;
  requirements: DesignRequirements;
  candidates: EvaluatedGyroidDesign[];
  featuredFour: EvaluatedGyroidDesign[];
  paretoCount: number;
  datasetSize: number;
  datasetPreview: DatasetRecord[];
  benchmarks: SurrogateBenchmarkResult[];
  globalFeatureImportance: GlobalFeatureImportanceItem[];
  pcaExplainedVariance: [number, number];
  hypervolumeGainPct: number;
  runtimeMs: number;
}

export interface SavedDesignRecord {
  design: EvaluatedGyroidDesign;
  savedAtIso: string;
  notes: string;
}

export type MaterialVisualMode =
  | 'sculptural_clay'
  | 'mycelium_composite'
  | 'charcoal_bronze'
  | 'translucent_study'
  | 'wireframe';

export type StudioLightingMood =
  | 'atelier_daylight'
  | 'night_worklamp'
  | 'gallery_spot'
  | 'lighter_flame';

export type MeshResolution = 'drag_preview' | 'preview' | 'export';

export type EvolutionEventSource =
  | 'initial_run'
  | 'nsga2_pass'
  | 'parametric_edit'
  | 'exploration_board'
  | 'ai_assistant'
  | 'pareto_pick';

export interface EvolutionStep {
  stepId: string;
  iterationNumber: number;
  timestampIso: string;
  source: EvolutionEventSource;
  label: string;
  note: string;
  requirements: DesignRequirements;
  design: EvaluatedGyroidDesign;
}

