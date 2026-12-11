import React from 'react';
import { Presentation } from 'lucide-react';
import workbenchImg from '../assets/images/sculpture_workbench_process_1794854412520.jpg';
import { MediaImage } from '../components/MediaImage';

interface ResearchMethodologyPageProps {
  onExportPptx?: () => void;
}

export const ResearchMethodologyPage: React.FC<ResearchMethodologyPageProps> = ({
  onExportPptx,
}) => {
  return (
    <div className="max-w-[1200px] mx-auto px-6 py-10 space-y-12">
      {/* Editorial Monograph Hero */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-3">
            <div className="font-mono text-xs text-[#5E5C57]">
              Research Monograph · MCA Interdisciplinary Thesis Framework
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#141414] max-w-4xl leading-[1.04]">
              AI-Driven Generative Design and Multi-Objective Optimization of Mycelium-Based
              Architectural Components
            </h1>
            <p className="text-sm text-[#363532] leading-relaxed max-w-3xl">
              Methodological foundation uniting implicit TPMS geometry synthesis, geometry-first
              voxel measurement, dual-scale JCA+TMM acoustics, surrogate regression, NSGA-II
              optimization, SHAP interpretability, and experimental validation boundaries.
            </p>
          </div>
          {onExportPptx && (
            <button
              type="button"
              onClick={onExportPptx}
              className="inline-flex items-center gap-2 px-5 py-3 text-xs font-semibold bg-[#141414] text-[#D4FF38] hover:bg-[#242321] transition-colors whitespace-nowrap shrink-0"
            >
              <Presentation className="w-4 h-4" />
              Download Review PPT (.PPTX)
            </button>
          )}
        </div>

        <div className="border border-[#141414] bg-[#FAF9F6]">
          <div className="h-72 sm:h-80 overflow-hidden">
            <MediaImage
              src={workbenchImg}
              alt="Freshly cast porous mycelium gyroid sculpture beside a timber mold collar and calipers on an oak studio workbench"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="px-5 py-3 bg-[#141414] text-[#FAF9F6] font-mono text-[11px] flex flex-wrap items-center justify-between gap-2">
            <span className="text-[#D4FF38]">
              Fig. 01 · Reusable Perimeter Mold Assembly &amp; Studio Fabrication
            </span>
            <span>Trametes versicolor + Lignocellulosic Hurds</span>
          </div>
        </div>
      </section>

      {/* Abstract & Problem Statement */}
      <section className="grid grid-cols-1 lg:grid-cols-2 border border-[#D8D5CD] divide-y lg:divide-y-0 lg:divide-x divide-[#D8D5CD]">
        <div className="p-6 space-y-3 bg-[#FAF9F6]">
          <h2 className="text-sm font-bold tracking-wide text-[#141414]">
            01. Research Abstract
          </h2>
          <p className="text-sm text-[#363532] leading-relaxed">
            Mycelium-bound lignocellulosic composites offer a biodegradable alternative to
            petrochemical acoustic foams, yet flat molded slabs exhibit limited broadband sound
            absorption at 30 mm thickness. MYCOFORM AI unites parameterized Triply Periodic Minimal
            Surface (TPMS) synthesis, 3D volumetric property measurement, dual-scale JCA acoustics,
            ML surrogate regression, NSGA-II optimization, and SHAP explainability inside one studio.
          </p>
        </div>

        <div className="p-6 space-y-3 bg-[#EFECE6]">
          <h2 className="text-sm font-bold tracking-wide text-[#141414]">
            02. Geometry-First Engineering Principle
          </h2>
          <p className="text-sm text-[#363532] leading-relaxed">
            Rather than assigning heuristic scores to decorative meshes, MYCOFORM generates the
            closed 3D TPMS solid first, verifies structural connectedness and wall thickness (≥ 2.8
            mm), measures actual porosity, S/V ratio, hydraulic pore size, and void tortuosity, and
            feeds those physical measurements into acoustic and surrogate estimators.
          </p>
        </div>
      </section>

      {/* System Architecture Visual Diagram */}
      <section className="border border-[#141414] bg-[#141414] text-[#FAF9F6] p-6 lg:p-8 space-y-6">
        <div>
          <div className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#D4FF38]">
            System Architecture &amp; ML Pipeline
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
            Interactive Studio × Web Worker × Express/Gemini + FastAPI Bridge
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 border border-[#2C2C2C] bg-[#161616] space-y-2">
            <div className="font-mono text-[#D4FF38] font-bold">
              01 · R3F 3D Studio &amp; Plotly.js
            </div>
            <p className="text-[#D4D4D4] leading-relaxed">
              React 19 + React Three Fiber viewport with progressive drag/studio Marching Tetrahedra
              meshes, cross-section clipping plane, material appearance preview, interactive Plotly
              Pareto &amp; SHAP charts, and local STL/OBJ exports.
            </p>
          </div>
          <div className="p-4 border border-[#2C2C2C] bg-[#161616] space-y-2">
            <div className="font-mono text-[#D4FF38] font-bold">
              02 · Web Worker Geometry &amp; JCA
            </div>
            <p className="text-[#D4D4D4] leading-relaxed">
              Off-thread Web Worker handles volumetric porosity bisection, 6-connected component
              flood-fill, 3D BFS tortuosity percolation, watertight mesh extraction, and dual-scale
              JCA+TMM acoustic transfer matrices.
            </p>
          </div>
          <div className="p-4 border border-[#2C2C2C] bg-[#161616] space-y-2">
            <div className="font-mono text-[#D4FF38] font-bold">
              03 · NSGA-II, SHAP &amp; AI Assistant
            </div>
            <p className="text-[#D4D4D4] leading-relaxed">
              Specimen-grouped XGBoost/RF/SVR benchmarking, NSGA-II Pareto frontier sorting, PCA +
              K-Means clustering, Monte Carlo Shapley attributions, and Express `/api/ai-assistant`
              natural-language parameter proposals with user confirmation.
            </p>
          </div>
        </div>
      </section>

      {/* Epistemic Distinction Table */}
      <section className="border border-[#E0E0E0] bg-[#FFFFFF]">
        <div className="px-6 py-4 border-b border-[#E0E0E0] bg-[#FAFAFA]">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F0F0F]">
            03. Validation Boundaries
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F2F2F2] border-b border-[#E0E0E0] text-[#6E6E6E] font-mono text-[10px] uppercase">
                <th className="py-3 px-5">Component</th>
                <th className="py-3 px-4">Epistemic Status</th>
                <th className="py-3 px-5">Evidence &amp; Limitations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              <tr>
                <td className="py-3 px-5 font-semibold">Mycelium Density &amp; Resistivity Priors</td>
                <td className="py-3 px-4 font-mono">Experimentally Validated (Literature)</td>
                <td className="py-3 px-5 text-[#6E6E6E]">
                  Elsacker et al. (2019), Pelletier et al. (2019), Walter &amp; Gürsoy (2022), Gezer &amp; Kuştaş (2024).
                </td>
              </tr>
              <tr>
                <td className="py-3 px-5 font-semibold">TPMS Mesh Porosity &amp; Connectivity</td>
                <td className="py-3 px-4 font-mono">Exact Computational Measurement</td>
                <td className="py-3 px-5 text-[#6E6E6E]">
                  Computed over 3D voxel grids; physical specimens exhibit 5–12% drying shrinkage.
                </td>
              </tr>
              <tr>
                <td className="py-3 px-5 font-semibold">250–4000 Hz Absorption &amp; R²</td>
                <td className="py-3 px-4 font-mono">Simulated Physics &amp; Surrogate</td>
                <td className="py-3 px-5 text-[#6E6E6E]">
                  ISO 10534-2 impedance-tube measurements remain required for physical calibration.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
