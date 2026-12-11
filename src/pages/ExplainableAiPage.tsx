import React, { useState } from 'react';
import {
  GlobalFeatureImportanceChart,
  PredictedVsReferenceChart,
  ShapWaterfallChart,
} from '../components/Charts';
import {
  EvaluatedGyroidDesign,
  OptimizationRunSummary,
} from '../engine/types';
import { getBackendStatus } from '../services/apiClient';

interface ExplainableAiPageProps {
  runSummary: OptimizationRunSummary;
  selectedCandidate: EvaluatedGyroidDesign;
  onSelectCandidate: (id: string) => void;
}

const MECHANISM_GUIDES = [
  {
    key: 'sv',
    keywords: ['surface', 's/v', 'cell'],
    title: 'Surface-to-Volume Ratio (S/V)',
    body: 'Smaller TPMS unit cells increase internal wall surface per unit solid volume, intensifying viscous boundary-layer shear across 500–2500 Hz.',
  },
  {
    key: 'tortuosity',
    keywords: ['tortuosity', 'offset', 'orientation'],
    title: '3D Void-Path Tortuosity (τ)',
    body: 'Adjusting level-set offset c and lattice orientation elongates acoustic wave propagation paths inside compact 30 mm panels.',
  },
  {
    key: 'plenum',
    keywords: ['air', 'gap', 'porosity', 'thickness', 'backing'],
    title: 'Rear Air Gap & Porosity Balance',
    body: 'A 10–25 mm rear plenum aligns particle velocity maxima inside the porous mycelium core while preserving acoustic impedance matching.',
  },
];

export const ExplainableAiPage: React.FC<ExplainableAiPageProps> = ({
  runSummary,
  selectedCandidate,
  onSelectCandidate,
}) => {
  const backend = getBackendStatus();
  const activeModel = runSummary.benchmarks.find((b) => b.isSelected) ?? runSummary.benchmarks[0];
  const [activeFeature, setActiveFeature] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const isGuideActive = (keywords: string[]) => {
    if (!activeFeature) return false;
    const lower = activeFeature.toLowerCase();
    return keywords.some((k) => lower.includes(k));
  };

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-10 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D8D5CD] pb-6">
        <div>
          <div className="font-mono text-xs text-[#5E5C57]">
            Explainable AI · Glass-Box Interpretability
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#141414] mt-1">
            Surrogate Benchmarks &amp; SHAP Attributions
          </h1>
          <p className="text-sm text-[#363532] mt-2 max-w-3xl">
            Every surrogate prediction is benchmarked on specimen-grouped hold-out splits against
            JCA+TMM simulation targets and interpreted using Monte Carlo Shapley values over
            measured geometric properties.
          </p>
        </div>

        <div className="px-4 py-3 border border-[#141414] bg-[#FAF9F6] text-xs">
          <div className="font-bold text-[#141414]">
            {backend.executionMode === 'fastapi-backend'
              ? 'Python FastAPI Connected'
              : 'In-Browser JS Surrogate (FastAPI Ready)'}
          </div>
          <div className="font-mono text-[11px] text-[#5E5C57] mt-0.5 tabular-nums">
            {activeModel.modelName} · {runSummary.datasetSize} simulated samples
          </div>
        </div>
      </div>

      {/* Epistemic Boundary Banner */}
      <div className="p-4 bg-[#141414] text-[#FAF9F6] text-xs leading-relaxed border border-[#2E2D2A]">
        <strong className="text-[#D4FF38]">Simulation Boundary:</strong> All MAE, RMSE, and R²
        scores measure how accurately the ML surrogate approximates the dual-scale JCA+TMM physics
        simulator on {runSummary.datasetSize} geometry-first synthetic samples—they are not claims of
        physical impedance-tube laboratory certification.
      </div>

      {/* Surrogate Benchmark Table */}
      <section className="border border-[#E0E0E0] bg-[#FFFFFF]">
        <div className="px-6 py-4 border-b border-[#E0E0E0] bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F0F0F]">
              Surrogate Benchmark (Specimen-Grouped 80/20 + 5-Fold CV)
            </h2>
            <p className="text-xs text-[#6E6E6E]">
              Trained on measured porosity, tortuosity, S/V ratio, pore diameter, and TPMS geometry.
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums">
            {runSummary.runId} · {runSummary.runtimeMs} ms
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F2F2F2] border-b border-[#E0E0E0] text-[#6E6E6E] font-mono text-[10px] uppercase">
                <th className="py-2.5 px-4">Model</th>
                <th className="py-2.5 px-3">Purpose</th>
                <th className="py-2.5 px-3 text-right">Hold-Out R²</th>
                <th className="py-2.5 px-3 text-right">5-Fold CV R²</th>
                <th className="py-2.5 px-3 text-right">RMSE</th>
                <th className="py-2.5 px-3 text-right">MAE</th>
                <th className="py-2.5 px-3 text-right">ms / 1k</th>
                <th className="py-2.5 px-4">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {runSummary.benchmarks.map((bm) => (
                <tr key={bm.modelName} className={bm.isSelected ? 'bg-[#D4FF38]/25' : ''}>
                  <td className="py-2.5 px-4 font-bold">{bm.modelName}</td>
                  <td className="py-2.5 px-3 text-[#6E6E6E]">{bm.purpose}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                    {bm.testR2.toFixed(3)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {bm.cvR2Mean.toFixed(3)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {bm.testRmse.toFixed(4)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {bm.testMae.toFixed(4)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {bm.inferenceMsPer1k.toFixed(2)} ms
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[11px] font-semibold">
                    {bm.isSelected ? 'Selected Surrogate' : 'Baseline'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Global Feature Importance + Parity Scatter (Plotly.js) */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="border border-[#E0E0E0] bg-[#FFFFFF] p-6 space-y-4">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F0F0F]">
              Global Feature Importance (Mean |SHAP|)
            </h2>
            <p className="text-xs text-[#6E6E6E] mt-0.5">
              Mean absolute Shapley contribution across all evaluated TPMS designs.
            </p>
          </div>
          <GlobalFeatureImportanceChart
            items={runSummary.globalFeatureImportance}
            activeFeature={activeFeature}
            onHoverFeature={setActiveFeature}
          />
        </div>

        <div className="border border-[#E0E0E0] bg-[#FFFFFF] p-6 space-y-4">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F0F0F]">
              Predicted vs. JCA+TMM Parity
            </h2>
            <p className="text-xs text-[#6E6E6E] mt-0.5">
              Click any point to inspect its local Shapley attribution breakdown below.
            </p>
          </div>
          <PredictedVsReferenceChart
            candidates={runSummary.candidates}
            selectedId={selectedCandidate.id}
            onSelect={onSelectCandidate}
            hoveredId={hoveredId}
            onHover={setHoveredId}
          />
        </div>
      </section>

      {/* Local SHAP Waterfall + Mechanism Notes */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 border border-[#E0E0E0] bg-[#FFFFFF] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F0F0F]">
                Local SHAP Attribution — {selectedCandidate.name}
              </h2>
              <p className="text-xs text-[#6E6E6E] font-mono tabular-nums mt-0.5">
                Surrogate α̂ = {selectedCandidate.mlPredictedAvgAlpha.toFixed(3)} · JCA+TMM α ={' '}
                {selectedCandidate.avgAbsorption.toFixed(3)}
              </p>
            </div>
            <select
              value={selectedCandidate.id}
              onChange={(e) => onSelectCandidate(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-mono bg-[#FAFAFA] border border-[#E0E0E0]"
            >
              {runSummary.candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.highlightRole ? `(${c.highlightRole})` : ''}
                </option>
              ))}
            </select>
          </div>

          <ShapWaterfallChart
            baseValue={selectedCandidate.shapBaseValue}
            attributions={selectedCandidate.shapAttributions}
            activeFeature={activeFeature}
            onHoverFeature={setActiveFeature}
          />
        </div>

        <div className="xl:col-span-5 border border-[#E0E0E0] bg-[#FAFAFA] p-6 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F0F0F]">
            Physical Acoustic Mechanisms
          </h2>
          <div className="space-y-3 text-xs leading-relaxed">
            {MECHANISM_GUIDES.map((guide) => {
              const lit = isGuideActive(guide.keywords);
              return (
                <div
                  key={guide.key}
                  className={`p-4 border transition-colors ${
                    lit
                      ? 'bg-[#D4FF38]/30 border-[#0F0F0F]'
                      : 'bg-[#FFFFFF] border-[#E0E0E0]'
                  }`}
                >
                  <div className="font-bold text-[#0F0F0F]">{guide.title}</div>
                  <p className="mt-1 text-[#3D3D3D]">{guide.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Training Dataset Sample */}
      <section className="border border-[#E0E0E0] bg-[#FFFFFF]">
        <div className="px-6 py-4 border-b border-[#E0E0E0] bg-[#FAFAFA]">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F0F0F]">
            Latin-Hypercube Dataset Sample ({runSummary.datasetSize} Simulated Records)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F2F2F2] border-b border-[#E0E0E0] text-[#6E6E6E] font-mono text-[10px] uppercase">
                <th className="py-2 px-4">ID</th>
                <th className="py-2 px-3">Source</th>
                <th className="py-2 px-3">Family</th>
                <th className="py-2 px-3 text-right">Porosity</th>
                <th className="py-2 px-3 text-right">Cell (mm)</th>
                <th className="py-2 px-3 text-right">τ</th>
                <th className="py-2 px-3 text-right">S/V</th>
                <th className="py-2 px-3 text-right">α_avg (Sim)</th>
                <th className="py-2 px-4 text-right">Mass</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB] font-mono tabular-nums">
              {runSummary.datasetPreview.map((rec) => (
                <tr key={rec.id} className="hover:bg-[#FAFAFA]">
                  <td className="py-2 px-4 font-bold">{rec.id}</td>
                  <td className="py-2 px-3 font-sans text-[#6E6E6E]">{rec.source}</td>
                  <td className="py-2 px-3">{rec.geometryFamily.replace('_', '-')}</td>
                  <td className="py-2 px-3 text-right">{rec.actualPorosityPct.toFixed(1)}%</td>
                  <td className="py-2 px-3 text-right">{rec.cellSizeMm.toFixed(1)}</td>
                  <td className="py-2 px-3 text-right">{rec.geometricTortuosity.toFixed(2)}</td>
                  <td className="py-2 px-3 text-right">{rec.surfaceToVolumeMm1.toFixed(3)}</td>
                  <td className="py-2 px-3 text-right font-bold">
                    {rec.avgAbsorption250_4000.toFixed(3)}
                  </td>
                  <td className="py-2 px-4 text-right">{rec.massKg.toFixed(2)} kg</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
