import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, Sparkles, X } from 'lucide-react';
import { AiProposalPayload } from './components/AiDesignAssistant';
import { InteractiveFieldBackground } from './components/InteractiveFieldBackground';
import {
  buildMoldFrameGeometry,
  buildPanelGeometryWithMetrics,
  geometryToBinarySTL,
  geometryToOBJ,
} from './engine/geometryBuilder';
import { getSubstrateById } from './engine/materials';
import { runMycoformGyroidPipeline } from './engine/mlPipeline';
import { generateReviewPptx } from './engine/pptxExporter';
import {
  DesignRequirements,
  EvaluatedGyroidDesign,
  EvolutionEventSource,
  EvolutionStep,
  GeometryFamily,
  GyroidDesignParameters,
  OptimizationRunSummary,
  SavedDesignRecord,
} from './engine/types';
import { DesignGalleryPage } from './pages/DesignGalleryPage';
import { DesignStudioPage } from './pages/DesignStudioPage';
import { ExplainableAiPage } from './pages/ExplainableAiPage';
import { HomePage, PageId } from './pages/HomePage';
import { MaterialIntelligencePage } from './pages/MaterialIntelligencePage';
import { OptimizationLabPage } from './pages/OptimizationLabPage';
import { ResearchMethodologyPage } from './pages/ResearchMethodologyPage';
import { runOptimizationViaService } from './services/apiClient';
import { evaluateGyroidDesignAsync } from './services/tpmsWorkerClient';

const STORAGE_KEY_SAVED = 'mycoform_saved_designs_v1';

const DEFAULT_REQUIREMENTS: DesignRequirements = {
  application: 'wall_panel',
  geometryFamily: 'gyroid',
  roomProfile: 'speech_conference',
  substrateId: 'trametes_hemp',
  panelLengthMm: 600,
  panelWidthMm: 300,
  panelThicknessMm: 30,
  targetPorosityPct: 40,
  porosityTolerancePct: 2,
  optimizationMode: 'balanced',
  robustnessWeight: 0.5,
  enforceConstraints: true,
};

const NAV_ITEMS: [PageId, string][] = [
  ['home', 'Exhibition'],
  ['materials', 'Material Archive'],
  ['studio', 'Sculpture Studio'],
  ['optimization', 'Pareto Lab'],
  ['explainability', 'Explainable AI'],
  ['gallery', 'Object Gallery'],
  ['research', 'Research'],
];

export function App() {
  const [activePage, setActivePage] = useState<PageId>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [requirements, setRequirements] = useState<DesignRequirements>(DEFAULT_REQUIREMENTS);
  const [runSeed, setRunSeed] = useState<number>(2026);
  const [isGenerating, setIsGenerating] = useState(false);

  const [initialRun] = useState<OptimizationRunSummary>(() =>
    runMycoformGyroidPipeline(DEFAULT_REQUIREMENTS, 2026)
  );
  const [runSummary, setRunSummary] = useState<OptimizationRunSummary>(initialRun);
  const [runHistory, setRunHistory] = useState<OptimizationRunSummary[]>([initialRun]);

  const [selectedId, setSelectedId] = useState<string>(() => {
    const balanced = initialRun.featuredFour.find(
      (c) => c.highlightRole === 'Balanced Compromise'
    );
    return balanced?.id ?? initialRun.candidates[0]?.id ?? 'gyroid-1';
  });
  const [customOverride, setCustomOverride] = useState<EvaluatedGyroidDesign | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [evolutionTimeline, setEvolutionTimeline] = useState<EvolutionStep[]>(() => {
    const initialDesign =
      initialRun.featuredFour.find((c) => c.highlightRole === 'Balanced Compromise') ??
      initialRun.candidates[0];
    return initialDesign
      ? [
          {
            stepId: 'step-0',
            iterationNumber: 1,
            timestampIso: initialRun.timestampIso,
            source: 'initial_run',
            label: initialDesign.name,
            note: `Initial balanced specimen · φ=${initialDesign.measured.actualPorosityPct.toFixed(1)}%`,
            requirements: DEFAULT_REQUIREMENTS,
            design: initialDesign,
          },
        ]
      : [];
  });

  const evalTicketRef = useRef(0);

  const [savedDesigns, setSavedDesigns] = useState<SavedDesignRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_SAVED);
      if (raw) {
        return JSON.parse(raw) as SavedDesignRecord[];
      }
    } catch {
      // Ignore storage read errors
    }
    const starter = initialRun.featuredFour[3] ?? initialRun.candidates[0];
    return starter
      ? [
          {
            design: starter,
            savedAtIso: new Date().toISOString(),
            notes: 'Reference balanced 600 × 300 × 30 mm gyroid at 40% porosity',
          },
        ]
      : [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SAVED, JSON.stringify(savedDesigns));
    } catch {
      // Ignore storage quota issues
    }
  }, [savedDesigns]);

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  const appendEvolutionStep = useCallback(
    (
      design: EvaluatedGyroidDesign,
      req: DesignRequirements,
      source: EvolutionEventSource,
      note: string
    ) => {
      setEvolutionTimeline((prev) => {
        const last = prev[prev.length - 1];
        // Coalesce rapid consecutive manual slider tweaks into updating the active mutation step
        if (last && source === 'parametric_edit' && last.source === 'parametric_edit') {
          const updated: EvolutionStep = {
            ...last,
            timestampIso: new Date().toISOString(),
            label: design.name,
            note,
            requirements: req,
            design,
          };
          return [...prev.slice(0, -1), updated];
        }
        const nextStep: EvolutionStep = {
          stepId: `step-${Date.now()}-${prev.length + 1}`,
          iterationNumber: prev.length + 1,
          timestampIso: new Date().toISOString(),
          source,
          label: design.name,
          note,
          requirements: req,
          design,
        };
        return [...prev, nextStep].slice(-18);
      });
    },
    []
  );

  const selectedCandidate = useMemo(() => {
    if (customOverride && customOverride.id === selectedId) {
      return customOverride;
    }
    return (
      runSummary.candidates.find((c) => c.id === selectedId) ?? runSummary.candidates[0]
    );
  }, [runSummary.candidates, selectedId, customOverride]);

  const handleNavigate = useCallback((page: PageId) => {
    setActivePage(page);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleRunOptimization = useCallback(
    async (nextReqs?: DesignRequirements) => {
      const req = nextReqs ?? requirements;
      const nextSeed = runSeed + 17;
      setRunSeed(nextSeed);
      setIsGenerating(true);

      const { summary } = await runOptimizationViaService(req, nextSeed);
      setRunSummary(summary);
      setRunHistory((prev) => [summary, ...prev].slice(0, 8));
      setCustomOverride(null);

      const preferred =
        req.optimizationMode === 'acoustic_priority'
          ? summary.featuredFour.find((c) => c.highlightRole === 'High Acoustic Priority')
          : req.optimizationMode === 'lightweight_priority'
          ? summary.featuredFour.find((c) => c.highlightRole === 'Lower Weight Priority')
          : summary.featuredFour.find((c) => c.highlightRole === 'Balanced Compromise');
      const winner = preferred ?? summary.candidates[0];
      if (winner) {
        setSelectedId(winner.id);
        appendEvolutionStep(
          winner,
          req,
          'nsga2_pass',
          `NSGA-II Pass #${summary.runId} · ${summary.paretoCount} Pareto solutions`
        );
      }

      setIsGenerating(false);
      notify(
        `NSGA-II generated ${summary.paretoCount} Pareto ${req.geometryFamily.replace('_', '-')} specimens (${summary.runtimeMs} ms)`
      );
    },
    [requirements, runSeed, notify, appendEvolutionStep]
  );

  const handleUpdateRequirements = useCallback((next: DesignRequirements) => {
    setRequirements(next);
  }, []);

  const handleParamTweak = useCallback(
    async (
      patch: Partial<GyroidDesignParameters>,
      recalibrate = true,
      source: EvolutionEventSource = 'parametric_edit',
      note = 'Manual parametric lattice mutation'
    ) => {
      const base = selectedCandidate;
      const nextReq: DesignRequirements = {
        ...requirements,
        panelLengthMm: patch.panelLengthMm ?? requirements.panelLengthMm,
        panelWidthMm: patch.panelWidthMm ?? requirements.panelWidthMm,
        panelThicknessMm: patch.panelThicknessMm ?? requirements.panelThicknessMm,
        geometryFamily: patch.geometryFamily ?? requirements.geometryFamily,
      };
      const updatedParams: GyroidDesignParameters = {
        ...base.params,
        panelLengthMm: nextReq.panelLengthMm,
        panelWidthMm: nextReq.panelWidthMm,
        panelThicknessMm: nextReq.panelThicknessMm,
        geometryFamily: nextReq.geometryFamily,
        ...patch,
      };

      const ticket = ++evalTicketRef.current;
      const reEvaluated = await evaluateGyroidDesignAsync(
        base.id,
        `${base.name.replace(' (Edited)', '')} (Edited)`,
        updatedParams,
        nextReq,
        recalibrate
      );
      if (ticket !== evalTicketRef.current) return;

      reEvaluated.highlightRole = base.highlightRole;
      reEvaluated.paretoExplanation = base.paretoExplanation;
      reEvaluated.archetypeId = base.archetypeId;
      reEvaluated.archetypeLabel = base.archetypeLabel;
      reEvaluated.pcaCoords = base.pcaCoords;
      reEvaluated.isPareto = base.isPareto;
      reEvaluated.shapBaseValue = base.shapBaseValue;
      reEvaluated.shapAttributions = base.shapAttributions;

      setCustomOverride(reEvaluated);
      appendEvolutionStep(reEvaluated, nextReq, source, note);
    },
    [selectedCandidate, requirements, appendEvolutionStep]
  );

  const handleResetParams = useCallback(() => {
    setRequirements(DEFAULT_REQUIREMENTS);
    setCustomOverride(null);
    handleRunOptimization(DEFAULT_REQUIREMENTS);
  }, [handleRunOptimization]);

  const handleSelectCandidate = useCallback(
    (id: string, source: EvolutionEventSource = 'pareto_pick') => {
      const found = runSummary.candidates.find((c) => c.id === id);
      setSelectedId(id);
      setCustomOverride(null);
      if (found) {
        appendEvolutionStep(
          found,
          requirements,
          source,
          `Selected ${found.highlightRole ?? 'Pareto candidate'} · φ=${found.measured.actualPorosityPct.toFixed(1)}%`
        );
      }
    },
    [runSummary.candidates, requirements, appendEvolutionStep]
  );

  const handleLoadDirectDesign = useCallback(
    (design: EvaluatedGyroidDesign, source: EvolutionEventSource, note: string) => {
      const nextReq: DesignRequirements = {
        ...requirements,
        application: design.application,
        geometryFamily: design.params.geometryFamily,
        substrateId: design.substrateId,
        panelLengthMm: design.params.panelLengthMm,
        panelWidthMm: design.params.panelWidthMm,
        panelThicknessMm: design.params.panelThicknessMm,
      };
      setRequirements(nextReq);
      setSelectedId(design.id);
      setCustomOverride(design);
      appendEvolutionStep(design, nextReq, source, note);
      notify(note);
    },
    [requirements, appendEvolutionStep, notify]
  );

  const handleRestoreEvolutionStep = useCallback(
    (stepId: string) => {
      const step = evolutionTimeline.find((s) => s.stepId === stepId);
      if (!step) return;
      setRequirements(step.requirements);
      setSelectedId(step.design.id);
      setCustomOverride(step.design);
      notify(`Restored timeline state #${step.iterationNumber}: ${step.label}`);
    },
    [evolutionTimeline, notify]
  );

  const handleApplyAiProposal = useCallback(
    async (
      patch: AiProposalPayload['proposedPatch'],
      recalibratePorosity: boolean,
      explanation: string,
      userPrompt: string
    ) => {
      const nextReq: DesignRequirements = {
        ...requirements,
        ...(patch.geometryFamily ? { geometryFamily: patch.geometryFamily } : {}),
        ...(patch.panelLengthMm ? { panelLengthMm: patch.panelLengthMm } : {}),
        ...(patch.panelWidthMm ? { panelWidthMm: patch.panelWidthMm } : {}),
        ...(patch.panelThicknessMm ? { panelThicknessMm: patch.panelThicknessMm } : {}),
        ...(patch.targetPorosityPct ? { targetPorosityPct: patch.targetPorosityPct } : {}),
        ...(patch.substrateId ? { substrateId: patch.substrateId } : {}),
        ...(patch.optimizationMode ? { optimizationMode: patch.optimizationMode } : {}),
        ...(patch.application ? { application: patch.application } : {}),
      };
      setRequirements(nextReq);

      const paramPatch: Partial<GyroidDesignParameters> = {
        ...(patch.geometryFamily ? { geometryFamily: patch.geometryFamily } : {}),
        ...(patch.cellSizeMm !== undefined ? { cellSizeMm: patch.cellSizeMm } : {}),
        ...(patch.surfaceOffsetC !== undefined ? { surfaceOffsetC: patch.surfaceOffsetC } : {}),
        ...(patch.wallThresholdT !== undefined ? { wallThresholdT: patch.wallThresholdT } : {}),
        ...(patch.orientationDeg !== undefined ? { orientationDeg: patch.orientationDeg } : {}),
        ...(patch.panelLengthMm !== undefined ? { panelLengthMm: patch.panelLengthMm } : {}),
        ...(patch.panelWidthMm !== undefined ? { panelWidthMm: patch.panelWidthMm } : {}),
        ...(patch.panelThicknessMm !== undefined ? { panelThicknessMm: patch.panelThicknessMm } : {}),
        ...(patch.backingThicknessMm !== undefined ? { backingThicknessMm: patch.backingThicknessMm } : {}),
        ...(patch.airGapMm !== undefined ? { airGapMm: patch.airGapMm } : {}),
        ...(patch.moistureContentPct !== undefined ? { moistureContentPct: patch.moistureContentPct } : {}),
      };

      const base = selectedCandidate;
      const mergedParams: GyroidDesignParameters = {
        ...base.params,
        ...paramPatch,
      };
      const ticket = ++evalTicketRef.current;
      const evaluated = await evaluateGyroidDesignAsync(
        base.id,
        `${base.name.replace(' (AI)', '').replace(' (Edited)', '')} (AI)`,
        mergedParams,
        nextReq,
        recalibratePorosity
      );
      if (ticket !== evalTicketRef.current) return;

      evaluated.paretoExplanation = explanation;
      setCustomOverride(evaluated);
      appendEvolutionStep(evaluated, nextReq, 'ai_assistant', `AI: "${userPrompt}"`);
      notify('Applied confirmed AI Assistant modification to 3D sculpture');
    },
    [requirements, selectedCandidate, appendEvolutionStep, notify]
  );

  const handleRestoreRun = useCallback(
    (runId: string) => {
      const found = runHistory.find((r) => r.runId === runId);
      if (!found) return;
      setRunSummary(found);
      setRequirements(found.requirements);
      setCustomOverride(null);
      if (found.candidates[0]) setSelectedId(found.candidates[0].id);
      notify(`Restored optimization run ${runId}`);
    },
    [runHistory, notify]
  );

  const handleSaveDesign = useCallback(
    (design: EvaluatedGyroidDesign, notes: string) => {
      const uniqueId = `${design.id}-${Date.now().toString().slice(-4)}`;
      const copy: EvaluatedGyroidDesign = { ...design, id: uniqueId };
      setSavedDesigns((prev) => [
        { design: copy, savedAtIso: new Date().toISOString(), notes },
        ...prev,
      ]);
      notify(`Archived "${design.name}" to Object Gallery`);
    },
    [notify]
  );

  const handleRemoveSaved = useCallback(
    (designId: string) => {
      setSavedDesigns((prev) => prev.filter((item) => item.design.id !== designId));
      notify('Removed specimen from Object Gallery');
    },
    [notify]
  );

  const handleLoadInStudio = useCallback(
    (design: EvaluatedGyroidDesign) => {
      const nextReq: DesignRequirements = {
        ...requirements,
        application: design.application,
        geometryFamily: design.params.geometryFamily,
        substrateId: design.substrateId,
        panelLengthMm: design.params.panelLengthMm,
        panelWidthMm: design.params.panelWidthMm,
        panelThicknessMm: design.params.panelThicknessMm,
      };
      setRequirements(nextReq);
      const existsInCurrent = runSummary.candidates.some((c) => c.id === design.id);
      setSelectedId(design.id);
      setCustomOverride(existsInCurrent ? null : design);
      appendEvolutionStep(design, nextReq, 'exploration_board', `Loaded ${design.name} from Gallery`);
      notify(`Loaded ${design.name} into Sculpture Studio`);
    },
    [requirements, runSummary.candidates, appendEvolutionStep, notify]
  );

  const exportMeshForDesign = useCallback(
    (
      design: EvaluatedGyroidDesign,
      format: 'stl' | 'obj',
      kind: 'panel' | 'mold' = 'panel'
    ) => {
      const geom =
        kind === 'panel'
          ? buildPanelGeometryWithMetrics(design.params, 'export').geometry
          : buildMoldFrameGeometry(design.params);
      const blob =
        format === 'stl'
          ? geometryToBinarySTL(geom)
          : geometryToOBJ(
              geom,
              `${design.name.replace(/\s+/g, '_')}_${design.params.geometryFamily}`
            );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const dims = `${design.params.panelLengthMm}x${design.params.panelWidthMm}x${design.params.panelThicknessMm}mm`;
      a.download = `${design.name.toLowerCase().replace(/[^a-z0-9-_]/g, '_')}_${kind}_${dims}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      geom.dispose();
      notify(
        `Exported ${kind === 'panel' ? 'Watertight TPMS Panel' : 'Mold Perimeter Frame'} ${format.toUpperCase()}`
      );
    },
    [notify]
  );

  const exportJsonForDesign = useCallback(
    (design: EvaluatedGyroidDesign) => {
      const payload = {
        project: 'MYCOFORM AI',
        epistemicNote:
          'Simulated via geometry-first Marching Tetrahedra + voxel measurement + Johnson-Champoux-Allard & Transfer Matrix Method (250-4000 Hz proposed evaluation range). Physical ISO 10534-2 impedance-tube testing required.',
        requirements,
        substrate: getSubstrateById(design.substrateId),
        selectedDesign: design,
        surrogateBenchmarks: runSummary.benchmarks,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${design.name.toLowerCase().replace(/[^a-z0-9-_]/g, '_')}_spec.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify('Exported design parameters & ML metadata JSON');
    },
    [requirements, runSummary.benchmarks, notify]
  );

  const exportCsvComparison = useCallback(() => {
    const headers = [
      'ID',
      'Name',
      'Family',
      'ParetoRole',
      'Length_mm',
      'Width_mm',
      'Thickness_mm',
      'CellSize_mm',
      'ActualPorosity_pct',
      'SurfaceToVolume_mmInv',
      'Tortuosity',
      'MinWall_mm',
      'PredictedAvgAlpha_250_4000Hz',
      'Mass_kg',
      'EstimatedCost_USD',
      'ManufacturabilityScore',
      'IsPareto',
    ];
    const rows = runSummary.candidates.map((c) => [
      c.id,
      c.name,
      c.params.geometryFamily,
      c.highlightRole ?? 'Standard',
      c.params.panelLengthMm,
      c.params.panelWidthMm,
      c.params.panelThicknessMm,
      c.params.cellSizeMm,
      c.measured.actualPorosityPct,
      c.measured.surfaceToVolumeMm1,
      c.measured.geometricTortuosity,
      c.measured.minWallThicknessMm,
      c.avgAbsorption,
      c.massKg,
      c.materialCostUsd,
      c.manufacturabilityScore,
      c.isPareto,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mycoform_comparison_report_${runSummary.runId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported CSV comparison matrix (${runSummary.candidates.length} candidates)`);
  }, [runSummary, notify]);

  const handleExploreGeometry = useCallback(
    (family: GeometryFamily) => {
      const next = { ...requirements, geometryFamily: family };
      setRequirements(next);
      handleRunOptimization(next);
      handleNavigate('studio');
    },
    [requirements, handleRunOptimization, handleNavigate]
  );

  const handleExportPptx = useCallback(async () => {
    try {
      notify('Building 12-slide themed PowerPoint deck…');
      const fileName = await generateReviewPptx(runSummary, selectedCandidate);
      notify(`Downloaded ${fileName} (12 slides with live charts & notes)`);
    } catch (err) {
      notify(
        `PowerPoint export failed: ${err instanceof Error ? err.message : 'Unknown error'}`
      );
    }
  }, [runSummary, selectedCandidate, notify]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F4F0] text-[#141414] relative">
      <InteractiveFieldBackground
        geometryFamily={selectedCandidate.params.geometryFamily}
        cellSizeMm={selectedCandidate.params.cellSizeMm}
        isLighterWarm={activePage === 'home' || activePage === 'studio'}
      />

      {/* 3-Zone Editorial Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#FAF9F6]/92 backdrop-blur-sm border-b border-[#D8D5CD] px-6 py-3.5 flex items-center justify-between gap-8">
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            handleNavigate('home');
          }}
          className="inline-flex items-center gap-2.5 text-lg font-bold tracking-[-0.03em] text-[#141414] whitespace-nowrap shrink-0"
        >
          <span className="inline-block w-3 h-3 bg-[#D4FF38] border border-[#141414]" />
          MYCOFORM AI
        </a>

        <nav className="hidden lg:flex items-center gap-6 text-[13px] font-medium">
          {NAV_ITEMS.map(([pageId, label]) => {
            const isActive = activePage === pageId;
            return (
              <button
                key={pageId}
                type="button"
                onClick={() => handleNavigate(pageId)}
                className={`relative py-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'text-[#141414] font-semibold'
                    : 'text-[#5E5C57] hover:text-[#141414]'
                }`}
              >
                {label}
                {isActive && (
                  <motion.div
                    layoutId="nav-studio-rule"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute inset-x-0 -bottom-[15px] h-[2px] bg-[#141414]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (activePage === 'studio') {
                handleRunOptimization();
              } else {
                handleNavigate('studio');
              }
            }}
            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#141414] text-[#D4FF38] hover:bg-[#242321] transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {activePage === 'studio' ? 'Generate Pass' : 'Open Studio'}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-2 text-[#141414] border border-[#D8D5CD] bg-[#FAF9F6]"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#EFECE6] border-b border-[#D8D5CD] px-6 py-4">
          <div className="grid grid-cols-2 gap-2">
            {NAV_ITEMS.map(([pageId, label]) => (
              <button
                key={pageId}
                type="button"
                onClick={() => handleNavigate(pageId)}
                className={`px-3 py-2 text-xs font-medium text-left whitespace-nowrap border ${
                  activePage === pageId
                    ? 'bg-[#141414] text-[#D4FF38] border-[#141414]'
                    : 'bg-[#FAF9F6] text-[#141414] border-[#D8D5CD]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="max-w-[1640px] w-full mx-auto px-6 pt-3"
          >
            <div className="px-4 py-2.5 bg-[#141414] text-[#FAF9F6] text-xs flex items-center justify-between border border-[#2E2D2A]">
              <span className="font-mono text-[11px]">{toastMessage}</span>
              <button
                type="button"
                onClick={() => setToastMessage(null)}
                className="text-[#D4FF38] hover:underline ml-4 font-mono text-[11px]"
              >
                Dismiss
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Page */}
      <div className="flex-1 flex flex-col relative z-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={activePage}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="flex-1 flex flex-col"
          >
            {activePage === 'home' && (
              <HomePage
                featuredDesigns={runSummary.featuredFour}
                onNavigate={handleNavigate}
                onSelectInStudio={(id) => {
                  handleSelectCandidate(id);
                  handleNavigate('studio');
                }}
                onExploreGeometry={handleExploreGeometry}
              />
            )}

            {activePage === 'materials' && (
              <MaterialIntelligencePage
                requirements={requirements}
                onApplySubstrate={(substrateId) => {
                  const next = { ...requirements, substrateId };
                  setRequirements(next);
                  handleRunOptimization(next);
                }}
                onNavigate={handleNavigate}
              />
            )}

            {activePage === 'studio' && (
              <DesignStudioPage
                requirements={requirements}
                selectedCandidate={selectedCandidate}
                allCandidates={runSummary.candidates}
                evolutionTimeline={evolutionTimeline}
                hasCustomEdits={Boolean(customOverride)}
                isGenerating={isGenerating}
                onUpdateRequirements={handleUpdateRequirements}
                onGenerate={handleRunOptimization}
                onParamTweak={handleParamTweak}
                onResetParams={handleResetParams}
                onSelectCandidate={handleSelectCandidate}
                onLoadDirectDesign={handleLoadDirectDesign}
                onRestoreEvolutionStep={handleRestoreEvolutionStep}
                onApplyAiProposal={handleApplyAiProposal}
                onSaveDesign={handleSaveDesign}
                onExportMesh={(format, target) =>
                  exportMeshForDesign(selectedCandidate, format, target)
                }
                onExportJson={() => exportJsonForDesign(selectedCandidate)}
                onNotify={notify}
              />
            )}

            {activePage === 'optimization' && (
              <OptimizationLabPage
                runSummary={runSummary}
                history={runHistory}
                selectedCandidate={selectedCandidate}
                onSelectCandidate={handleSelectCandidate}
                onRestoreRun={handleRestoreRun}
                onRunNewOptimization={() => handleRunOptimization()}
                onExportCsv={exportCsvComparison}
                onExportPptx={handleExportPptx}
                onNavigate={handleNavigate}
              />
            )}

            {activePage === 'explainability' && (
              <ExplainableAiPage
                runSummary={runSummary}
                selectedCandidate={selectedCandidate}
                onSelectCandidate={handleSelectCandidate}
              />
            )}

            {activePage === 'gallery' && (
              <DesignGalleryPage
                generatedCandidates={runSummary.candidates}
                savedDesigns={savedDesigns}
                onLoadInStudio={handleLoadInStudio}
                onRemoveSaved={handleRemoveSaved}
                onExportMesh={(design, format) => exportMeshForDesign(design, format, 'panel')}
                onExportJson={exportJsonForDesign}
                onNavigate={handleNavigate}
                onNotify={notify}
              />
            )}

            {activePage === 'research' && (
              <ResearchMethodologyPage onExportPptx={handleExportPptx} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Contemporary Studio Footer */}
      <footer className="relative z-10 bg-[#EFECE6]/92 backdrop-blur-sm border-t border-[#D8D5CD] py-8 px-6">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#5E5C57]">
          <div className="flex items-center gap-2.5">
            <span className="inline-block w-2.5 h-2.5 bg-[#D4FF38] border border-[#141414]" />
            <span className="font-bold text-[#141414] tracking-tight">MYCOFORM AI</span>
            <span>·</span>
            <span>Computational Biomaterial Sculpture &amp; Multi-Objective Acoustic Architecture</span>
          </div>
          <div className="flex flex-wrap items-center gap-6 font-medium text-[#141414]">
            <button type="button" onClick={() => handleNavigate('materials')} className="hover:underline">
              Material Archive
            </button>
            <button type="button" onClick={() => handleNavigate('studio')} className="hover:underline">
              Sculpture Studio
            </button>
            <button type="button" onClick={() => handleNavigate('research')} className="hover:underline">
              Research Monograph
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
