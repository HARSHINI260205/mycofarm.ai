import React, { useCallback, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  AudioLines,
  Bookmark,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileJson,
  GitCommitHorizontal,
  GitCompare,
  Grid2x2,
  Move,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { AiDesignAssistant, AiProposalPayload } from '../components/AiDesignAssistant';
import { AcousticSpectrumChart, ParetoFrontierPlot } from '../components/Charts';
import { InfoTooltip } from '../components/InfoTooltip';
import MyceliumViewport3D from '../components/MyceliumViewport3D';
import { RoomAcousticsEngineer } from '../components/RoomAcousticsEngineer';
import { evaluateGyroidDesign } from '../engine/acousticsPhysics';
import { evaluateGyroidField } from '../engine/gyroidGenerator';
import {
  ROOM_PROFILES,
  SUBSTRATE_PRESETS,
  getSubstrateById,
} from '../engine/materials';
import {
  ApplicationType,
  DesignRequirements,
  EvaluatedGyroidDesign,
  EvolutionEventSource,
  EvolutionStep,
  GeometryFamily,
  GyroidDesignParameters,
  MaterialVisualMode,
  OptimizationMode,
  RoomProfileId,
} from '../engine/types';

interface DesignStudioPageProps {
  requirements: DesignRequirements;
  selectedCandidate: EvaluatedGyroidDesign;
  allCandidates: EvaluatedGyroidDesign[];
  evolutionTimeline: EvolutionStep[];
  hasCustomEdits: boolean;
  isGenerating: boolean;
  onUpdateRequirements: (next: DesignRequirements) => void;
  onGenerate: (nextReqs?: DesignRequirements) => void;
  onParamTweak: (
    patch: Partial<GyroidDesignParameters>,
    recalibrate?: boolean,
    source?: EvolutionEventSource,
    note?: string
  ) => void;
  onResetParams: () => void;
  onSelectCandidate: (id: string, source?: EvolutionEventSource) => void;
  onLoadDirectDesign: (
    design: EvaluatedGyroidDesign,
    source: EvolutionEventSource,
    note: string
  ) => void;
  onRestoreEvolutionStep: (stepId: string) => void;
  onApplyAiProposal: (
    patch: AiProposalPayload['proposedPatch'],
    recalibratePorosity: boolean,
    explanation: string,
    userPrompt: string
  ) => void;
  onSaveDesign: (design: EvaluatedGyroidDesign, notes: string) => void;
  onExportMesh: (format: 'stl' | 'obj', target: 'panel' | 'mold') => void;
  onExportJson: () => void;
  onNotify: (msg: string) => void;
}

const SCULPTURE_STUDIES: {
  label: string;
  subtitle: string;
  targetPorosity: number;
  patch: Partial<GyroidDesignParameters>;
}[] = [
  {
    label: 'Gallery Relief',
    subtitle: 'Gyroid · 40% balanced',
    targetPorosity: 40,
    patch: {
      geometryFamily: 'gyroid',
      cellSizeMm: 20,
      surfaceOffsetC: 0.0,
      orientationDeg: 15,
      panelThicknessMm: 30,
      airGapMm: 10,
    },
  },
  {
    label: 'Eroded Lattice',
    subtitle: 'Diamond · 48% airy filigree',
    targetPorosity: 48,
    patch: {
      geometryFamily: 'diamond',
      cellSizeMm: 16,
      surfaceOffsetC: -0.15,
      orientationDeg: 28,
      panelThicknessMm: 28,
      airGapMm: 8,
    },
  },
  {
    label: 'Acoustic Monolith',
    subtitle: 'Schwarz-P · 36% deep vault',
    targetPorosity: 36,
    patch: {
      geometryFamily: 'schwarz_p',
      cellSizeMm: 24,
      surfaceOffsetC: 0.18,
      orientationDeg: 8,
      panelThicknessMm: 42,
      airGapMm: 18,
    },
  },
];

const BoardGlyph: React.FC<{ params: GyroidDesignParameters }> = ({ params }) => {
  const cells = useMemo(() => {
    const cols = 14;
    const rows = 7;
    const list: { x: number; y: number; solid: boolean }[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const xMm = ((c + 0.5) / cols) * Math.min(220, params.panelLengthMm);
        const yMm = ((r + 0.5) / rows) * Math.min(110, params.panelWidthMm);
        const g = evaluateGyroidField(xMm, yMm, params.panelThicknessMm * 0.5, params);
        list.push({
          x: c * 10,
          y: r * 10,
          solid: Math.abs(g - params.surfaceOffsetC) <= params.wallThresholdT,
        });
      }
    }
    return list;
  }, [params]);

  return (
    <svg viewBox="0 0 140 70" className="w-full h-16 bg-[#141414]">
      {cells.map((cell, i) => (
        <rect
          key={i}
          x={cell.x + 1}
          y={cell.y + 1}
          width={8}
          height={8}
          fill={cell.solid ? '#ECE8DF' : '#232220'}
          fillOpacity={cell.solid ? 0.94 : 0.72}
        />
      ))}
    </svg>
  );
};

interface XySculptPadProps {
  cellSizeMm: number;
  surfaceOffsetC: number;
  onStartDrag: () => void;
  onEndDrag: () => void;
  onMorph: (cellSizeMm: number, surfaceOffsetC: number) => void;
}

const XySculptPad: React.FC<XySculptPadProps> = ({
  cellSizeMm,
  surfaceOffsetC,
  onStartDrag,
  onEndDrag,
  onMorph,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const lastEmitRef = useRef(0);

  const mapPointer = useCallback(
    (clientX: number, clientY: number) => {
      const el = padRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      const nextCell = Math.round(12 + nx * (36 - 12));
      const rawOffset = 0.45 - ny * 0.9;
      const nextOffset = Number((Math.round(rawOffset / 0.03) * 0.03).toFixed(2));
      onMorph(nextCell, nextOffset);
    },
    [onMorph]
  );

  const pctX = ((cellSizeMm - 12) / (36 - 12)) * 100;
  const pctY = ((0.45 - surfaceOffsetC) / 0.9) * 100;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px] font-mono">
        <span className="inline-flex items-center gap-1 text-[#D4FF38]">
          <Move className="w-3 h-3" />
          XY Form Morph Pad
        </span>
        <span className="text-[#9E9B93] tabular-nums">
          {cellSizeMm}mm · c={surfaceOffsetC >= 0 ? '+' : ''}
          {surfaceOffsetC.toFixed(2)}
        </span>
      </div>
      <div
        ref={padRef}
        role="slider"
        aria-label="2D XY Cell Size and Surface Offset Sculpting Pad"
        aria-valuetext={`Cell ${cellSizeMm} millimeters, surface offset ${surfaceOffsetC}`}
        tabIndex={0}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          draggingRef.current = true;
          onStartDrag();
          mapPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          const now = performance.now();
          if (now - lastEmitRef.current < 36) return;
          lastEmitRef.current = now;
          mapPointer(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (!draggingRef.current) return;
          draggingRef.current = false;
          try {
            e.currentTarget.releasePointerCapture(e.pointerId);
          } catch {
            // ignore if pointer already released
          }
          mapPointer(e.clientX, e.clientY);
          onEndDrag();
        }}
        onPointerCancel={() => {
          if (!draggingRef.current) return;
          draggingRef.current = false;
          onEndDrag();
        }}
        className="relative h-28 w-full bg-[#1B1A18] border border-[#2E2D2A] hover:border-[#D4FF38] cursor-crosshair select-none touch-none overflow-hidden transition-colors"
      >
        {/* Subtle calibration lines */}
        <div
          className="absolute inset-0 pointer-events-none opacity-35"
          style={{
            backgroundImage:
              'linear-gradient(to right, #363532 1px, transparent 1px), linear-gradient(to bottom, #363532 1px, transparent 1px)',
            backgroundSize: '25% 25%',
          }}
        />
        {/* Zero-offset center line */}
        <div className="absolute left-0 right-0 top-1/2 border-t border-dashed border-[#5E5C57] pointer-events-none" />
        {/* Dynamic crosshair lines */}
        <div
          className="absolute top-0 bottom-0 w-px bg-[#D4FF38]/45 pointer-events-none"
          style={{ left: `${pctX}%` }}
        />
        <div
          className="absolute left-0 right-0 h-px bg-[#D4FF38]/45 pointer-events-none"
          style={{ top: `${pctY}%` }}
        />
        {/* Sculptor Reticle */}
        <div
          className="absolute w-3.5 h-3.5 -ml-[7px] -mt-[7px] border-2 border-[#D4FF38] bg-[#141414] pointer-events-none"
          style={{ left: `${pctX}%`, top: `${pctY}%` }}
        />
        <span className="absolute bottom-1 left-1.5 font-mono text-[9px] text-[#7A7770] pointer-events-none">
          12 mm
        </span>
        <span className="absolute bottom-1 right-1.5 font-mono text-[9px] text-[#7A7770] pointer-events-none">
          36 mm
        </span>
        <span className="absolute top-1 left-1.5 font-mono text-[9px] text-[#7A7770] pointer-events-none">
          c +0.45
        </span>
      </div>
    </div>
  );
};

interface AcousticWaveAuditionProps {
  design: EvaluatedGyroidDesign;
}

const AcousticWaveAudition: React.FC<AcousticWaveAuditionProps> = ({ design }) => {
  const [freqIdx, setFreqIdx] = useState(2); // Default mid-band ~1000 Hz
  const safeIdx = Math.min(freqIdx, Math.max(0, design.frequenciesHz.length - 1));
  const freqHz = design.frequenciesHz[safeIdx] ?? 1000;
  const alpha = design.alphaMean[safeIdx] ?? design.avgAbsorption;
  const flatAlpha = design.flatBaselineAlpha[safeIdx] ?? design.flatBaselineNrc;
  const absorbedPct = Math.round(alpha * 100);
  const reflectedRatio = Math.max(0.06, 1 - alpha);

  // Build smooth SVG wave paths whose wavelength responds to frequency and reflected amplitude shrinks with alpha
  const cycles = freqHz >= 2000 ? 7 : freqHz >= 1000 ? 5 : freqHz >= 500 ? 3.5 : 2;
  const buildWavePath = (amp: number, yCenter: number, phaseShift = 0) => {
    const pts: string[] = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const x = 16 + t * 180;
      const y = yCenter + Math.sin(t * Math.PI * 2 * cycles + phaseShift) * amp;
      pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  };

  return (
    <div className="border border-[#D8D5CD] bg-[#F5F4F0] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AudioLines className="w-4 h-4 text-[#141414]" />
          <span className="text-xs font-bold text-[#141414]">
            Interactive Frequency Attenuation Chamber
          </span>
        </div>
        <div className="font-mono text-xs text-[#141414] tabular-nums">
          <span className="font-bold">{freqHz} Hz</span> · α ={' '}
          <strong className="bg-[#D4FF38] px-1">{alpha.toFixed(2)}</strong> ({absorbedPct}%
          absorbed vs {(flatAlpha * 100).toFixed(0)}% flat)
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        <div className="md:col-span-7 bg-[#141414] p-2.5 border border-[#2E2D2A]">
          <svg viewBox="0 0 320 96" className="w-full h-24">
            {/* Mycelium TPMS Wall Cross-Section Block */}
            <rect x="212" y="10" width="28" height="76" fill="#2A2927" stroke="#5E5C57" />
            <line x1="220" y1="12" x2="220" y2="84" stroke="#D4FF38" strokeOpacity="0.35" strokeDasharray="3 3" />
            <line x1="230" y1="12" x2="230" y2="84" stroke="#D4FF38" strokeOpacity="0.35" strokeDasharray="3 3" />
            <rect x="248" y="10" width="8" height="76" fill="#363532" />

            {/* Incident Wave */}
            <motion.path
              d={buildWavePath(16, 30, 0)}
              fill="none"
              stroke="#FAF9F6"
              strokeWidth="1.8"
              animate={{ opacity: [0.7, 1, 0.7] }}
              transition={{ duration: 1.6, repeat: Infinity }}
            />
            <text x="16" y="12" fill="#9E9B93" fontSize="8" fontFamily="monospace">
              INCIDENT ({freqHz} Hz)
            </text>

            {/* Reflected Wave (amplitude scales with 1 - alpha) */}
            <motion.path
              d={buildWavePath(16 * reflectedRatio, 68, Math.PI * 0.6)}
              fill="none"
              stroke="#D4FF38"
              strokeWidth="1.8"
              animate={{ x: [0, -6, 0] }}
              transition={{ duration: 1.4, repeat: Infinity }}
            />
            <text x="16" y="89" fill="#D4FF38" fontSize="8" fontFamily="monospace">
              REFLECTED ({Math.round(reflectedRatio * 100)}%)
            </text>

            {/* Dissipated Thermal Energy Bar */}
            <text x="266" y="22" fill="#9E9B93" fontSize="7.5" fontFamily="monospace">
              HEAT
            </text>
            <rect x="268" y="28" width="12" height="56" fill="#1D1C1A" stroke="#363532" />
            <rect
              x="269"
              y={28 + 54 * (1 - alpha)}
              width="10"
              height={54 * alpha}
              fill="#D4FF38"
            />
          </svg>
        </div>

        <div className="md:col-span-5 space-y-2.5">
          <div className="flex justify-between font-mono text-[11px] text-[#5E5C57]">
            <span>Scrub Acoustic Band</span>
            <span className="tabular-nums text-[#141414] font-semibold">{freqHz} Hz</span>
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(0, design.frequenciesHz.length - 1)}
            step={1}
            value={safeIdx}
            onChange={(e) => setFreqIdx(Number(e.target.value))}
            className="w-full accent-[#141414]"
          />
          <div className="flex flex-wrap gap-1">
            {design.frequenciesHz.map((f, idx) => (
              <button
                key={f}
                type="button"
                onClick={() => setFreqIdx(idx)}
                className={`px-2 py-0.5 font-mono text-[10px] border transition-colors tabular-nums ${
                  idx === safeIdx
                    ? 'bg-[#141414] text-[#D4FF38] border-[#141414]'
                    : 'bg-[#FAF9F6] text-[#141414] border-[#D8D5CD] hover:border-[#141414]'
                }`}
              >
                {f >= 1000 ? `${(f / 1000).toFixed(1)}k` : f}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const DesignStudioPage: React.FC<DesignStudioPageProps> = ({
  requirements,
  selectedCandidate,
  allCandidates,
  evolutionTimeline,
  hasCustomEdits,
  isGenerating,
  onUpdateRequirements,
  onGenerate,
  onParamTweak,
  onResetParams,
  onSelectCandidate,
  onLoadDirectDesign,
  onRestoreEvolutionStep,
  onApplyAiProposal,
  onSaveDesign,
  onExportMesh,
  onExportJson,
  onNotify,
}) => {
  const [isDraggingSlider, setIsDraggingSlider] = useState(false);
  const [materialMode, setMaterialMode] =
    useState<MaterialVisualMode>('sculptural_clay');
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [compareId, setCompareId] = useState<string>('');
  const [compareOverride, setCompareOverride] =
    useState<EvaluatedGyroidDesign | null>(null);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [saveNotes, setSaveNotes] = useState('');
  const [boardSeed, setBoardSeed] = useState(0);
  const [activeStudioTab, setActiveStudioTab] = useState<
    'board' | 'pareto' | 'acoustics' | 'room' | 'assistant'
  >('board');
  const [hoveredParetoId, setHoveredParetoId] = useState<string | null>(null);

  const activeSubstrate = getSubstrateById(requirements.substrateId);
  const compareDesign =
    compareOverride ??
    allCandidates.find((c) => c.id === compareId && c.id !== selectedCandidate.id) ??
    null;
  const alphaGainVsFlat =
    selectedCandidate.nrcMean - selectedCandidate.flatBaselineNrc;

  // Maquette Wall (Exploration Board): 6 live geometric TPMS variations around current piece
  const explorationVariations = useMemo(() => {
    const base = selectedCandidate.params;
    const shift = (boardSeed % 3) * 2;
    const recipes: {
      title: string;
      tag: string;
      patch: Partial<GyroidDesignParameters>;
      recalibrate: boolean;
    }[] = [
      {
        title: 'Dense Fine Cell',
        tag: `Cell ${Math.max(12, Math.round(base.cellSizeMm - 5 - shift))} mm`,
        patch: {
          geometryFamily: 'gyroid',
          cellSizeMm: Math.max(12, Math.round(base.cellSizeMm - 5 - shift)),
          surfaceOffsetC: 0.08,
        },
        recalibrate: true,
      },
      {
        title: 'Tortuous Relief Shift',
        tag: 'Offset c = +0.28',
        patch: {
          surfaceOffsetC: 0.28,
          orientationDeg: Math.min(45, Math.round(base.orientationDeg + 18)),
        },
        recalibrate: true,
      },
      {
        title: 'Schwarz-P Vault',
        tag: 'Schwarz-P TPMS',
        patch: {
          geometryFamily: 'schwarz_p',
          cellSizeMm: Math.min(34, Math.round(base.cellSizeMm + 3)),
          surfaceOffsetC: 0,
        },
        recalibrate: true,
      },
      {
        title: 'Diamond Micro-Filigree',
        tag: 'Diamond TPMS',
        patch: {
          geometryFamily: 'diamond',
          cellSizeMm: Math.max(14, Math.round(base.cellSizeMm - 2)),
          surfaceOffsetC: -0.12,
        },
        recalibrate: true,
      },
      {
        title: 'Open Lightweight Lace',
        tag: 'Direct t = 0.34',
        patch: {
          wallThresholdT: 0.34,
          cellSizeMm: Math.min(34, Math.round(base.cellSizeMm + 4 + shift)),
        },
        recalibrate: false,
      },
      {
        title: 'Deep Acoustic Plinth',
        tag: '+16 mm Air Plenum',
        patch: {
          wallThresholdT: 0.62,
          airGapMm: 16,
          panelThicknessMm: Math.min(54, base.panelThicknessMm + 6),
        },
        recalibrate: false,
      },
    ];

    return recipes.map((r, idx) => {
      const merged: GyroidDesignParameters = { ...base, ...r.patch };
      const evaluated = evaluateGyroidDesign(
        `board-${boardSeed}-${idx}`,
        r.title,
        merged,
        requirements,
        r.recalibrate
      );
      return { ...r, design: evaluated };
    });
  }, [selectedCandidate.params, requirements, boardSeed]);

  const handleSliderStart = useCallback(() => setIsDraggingSlider(true), []);
  const handleSliderEnd = useCallback(() => setIsDraggingSlider(false), []);

  const handleConfirmSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveDesign(selectedCandidate, saveNotes.trim() || 'Archived from Sculpture Studio');
    setSaveNotes('');
    setSaveModalOpen(false);
  };

  return (
    <div className="flex-1 flex flex-col max-w-[1640px] w-full mx-auto">
      {/* Studio Header Strip */}
      <div className="border-b border-[#D8D5CD] bg-[#FAF9F6] px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <div className="font-mono text-[11px] text-[#5E5C57]">
            Sculpture Workbench · Interactive Minimal-Surface Carving
          </div>
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141414]">
              {selectedCandidate.name}
            </h1>
            <span className="font-mono text-xs text-[#5E5C57]">
              {selectedCandidate.params.geometryFamily.replace('_', '-')} ·{' '}
              {activeSubstrate.fungalSpecies}
            </span>
            {hasCustomEdits && (
              <span className="px-2 py-0.5 bg-[#D4FF38] text-[#141414] font-mono text-[10px] font-semibold">
                Active Studio Study
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onGenerate()}
            disabled={isGenerating}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#141414] text-[#D4FF38] hover:bg-[#242321] disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
            {isGenerating ? 'Solving NSGA-II…' : 'Solve New Generation'}
          </button>
          <button
            type="button"
            onClick={() => setSaveModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#D8D5CD] bg-[#FAF9F6] text-[#141414] hover:border-[#141414] transition-colors"
          >
            <Bookmark className="w-3.5 h-3.5" />
            Archive Piece
          </button>
          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#D8D5CD] bg-[#FAF9F6] text-[#141414] hover:border-[#141414] transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Cast / CAD
          </button>
        </div>
      </div>

      {/* Main Asymmetric Workspace: Left Smoked-Steel Sculptor Rail | Center 3D Workbench + Maquette Wall */}
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-12">
        {/* Left Smoked-Steel Workbench Controls */}
        <aside className="xl:col-span-3 bg-[#141414] text-[#FAF9F6] border-b xl:border-b-0 xl:border-r border-[#2E2D2A] p-5 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-[#2E2D2A]">
            <div>
              <div className="font-mono text-[11px] text-[#D4FF38]">
                Form &amp; Proportion
              </div>
              <h2 className="text-sm font-semibold mt-0.5">Sculptor&apos;s Controls</h2>
            </div>
            <SlidersHorizontal className="w-4 h-4 text-[#D4FF38]" />
          </div>

          <div className="space-y-4 text-xs">
            {/* Quick Sculptural Form Studies */}
            <div>
              <div className="font-mono text-[11px] text-[#9E9B93] mb-1.5">
                Quick Form Studies
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {SCULPTURE_STUDIES.map((study) => (
                  <button
                    key={study.label}
                    type="button"
                    onClick={() => {
                      const nextReq = {
                        ...requirements,
                        targetPorosityPct: study.targetPorosity,
                        geometryFamily:
                          study.patch.geometryFamily ?? requirements.geometryFamily,
                        panelThicknessMm:
                          study.patch.panelThicknessMm ?? requirements.panelThicknessMm,
                      };
                      onUpdateRequirements(nextReq);
                      onParamTweak(
                        study.patch,
                        true,
                        'parametric_edit',
                        `Sculpted study "${study.label}"`
                      );
                    }}
                    className="flex items-center justify-between px-2.5 py-2 text-left bg-[#1D1C1A] border border-[#2E2D2A] hover:border-[#D4FF38] transition-colors"
                  >
                    <span className="font-medium text-[#FAF9F6]">{study.label}</span>
                    <span className="font-mono text-[10px] text-[#9E9B93]">
                      {study.subtitle}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* TPMS Geometry Family */}
            <div className="pt-2 border-t border-[#2E2D2A]">
              <label className="block font-mono text-[11px] text-[#9E9B93] mb-1.5">
                Minimal Surface Topology
              </label>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ['gyroid', 'Gyroid'],
                    ['schwarz_p', 'Schwarz-P'],
                    ['diamond', 'Diamond'],
                  ] as [GeometryFamily, string][]
                ).map(([fam, label]) => {
                  const active = selectedCandidate.params.geometryFamily === fam;
                  return (
                    <button
                      key={fam}
                      type="button"
                      onClick={() => {
                        onUpdateRequirements({ ...requirements, geometryFamily: fam });
                        onParamTweak(
                          { geometryFamily: fam },
                          true,
                          'parametric_edit',
                          `Carved ${label} minimal surface`
                        );
                      }}
                      className={`py-2 px-1.5 font-medium border transition-colors ${
                        active
                          ? 'bg-[#D4FF38] text-[#141414] border-[#D4FF38] font-semibold'
                          : 'bg-[#1D1C1A] text-[#D6D3CB] border-[#2E2D2A] hover:border-[#7A7770]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive 2D XY Sculpting Pad */}
            <div className="pt-2 border-t border-[#2E2D2A]">
              <XySculptPad
                cellSizeMm={selectedCandidate.params.cellSizeMm}
                surfaceOffsetC={selectedCandidate.params.surfaceOffsetC}
                onStartDrag={handleSliderStart}
                onEndDrag={handleSliderEnd}
                onMorph={(nextCell, nextOffset) =>
                  onParamTweak(
                    { cellSizeMm: nextCell, surfaceOffsetC: nextOffset },
                    true,
                    'parametric_edit',
                    `XY sculpted cell ${nextCell} mm · offset c=${nextOffset}`
                  )
                }
              />
            </div>

            {/* Unit-Cell Size */}
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-[#D6D3CB]">
                  Cell Rhythm
                  <InfoTooltip text="Controls TPMS period wavelength (12–36 mm). Smaller cells raise S/V ratio and viscous damping." />
                </span>
                <span className="font-mono text-[#D4FF38] tabular-nums">
                  {selectedCandidate.params.cellSizeMm} mm
                </span>
              </div>
              <input
                type="range"
                min={12}
                max={36}
                step={1}
                value={selectedCandidate.params.cellSizeMm}
                onPointerDown={handleSliderStart}
                onPointerUp={handleSliderEnd}
                onChange={(e) =>
                  onParamTweak(
                    { cellSizeMm: Number(e.target.value) },
                    true,
                    'parametric_edit',
                    `Adjusted cell rhythm to ${e.target.value} mm`
                  )
                }
                className="w-full accent-[#D4FF38]"
              />
            </div>

            {/* Surface Offset c */}
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-[#D6D3CB]">
                  Surface Offset c
                  <InfoTooltip text="Shifts level-set F(x,y,z) = c, sculpting asymmetric sculptural swells and tortuosity." />
                </span>
                <span className="font-mono text-[#D4FF38] tabular-nums">
                  {selectedCandidate.params.surfaceOffsetC >= 0 ? '+' : ''}
                  {selectedCandidate.params.surfaceOffsetC.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={-0.45}
                max={0.45}
                step={0.03}
                value={selectedCandidate.params.surfaceOffsetC}
                onPointerDown={handleSliderStart}
                onPointerUp={handleSliderEnd}
                onChange={(e) =>
                  onParamTweak(
                    { surfaceOffsetC: Number(e.target.value) },
                    true,
                    'parametric_edit',
                    `Shifted surface contour c = ${e.target.value}`
                  )
                }
                className="w-full accent-[#D4FF38]"
              />
            </div>

            {/* Direct Wall Thickness / Threshold t */}
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-[#D6D3CB]">
                  Wall Thickness t
                  <InfoTooltip text="Direct level-set half-width t. Dragging thickens or thins sculpted struts directly and recalculates porosity." />
                </span>
                <span className="font-mono text-[#D4FF38] tabular-nums">
                  t={selectedCandidate.params.wallThresholdT.toFixed(2)} ({selectedCandidate.measured.minWallThicknessMm} mm)
                </span>
              </div>
              <input
                type="range"
                min={0.18}
                max={1.1}
                step={0.02}
                value={selectedCandidate.params.wallThresholdT}
                onPointerDown={handleSliderStart}
                onPointerUp={handleSliderEnd}
                onChange={(e) =>
                  onParamTweak(
                    { wallThresholdT: Number(e.target.value) },
                    false,
                    'parametric_edit',
                    `Sculpted wall thickness t = ${e.target.value}`
                  )
                }
                className="w-full accent-[#D4FF38]"
              />
            </div>

            {/* Target Porosity (Bisection Solved) */}
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-[#D6D3CB]">
                  Void Porosity
                  <InfoTooltip text="Runs 9-step volumetric bisection to solve wall threshold t for this target void fraction." />
                </span>
                <span className="font-mono text-[#FAF9F6] tabular-nums">
                  {requirements.targetPorosityPct}% →{' '}
                  <strong className="text-[#D4FF38]">
                    {selectedCandidate.measured.actualPorosityPct.toFixed(1)}%
                  </strong>
                </span>
              </div>
              <input
                type="range"
                min={28}
                max={56}
                step={1}
                value={requirements.targetPorosityPct}
                onPointerDown={handleSliderStart}
                onPointerUp={handleSliderEnd}
                onChange={(e) => {
                  const nextPorosity = Number(e.target.value);
                  onUpdateRequirements({
                    ...requirements,
                    targetPorosityPct: nextPorosity,
                  });
                  onParamTweak(
                    {},
                    true,
                    'parametric_edit',
                    `Calibrated openness toward ${nextPorosity}% void porosity`
                  );
                }}
                className="w-full accent-[#D4FF38]"
              />
            </div>

            {/* Cell Orientation */}
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-[#D6D3CB]">Grain Orientation</span>
                <span className="font-mono text-[#D4FF38] tabular-nums">
                  {selectedCandidate.params.orientationDeg}°
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={45}
                step={1}
                value={selectedCandidate.params.orientationDeg}
                onPointerDown={handleSliderStart}
                onPointerUp={handleSliderEnd}
                onChange={(e) =>
                  onParamTweak(
                    { orientationDeg: Number(e.target.value) },
                    true,
                    'parametric_edit',
                    `Rotated grain orientation to ${e.target.value}°`
                  )
                }
                className="w-full accent-[#D4FF38]"
              />
            </div>

            {/* Panel Dimensions (Length / Width / Thickness) */}
            <div className="pt-2 border-t border-[#2E2D2A] space-y-2.5">
              <div className="font-mono text-[11px] text-[#9E9B93]">
                Canvas / Mold Scale (mm)
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-[#9E9B93] mb-1">Length</label>
                  <input
                    type="number"
                    min={200}
                    max={1200}
                    step={50}
                    value={requirements.panelLengthMm}
                    onChange={(e) => {
                      const v = Math.max(200, Math.min(1200, Number(e.target.value) || 600));
                      onUpdateRequirements({ ...requirements, panelLengthMm: v });
                      onParamTweak({ panelLengthMm: v }, true, 'parametric_edit', `Length ${v} mm`);
                    }}
                    className="w-full px-2 py-1.5 bg-[#1D1C1A] border border-[#2E2D2A] text-[#FAF9F6] font-mono text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#9E9B93] mb-1">Width</label>
                  <input
                    type="number"
                    min={150}
                    max={900}
                    step={50}
                    value={requirements.panelWidthMm}
                    onChange={(e) => {
                      const v = Math.max(150, Math.min(900, Number(e.target.value) || 300));
                      onUpdateRequirements({ ...requirements, panelWidthMm: v });
                      onParamTweak({ panelWidthMm: v }, true, 'parametric_edit', `Width ${v} mm`);
                    }}
                    className="w-full px-2 py-1.5 bg-[#1D1C1A] border border-[#2E2D2A] text-[#FAF9F6] font-mono text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#9E9B93] mb-1">Depth</label>
                  <input
                    type="number"
                    min={18}
                    max={60}
                    step={2}
                    value={requirements.panelThicknessMm}
                    onChange={(e) => {
                      const v = Math.max(18, Math.min(60, Number(e.target.value) || 30));
                      onUpdateRequirements({ ...requirements, panelThicknessMm: v });
                      onParamTweak({ panelThicknessMm: v }, true, 'parametric_edit', `Depth ${v} mm`);
                    }}
                    className="w-full px-2 py-1.5 bg-[#1D1C1A] border border-[#2E2D2A] text-[#FAF9F6] font-mono text-xs tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* Substrate & Application */}
            <div className="pt-2 border-t border-[#2E2D2A] space-y-2.5">
              <div>
                <label className="block font-mono text-[11px] text-[#9E9B93] mb-1">
                  Mycelium Medium
                </label>
                <select
                  value={requirements.substrateId}
                  onChange={(e) => {
                    const next = { ...requirements, substrateId: e.target.value };
                    onUpdateRequirements(next);
                    onGenerate(next);
                  }}
                  className="w-full px-2.5 py-2 bg-[#1D1C1A] border border-[#2E2D2A] text-[#FAF9F6] text-xs"
                >
                  {SUBSTRATE_PRESETS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-mono text-[11px] text-[#9E9B93] mb-1">
                  Installation &amp; Acoustic Room
                </label>
                <div className="grid grid-cols-2 gap-1.5 mb-2">
                  {(
                    [
                      ['wall_panel', 'Wall Relief'],
                      ['ceiling_panel', 'Ceiling Baffle'],
                    ] as [ApplicationType, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onUpdateRequirements({ ...requirements, application: id })}
                      className={`py-1.5 text-[11px] border ${
                        requirements.application === id
                          ? 'bg-[#FAF9F6] text-[#141414] border-[#FAF9F6] font-semibold'
                          : 'bg-[#1D1C1A] text-[#9E9B93] border-[#2E2D2A]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <select
                  value={requirements.roomProfile}
                  onChange={(e) =>
                    onUpdateRequirements({
                      ...requirements,
                      roomProfile: e.target.value as RoomProfileId,
                    })
                  }
                  className="w-full px-2.5 py-2 bg-[#1D1C1A] border border-[#2E2D2A] text-[#FAF9F6] text-xs"
                >
                  {ROOM_PROFILES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Collapsible Acoustic Plenum, Backing & Moisture */}
            <div className="pt-2 border-t border-[#2E2D2A]">
              <button
                type="button"
                onClick={() => setAdvancedOpen((v) => !v)}
                className="w-full flex items-center justify-between text-[11px] font-mono text-[#D4FF38]"
              >
                <span>Mounting Plenum &amp; Conditioning</span>
                {advancedOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              {advancedOpen && (
                <div className="mt-3 space-y-3">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-[#D6D3CB]">Rear Air Gap</span>
                      <span className="font-mono text-[#D4FF38] tabular-nums">
                        {selectedCandidate.params.airGapMm} mm
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={30}
                      step={2}
                      value={selectedCandidate.params.airGapMm}
                      onChange={(e) =>
                        onParamTweak(
                          { airGapMm: Number(e.target.value) },
                          false,
                          'parametric_edit',
                          `Rear air gap ${e.target.value} mm`
                        )
                      }
                      className="w-full accent-[#D4FF38]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-[#D6D3CB]">Rear Backing Skin</span>
                      <span className="font-mono text-[#D4FF38] tabular-nums">
                        {selectedCandidate.params.backingThicknessMm} mm
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={6}
                      step={0.5}
                      value={selectedCandidate.params.backingThicknessMm}
                      onPointerDown={handleSliderStart}
                      onPointerUp={handleSliderEnd}
                      onChange={(e) =>
                        onParamTweak(
                          { backingThicknessMm: Number(e.target.value) },
                          true,
                          'parametric_edit',
                          `Backing skin ${e.target.value} mm`
                        )
                      }
                      className="w-full accent-[#D4FF38]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-[#D6D3CB]">Moisture Content</span>
                      <span className="font-mono text-[#D4FF38] tabular-nums">
                        {selectedCandidate.params.moistureContentPct}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={6}
                      max={16}
                      step={0.5}
                      value={selectedCandidate.params.moistureContentPct}
                      onChange={(e) =>
                        onParamTweak(
                          { moistureContentPct: Number(e.target.value) },
                          false,
                          'parametric_edit',
                          `Moisture ${e.target.value}%`
                        )
                      }
                      className="w-full accent-[#D4FF38]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#9E9B93] mb-1">
                      NSGA-II Priority Mode
                    </label>
                    <select
                      value={requirements.optimizationMode}
                      onChange={(e) =>
                        onUpdateRequirements({
                          ...requirements,
                          optimizationMode: e.target.value as OptimizationMode,
                        })
                      }
                      className="w-full px-2.5 py-1.5 bg-[#1D1C1A] border border-[#2E2D2A] text-[#FAF9F6] text-xs"
                    >
                      <option value="balanced">Balanced Acoustic × Mass</option>
                      <option value="acoustic_priority">High Acoustic Priority</option>
                      <option value="lightweight_priority">Lower Weight Priority</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onResetParams}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-[11px] font-mono border border-[#2E2D2A] text-[#9E9B93] hover:text-[#FAF9F6] hover:border-[#7A7770] transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Workbench
            </button>
          </div>
        </aside>

        {/* Center-Right Sculpture Workbench Canvas & Interactive Studies */}
        <main className="xl:col-span-9 p-5 lg:p-6 space-y-6 bg-[#F5F4F0]/82">
          {/* 1. Large Central Interactive 3D Atelier Workbench */}
          <MyceliumViewport3D
            design={selectedCandidate}
            isDraggingParams={isDraggingSlider}
            materialMode={materialMode}
            onMaterialModeChange={setMaterialMode}
            onExportSuccess={onNotify}
            heightClass="h-[520px] lg:h-[580px]"
          />

          {/* 2. Measured Geometry & Acoustic Readout Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 border border-[#D8D5CD] divide-y sm:divide-y-0 sm:divide-x divide-[#D8D5CD] bg-[#FAF9F6]">
            <div className="p-3.5">
              <div className="font-mono text-[11px] text-[#5E5C57]">Measured Porosity</div>
              <div className="font-mono text-2xl font-bold text-[#141414] mt-1 tabular-nums">
                {selectedCandidate.measured.actualPorosityPct.toFixed(1)}%
              </div>
              <div className="font-mono text-[10px] text-[#5E5C57] tabular-nums">
                Δ {selectedCandidate.measured.porosityErrorPctPts.toFixed(1)} pts vs{' '}
                {requirements.targetPorosityPct}%
              </div>
            </div>

            <div className="p-3.5">
              <div className="font-mono text-[11px] text-[#5E5C57]">Predicted α_avg</div>
              <div className="font-mono text-2xl font-bold text-[#141414] mt-1 tabular-nums">
                {selectedCandidate.avgAbsorption.toFixed(2)}
              </div>
              <div className="font-mono text-[10px] text-[#4A6B26] tabular-nums">
                {alphaGainVsFlat >= 0 ? '+' : ''}
                {alphaGainVsFlat.toFixed(2)} vs flat slab
              </div>
            </div>

            <div className="p-3.5">
              <div className="font-mono text-[11px] text-[#5E5C57]">Sculpture Mass</div>
              <div className="font-mono text-2xl font-bold text-[#141414] mt-1 tabular-nums">
                {selectedCandidate.massKg.toFixed(2)} kg
              </div>
              <div className="font-mono text-[10px] text-[#5E5C57] tabular-nums">
                ~${selectedCandidate.materialCostUsd.toFixed(2)} feedstock
              </div>
            </div>

            <div className="p-3.5">
              <div className="font-mono text-[11px] text-[#5E5C57]">Min Strut Wall</div>
              <div className="font-mono text-2xl font-bold text-[#141414] mt-1 tabular-nums">
                {selectedCandidate.measured.minWallThicknessMm} mm
              </div>
              <div className="font-mono text-[10px] text-[#5E5C57]">
                {selectedCandidate.measured.minWallThicknessMm >= 2.8
                  ? 'Castable (≥ 2.8 mm)'
                  : 'Below 2.8 mm floor'}
              </div>
            </div>

            <div className="p-3.5">
              <div className="font-mono text-[11px] text-[#5E5C57]">Tortuosity &amp; S/V</div>
              <div className="font-mono text-2xl font-bold text-[#141414] mt-1 tabular-nums">
                τ {selectedCandidate.measured.geometricTortuosity}
              </div>
              <div className="font-mono text-[10px] text-[#5E5C57] tabular-nums">
                S/V {selectedCandidate.measured.surfaceToVolumeMm1} mm⁻¹
              </div>
            </div>

            <div className="p-3.5">
              <div className="font-mono text-[11px] text-[#5E5C57]">Continuity Check</div>
              <div className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold">
                {selectedCandidate.constraintsPassed ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-[#4A6B26]" />
                    <span className="text-[#141414]">1-Comp · Valid</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4 text-amber-700" />
                    <span className="text-amber-800">Constraint Alert</span>
                  </>
                )}
              </div>
              <div className="font-mono text-[10px] text-[#5E5C57] mt-1 tabular-nums">
                Score {selectedCandidate.manufacturabilityScore}/100
              </div>
            </div>
          </div>

          {/* 3. Maquette Wall, Linked Pareto, Spectrum & Studio Critique */}
          <div className="border border-[#D8D5CD] bg-[#FAF9F6]">
            <div className="px-4 py-2.5 border-b border-[#D8D5CD] bg-[#EFECE6] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['board', 'Maquette Wall (6)', Grid2x2],
                    ['pareto', 'Linked Pareto Frontier', GitCommitHorizontal],
                    ['acoustics', '250–4000 Hz Spectrum', SlidersHorizontal],
                    ['room', 'Room RT₆₀ & Bio-Recipe', Building2],
                    ['assistant', 'Studio Critique AI', Sparkles],
                  ] as const
                ).map(([tabId, label, Icon]) => {
                  const active = activeStudioTab === tabId;
                  return (
                    <button
                      key={tabId}
                      type="button"
                      onClick={() => setActiveStudioTab(tabId)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border transition-colors ${
                        active
                          ? 'bg-[#141414] text-[#D4FF38] border-[#141414]'
                          : 'bg-[#FAF9F6] text-[#141414] border-[#D8D5CD] hover:border-[#141414]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {label}
                    </button>
                  );
                })}
              </div>

              {activeStudioTab === 'board' && (
                <button
                  type="button"
                  onClick={() => setBoardSeed((n) => n + 1)}
                  className="text-[11px] font-mono px-2.5 py-1 border border-[#141414] bg-[#D4FF38] text-[#141414] hover:bg-[#c8f529]"
                >
                  Sketch New Variations
                </button>
              )}
            </div>

            <div className="p-5 bg-[#FAF9F6]">
              {activeStudioTab === 'board' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E5C57]">
                    <span>
                      Six sculptural form variations carved around your active piece. Select any
                      maquette to place it onto the 3D workbench.
                    </span>
                    <span className="font-mono text-[11px] text-[#141414]">
                      Study Set #{boardSeed + 1}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {explorationVariations.map((item) => {
                      const d = item.design;
                      const deltaAlpha = d.avgAbsorption - selectedCandidate.avgAbsorption;
                      const deltaMass = d.massKg - selectedCandidate.massKg;
                      return (
                        <div
                          key={d.id}
                          className="border border-[#D8D5CD] hover:border-[#141414] transition-colors bg-[#F5F4F0] flex flex-col justify-between"
                        >
                          <BoardGlyph params={d.params} />
                          <div className="p-3.5 space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-xs font-bold text-[#141414]">
                                  {item.title}
                                </div>
                                <div className="font-mono text-[10px] text-[#5E5C57]">
                                  {item.tag}
                                </div>
                              </div>
                              <div className="text-right">
                                <span className="font-mono text-xs font-bold text-[#141414] bg-[#D4FF38] px-1.5 py-0.5 tabular-nums">
                                  α {d.avgAbsorption.toFixed(2)}
                                </span>
                                <div
                                  className={`font-mono text-[10px] mt-0.5 tabular-nums ${
                                    deltaAlpha >= 0 ? 'text-[#4A6B26]' : 'text-[#5E5C57]'
                                  }`}
                                >
                                  {deltaAlpha >= 0 ? '+' : ''}
                                  {deltaAlpha.toFixed(2)} α · {deltaMass >= 0 ? '+' : ''}
                                  {deltaMass.toFixed(2)} kg
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-3 gap-1 text-[10px] font-mono text-[#5E5C57] border-t border-[#D8D5CD] pt-2 tabular-nums">
                              <div>φ {d.measured.actualPorosityPct.toFixed(1)}%</div>
                              <div>{d.massKg.toFixed(2)} kg</div>
                              <div>{d.measured.minWallThicknessMm} mm</div>
                            </div>

                            <div className="flex items-center gap-1.5 pt-1">
                              <button
                                type="button"
                                onClick={() =>
                                  onLoadDirectDesign(
                                    d,
                                    'exploration_board',
                                    `Placed "${item.title}" (${item.tag}) on workbench`
                                  )
                                }
                                className="flex-1 py-1.5 text-[11px] font-semibold bg-[#141414] text-[#FAF9F6] hover:bg-[#D4FF38] hover:text-[#141414] transition-colors"
                              >
                                Place on Workbench
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setCompareOverride(d);
                                  setCompareId('');
                                  setActiveStudioTab('acoustics');
                                  onNotify(`Comparing "${item.title}" against active workbench piece`);
                                }}
                                className="px-2 py-1.5 text-[11px] border border-[#D8D5CD] bg-[#FAF9F6] hover:border-[#141414]"
                                title="Compare acoustic spectrum against active piece"
                              >
                                <GitCompare className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onSaveDesign(d, `Archived from Maquette Wall: ${item.title}`);
                                }}
                                className="px-2.5 py-1.5 text-[11px] border border-[#D8D5CD] bg-[#FAF9F6] hover:border-[#141414]"
                                title="Archive maquette to Gallery"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeStudioTab === 'pareto' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E5C57]">
                    <span>
                      Click any candidate point on the Pareto frontier to mount its exact 3D TPMS
                      sculpture on the workbench.
                    </span>
                    <span className="font-mono text-[11px] text-[#141414]">
                      {allCandidates.filter((c) => c.isPareto).length} non-dominated specimens
                    </span>
                  </div>
                  <ParetoFrontierPlot
                    candidates={allCandidates}
                    selectedId={selectedCandidate.id}
                    onSelect={(id) => onSelectCandidate(id, 'pareto_pick')}
                    hoveredId={hoveredParetoId}
                    onHover={setHoveredParetoId}
                    height={320}
                  />
                </div>
              )}

              {activeStudioTab === 'acoustics' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                    <p className="text-[#5E5C57]">
                      Simulated dual-scale JCA + TMM sound absorption (250–4000 Hz) with ±2σ
                      substrate batch uncertainty.
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-[#5E5C57]">Compare with:</span>
                      <select
                        value={compareOverride ? '__override__' : compareId}
                        onChange={(e) => {
                          setCompareOverride(null);
                          setCompareId(e.target.value);
                        }}
                        className="px-2.5 py-1 border border-[#D8D5CD] bg-[#F5F4F0] text-xs font-mono"
                      >
                        <option value="">None (Active only)</option>
                        {compareOverride && (
                          <option value="__override__">
                            Maquette: {compareOverride.name} (α={compareOverride.avgAbsorption.toFixed(2)})
                          </option>
                        )}
                        {allCandidates
                          .filter((c) => c.id !== selectedCandidate.id)
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} (α={c.avgAbsorption.toFixed(2)})
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>

                  <AcousticWaveAudition design={selectedCandidate} />

                  <AcousticSpectrumChart
                    design={selectedCandidate}
                    roomProfileId={requirements.roomProfile}
                    compareDesign={compareDesign}
                  />

                  <div className="p-3.5 bg-[#EFECE6] border border-[#D8D5CD] text-xs text-[#363532] leading-relaxed">
                    <strong className="text-[#141414]">Sculptural &amp; Acoustic Reading:</strong>{' '}
                    {selectedCandidate.paretoExplanation ||
                      `This ${selectedCandidate.params.geometryFamily.replace('_', '-')} sculpture holds ${selectedCandidate.measured.actualPorosityPct.toFixed(1)}% open porosity with hydraulic pore diameter ${selectedCandidate.measured.avgPoreSizeMm} mm and 3D tortuosity τ=${selectedCandidate.measured.geometricTortuosity}, achieving α_avg=${selectedCandidate.avgAbsorption.toFixed(2)} across 250–4000 Hz.`}
                  </div>
                </div>
              )}

              {activeStudioTab === 'room' && (
                <RoomAcousticsEngineer design={selectedCandidate} />
              )}

              {activeStudioTab === 'assistant' && (
                <AiDesignAssistant
                  currentDesign={selectedCandidate}
                  requirements={requirements}
                  onApplyProposal={onApplyAiProposal}
                />
              )}
            </div>
          </div>

          {/* 4. Studio Process Log (Design Evolution Timeline) */}
          <section className="border border-[#D8D5CD] bg-[#FAF9F6] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitCommitHorizontal className="w-4 h-4 text-[#141414]" />
                <h2 className="text-xs font-bold tracking-wide text-[#141414]">
                  Studio Process Log (Evolution Timeline)
                </h2>
              </div>
              <span className="font-mono text-[11px] text-[#5E5C57]">
                {evolutionTimeline.length} recorded sculptural states — click any step to restore
              </span>
            </div>

            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {evolutionTimeline.map((step) => {
                const isActive =
                  step.design.id === selectedCandidate.id &&
                  step.design.params.wallThresholdT ===
                    selectedCandidate.params.wallThresholdT &&
                  step.design.params.cellSizeMm ===
                    selectedCandidate.params.cellSizeMm &&
                  step.design.params.surfaceOffsetC ===
                    selectedCandidate.params.surfaceOffsetC;
                return (
                  <button
                    key={step.stepId}
                    type="button"
                    onClick={() => onRestoreEvolutionStep(step.stepId)}
                    className={`min-w-[205px] max-w-[230px] text-left p-3 border transition-colors shrink-0 ${
                      isActive
                        ? 'bg-[#141414] text-[#FAF9F6] border-[#141414]'
                        : 'bg-[#F5F4F0] text-[#141414] border-[#D8D5CD] hover:border-[#141414]'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className={isActive ? 'text-[#D4FF38]' : 'text-[#5E5C57]'}>
                        #{String(step.iterationNumber).padStart(2, '0')} ·{' '}
                        {step.source.replace('_', ' ')}
                      </span>
                      <span className="tabular-nums">α {step.design.avgAbsorption.toFixed(2)}</span>
                    </div>
                    <div className="text-xs font-semibold mt-1 truncate">{step.label}</div>
                    <div
                      className={`text-[11px] mt-0.5 truncate ${
                        isActive ? 'text-[#9E9B93]' : 'text-[#5E5C57]'
                      }`}
                    >
                      {step.note}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </main>
      </div>

      {/* Save Modal */}
      {saveModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="save-modal-title"
        >
          <form
            onSubmit={handleConfirmSave}
            className="w-full max-w-md bg-[#FAF9F6] border border-[#141414] p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#D8D5CD] pb-3">
              <h3 id="save-modal-title" className="text-lg font-bold text-[#141414]">
                Archive Piece to Object Gallery
              </h3>
              <button
                type="button"
                onClick={() => setSaveModalOpen(false)}
                className="p-1 text-[#5E5C57] hover:text-[#141414]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-[#5E5C57] font-mono">
              {selectedCandidate.name} · φ={selectedCandidate.measured.actualPorosityPct.toFixed(1)}% · α_avg={selectedCandidate.avgAbsorption.toFixed(2)}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#141414] mb-1">
                Studio Exhibition / Casting Note
              </label>
              <textarea
                rows={3}
                value={saveNotes}
                onChange={(e) => setSaveNotes(e.target.value)}
                placeholder="e.g., Cast in Trametes + hemp hurds, raw plaster finish test..."
                className="w-full p-2.5 text-xs bg-[#F5F4F0] border border-[#D8D5CD] focus:border-[#141414] focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSaveModalOpen(false)}
                className="px-4 py-2 text-xs border border-[#D8D5CD] hover:border-[#141414]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-[#141414] text-[#D4FF38]"
              >
                Save Specimen
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Export Modal */}
      {exportModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="export-modal-title"
        >
          <div className="w-full max-w-md bg-[#FAF9F6] border border-[#141414] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#D8D5CD] pb-3">
              <h3 id="export-modal-title" className="text-lg font-bold text-[#141414]">
                Export Fabrication Mesh &amp; Spec
              </h3>
              <button
                type="button"
                onClick={() => setExportModalOpen(false)}
                className="p-1 text-[#5E5C57] hover:text-[#141414]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  onExportMesh('stl', 'panel');
                  setExportModalOpen(false);
                }}
                className="w-full flex items-center justify-between px-4 py-3 bg-[#141414] text-[#FAF9F6] hover:bg-[#D4FF38] hover:text-[#141414] transition-colors"
              >
                <span className="font-semibold">Watertight TPMS Sculpture (.STL)</span>
                <Download className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onExportMesh('obj', 'panel');
                  setExportModalOpen(false);
                }}
                className="w-full flex items-center justify-between px-4 py-3 border border-[#D8D5CD] bg-[#F5F4F0] hover:border-[#141414]"
              >
                <span className="font-medium">Wavefront Geometry (.OBJ)</span>
                <Download className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onExportMesh('stl', 'mold');
                  setExportModalOpen(false);
                }}
                className="w-full flex items-center justify-between px-4 py-3 border border-[#D8D5CD] bg-[#F5F4F0] hover:border-[#141414]"
              >
                <span className="font-medium">2-Part Perimeter Casting Mold (.STL)</span>
                <Download className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onExportJson();
                  setExportModalOpen(false);
                }}
                className="w-full flex items-center justify-between px-4 py-3 border border-[#D8D5CD] bg-[#F5F4F0] hover:border-[#141414]"
              >
                <span className="font-medium">Full Parametric &amp; Acoustic Spec (.JSON)</span>
                <FileJson className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
