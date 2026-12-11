import React, { useMemo, useState } from 'react';
import { ArrowRight, FileSpreadsheet, Play, Presentation } from 'lucide-react';
import {
  AcousticSpectrumChart,
  ParetoFrontierPlot,
  PcaClusterPlot,
} from '../components/Charts';
import {
  EvaluatedGyroidDesign,
  OptimizationRunSummary,
} from '../engine/types';
import { PageId } from './HomePage';

interface OptimizationLabPageProps {
  runSummary: OptimizationRunSummary;
  history: OptimizationRunSummary[];
  selectedCandidate: EvaluatedGyroidDesign;
  onSelectCandidate: (id: string) => void;
  onRestoreRun: (runId: string) => void;
  onRunNewOptimization: () => void;
  onExportCsv: () => void;
  onExportPptx?: () => void;
  onNavigate: (page: PageId) => void;
}

export const OptimizationLabPage: React.FC<OptimizationLabPageProps> = ({
  runSummary,
  history,
  selectedCandidate,
  onSelectCandidate,
  onRestoreRun,
  onRunNewOptimization,
  onExportCsv,
  onExportPptx,
  onNavigate,
}) => {
  const [hoveredCandidateId, setHoveredCandidateId] = useState<string | null>(null);
  const [compareLeftId, setCompareLeftId] = useState<string>(
    runSummary.featuredFour[0]?.id ?? runSummary.candidates[0]?.id ?? ''
  );
  const [compareRightId, setCompareRightId] = useState<string>(
    runSummary.featuredFour[2]?.id ?? runSummary.candidates[1]?.id ?? ''
  );

  const leftDesign = useMemo(
    () =>
      runSummary.candidates.find((c) => c.id === compareLeftId) ??
      runSummary.featuredFour[0] ??
      runSummary.candidates[0],
    [runSummary, compareLeftId]
  );

  const rightDesign = useMemo(
    () =>
      runSummary.candidates.find((c) => c.id === compareRightId) ??
      runSummary.featuredFour[2] ??
      runSummary.candidates[1] ??
      runSummary.candidates[0],
    [runSummary, compareRightId]
  );

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-10 space-y-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D8D5CD] pb-6">
        <div>
          <div className="font-mono text-xs text-[#5E5C57]">
            NSGA-II Multi-Objective Optimization Salon
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#141414] mt-1">
            Acoustic Absorption vs. Mass Trade-Offs
          </h1>
          <p className="text-sm text-[#363532] mt-2 max-w-2xl">
            Interactive Plotly Pareto frontier and PCA morphological clusters synchronized directly
            with the 3D Sculptor&apos;s Workbench.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRunNewOptimization}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#141414] text-[#D4FF38] hover:bg-[#242321] transition-colors whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            Run New NSGA-II Pass
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-[#FAF9F6] border border-[#141414] text-[#141414] hover:bg-[#EFECE6] transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export CSV
          </button>
          {onExportPptx && (
            <button
              type="button"
              onClick={onExportPptx}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-[#D4FF38] border border-[#141414] text-[#141414] hover:bg-[#c8f529] transition-colors whitespace-nowrap"
            >
              <Presentation className="w-3.5 h-3.5" />
              Download Review PPT
            </button>
          )}
        </div>
      </div>

      {/* 4 Featured Pareto Roles */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border border-[#D8D5CD] divide-y sm:divide-y-0 sm:divide-x divide-[#D8D5CD]">
        {runSummary.featuredFour.map((cand) => {
          const isSel = cand.id === selectedCandidate.id;
          const isHov = cand.id === hoveredCandidateId;
          return (
            <div
              key={cand.id}
              onClick={() => onSelectCandidate(cand.id)}
              onMouseEnter={() => setHoveredCandidateId(cand.id)}
              onMouseLeave={() => setHoveredCandidateId(null)}
              className={`p-5 flex flex-col justify-between cursor-pointer transition-colors ${
                isSel
                  ? 'bg-[#141414] text-[#FAF9F6]'
                  : isHov
                  ? 'bg-[#EFECE6] text-[#141414]'
                  : 'bg-[#FAF9F6] text-[#141414]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span
                    className={`font-mono text-[10px] font-semibold ${
                      isSel ? 'text-[#D4FF38]' : 'text-[#5E5C57]'
                    }`}
                  >
                    {cand.highlightRole}
                  </span>
                  <span className="font-mono text-xs tabular-nums">{cand.name}</span>
                </div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
                  α {cand.avgAbsorption.toFixed(2)} · {cand.massKg.toFixed(2)} kg
                </div>
                <div
                  className={`text-[11px] font-mono mt-1 tabular-nums ${
                    isSel ? 'text-[#9E9B93]' : 'text-[#5E5C57]'
                  }`}
                >
                  Porosity {cand.measured.actualPorosityPct.toFixed(1)}% · ${cand.materialCostUsd.toFixed(2)}
                </div>
                <p
                  className={`text-xs mt-3 leading-relaxed ${
                    isSel ? 'text-[#D6D3CB]' : 'text-[#363532]'
                  }`}
                >
                  {cand.paretoExplanation}
                </p>
              </div>
              <div
                className={`mt-4 pt-3 border-t flex items-center justify-between text-xs ${
                  isSel ? 'border-[#2E2D2A]' : 'border-[#D8D5CD]'
                }`}
              >
                <span className="font-mono text-[11px] tabular-nums">
                  Mfg {cand.manufacturabilityScore}/100
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectCandidate(cand.id);
                    onNavigate('studio');
                  }}
                  className={`font-semibold inline-flex items-center gap-1 ${
                    isSel ? 'text-[#D4FF38]' : 'text-[#141414]'
                  }`}
                >
                  Sculpt in 3D <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* Interactive Plotly Pareto Frontier & PCA Clusters */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="border border-[#E0E0E0] p-5 bg-[#FFFFFF] space-y-3">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F0F0F]">
              Pareto Frontier (Mass vs. Predicted α_avg)
            </h2>
            <p className="text-xs text-[#6E6E6E]">
              Click any node to sync with the PCA plot and Sculpture Studio.
            </p>
          </div>
          <ParetoFrontierPlot
            candidates={runSummary.candidates}
            selectedId={selectedCandidate.id}
            onSelect={onSelectCandidate}
            hoveredId={hoveredCandidateId}
            onHover={setHoveredCandidateId}
          />
        </div>

        <div className="border border-[#E0E0E0] p-5 bg-[#FFFFFF] space-y-3">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F0F0F]">
              PCA Design Space &amp; K-Means Archetypes
            </h2>
            <p className="text-xs text-[#6E6E6E]">
              2D morphological projection of measured geometry descriptors.
            </p>
          </div>
          <PcaClusterPlot
            candidates={runSummary.candidates}
            explainedVariance={runSummary.pcaExplainedVariance}
            selectedId={selectedCandidate.id}
            onSelect={onSelectCandidate}
            hoveredId={hoveredCandidateId}
            onHover={setHoveredCandidateId}
          />
        </div>
      </section>

      {/* Side-by-Side Comparison */}
      {leftDesign && rightDesign && (
        <section className="border border-[#E0E0E0] bg-[#FFFFFF] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E0E0E0] pb-4">
            <div>
              <h2 className="text-base font-bold text-[#0F0F0F]">
                Direct Candidate Trade-Off Comparison
              </h2>
              <p className="text-xs text-[#6E6E6E]">
                Compare any two candidates across frequency response, mass, and pore geometry.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={leftDesign.id}
                onChange={(e) => setCompareLeftId(e.target.value)}
                className="px-2.5 py-1.5 font-mono bg-[#FAFAFA] border border-[#E0E0E0]"
              >
                {runSummary.candidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.highlightRole ?? 'Candidate'})
                  </option>
                ))}
              </select>
              <span className="font-mono text-[#6E6E6E]">vs.</span>
              <select
                value={rightDesign.id}
                onChange={(e) => setCompareRightId(e.target.value)}
                className="px-2.5 py-1.5 font-mono bg-[#FAFAFA] border border-[#E0E0E0]"
              >
                {runSummary.candidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.highlightRole ?? 'Candidate'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7">
              <AcousticSpectrumChart
                design={leftDesign}
                compareDesign={rightDesign}
                roomProfileId={runSummary.requirements.roomProfile}
              />
            </div>
            <div className="lg:col-span-5 overflow-x-auto border border-[#E0E0E0]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F2F2F2] border-b border-[#E0E0E0] text-[#6E6E6E] font-mono text-[10px] uppercase">
                    <th className="py-2 px-3">Metric</th>
                    <th className="py-2 px-2 text-right">{leftDesign.name}</th>
                    <th className="py-2 px-2 text-right">{rightDesign.name}</th>
                    <th className="py-2 px-3 text-right">Delta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBEBEB] font-mono tabular-nums">
                  {[
                    {
                      label: 'α_avg (250–4000 Hz)',
                      a: leftDesign.avgAbsorption,
                      b: rightDesign.avgAbsorption,
                      fmt: (v: number) => v.toFixed(2),
                    },
                    {
                      label: 'Panel Mass (kg)',
                      a: leftDesign.massKg,
                      b: rightDesign.massKg,
                      fmt: (v: number) => v.toFixed(2),
                    },
                    {
                      label: 'Actual Porosity (%)',
                      a: leftDesign.measured.actualPorosityPct,
                      b: rightDesign.measured.actualPorosityPct,
                      fmt: (v: number) => `${v.toFixed(1)}%`,
                    },
                    {
                      label: 'Surface/Volume (mm⁻¹)',
                      a: leftDesign.measured.surfaceToVolumeMm1,
                      b: rightDesign.measured.surfaceToVolumeMm1,
                      fmt: (v: number) => v.toFixed(3),
                    },
                    {
                      label: 'Tortuosity τ',
                      a: leftDesign.measured.geometricTortuosity,
                      b: rightDesign.measured.geometricTortuosity,
                      fmt: (v: number) => v.toFixed(2),
                    },
                    {
                      label: 'Cell Size (mm)',
                      a: leftDesign.params.cellSizeMm,
                      b: rightDesign.params.cellSizeMm,
                      fmt: (v: number) => v.toFixed(1),
                    },
                  ].map((row) => {
                    const diff = row.a - row.b;
                    return (
                      <tr key={row.label}>
                        <td className="py-2 px-3 font-sans text-[#0F0F0F]">{row.label}</td>
                        <td className="py-2 px-2 text-right font-bold">{row.fmt(row.a)}</td>
                        <td className="py-2 px-2 text-right text-[#6E6E6E]">{row.fmt(row.b)}</td>
                        <td className="py-2 px-3 text-right">
                          {diff >= 0 ? '+' : ''}
                          {diff.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Ranked Candidate Matrix */}
      <section className="border border-[#E0E0E0] bg-[#FFFFFF]">
        <div className="px-6 py-4 border-b border-[#E0E0E0] bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F0F0F]">
            Evaluated Candidate Pool ({runSummary.candidates.length} Specimens)
          </h2>
          <span className="font-mono text-xs text-[#6E6E6E] tabular-nums">
            {runSummary.paretoCount} Pareto Optimal · +{runSummary.hypervolumeGainPct}% hypervolume gain
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F2F2F2] border-b border-[#E0E0E0] text-[#6E6E6E] font-mono text-[10px] uppercase">
                <th className="py-2.5 px-4">Design</th>
                <th className="py-2.5 px-3">Role / Archetype</th>
                <th className="py-2.5 px-3 text-right">Cell (mm)</th>
                <th className="py-2.5 px-3 text-right">Porosity</th>
                <th className="py-2.5 px-3 text-right">α_avg</th>
                <th className="py-2.5 px-3 text-right">Mass</th>
                <th className="py-2.5 px-3 text-right">Cost</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {runSummary.candidates.map((c) => {
                const isSel = c.id === selectedCandidate.id;
                return (
                  <tr
                    key={c.id}
                    onClick={() => onSelectCandidate(c.id)}
                    onMouseEnter={() => setHoveredCandidateId(c.id)}
                    onMouseLeave={() => setHoveredCandidateId(null)}
                    className={`cursor-pointer transition-colors ${
                      isSel ? 'bg-[#D4FF38]/35' : 'hover:bg-[#FAFAFA]'
                    }`}
                  >
                    <td className="py-2.5 px-4 font-mono font-bold text-[#0F0F0F]">{c.name}</td>
                    <td className="py-2.5 px-3 text-[#3D3D3D]">
                      {c.highlightRole ?? c.archetypeLabel}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {c.params.cellSizeMm.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {c.measured.actualPorosityPct.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                      {c.avgAbsorption.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {c.massKg.toFixed(2)} kg
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      ${c.materialCostUsd.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px]">
                      {c.isPareto ? 'Pareto Optimal' : 'Explored'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Run History */}
      <section className="border border-[#E0E0E0] bg-[#FFFFFF]">
        <div className="px-6 py-4 border-b border-[#E0E0E0] bg-[#FAFAFA]">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F0F0F]">
            Session Optimization History ({history.length} Passes)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F2F2F2] border-b border-[#E0E0E0] text-[#6E6E6E] font-mono text-[10px] uppercase">
                <th className="py-2.5 px-4">Run ID</th>
                <th className="py-2.5 px-3">Configuration</th>
                <th className="py-2.5 px-3 text-right">Pareto Count</th>
                <th className="py-2.5 px-3 text-right">Best α_avg</th>
                <th className="py-2.5 px-3 text-right">Runtime</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB] font-mono tabular-nums">
              {history.map((run) => {
                const isCurrent = run.runId === runSummary.runId;
                const bestAlpha = Math.max(...run.candidates.map((c) => c.avgAbsorption));
                return (
                  <tr key={run.runId} className={isCurrent ? 'bg-[#D4FF38]/25' : ''}>
                    <td className="py-2.5 px-4 font-bold">{run.runId}</td>
                    <td className="py-2.5 px-3 font-sans">
                      {run.requirements.geometryFamily.toUpperCase()} ·{' '}
                      {run.requirements.targetPorosityPct}% porosity
                    </td>
                    <td className="py-2.5 px-3 text-right">{run.paretoCount}</td>
                    <td className="py-2.5 px-3 text-right font-bold">{bestAlpha.toFixed(2)}</td>
                    <td className="py-2.5 px-3 text-right">{run.runtimeMs} ms</td>
                    <td className="py-2.5 px-4 text-right font-sans">
                      {isCurrent ? (
                        <span className="font-bold">Active</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onRestoreRun(run.runId)}
                          className="font-semibold underline hover:text-[#4E7A27]"
                        >
                          Restore
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
