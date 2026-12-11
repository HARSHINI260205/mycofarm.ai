import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import workbenchImg from '../assets/images/sculpture_workbench_process_1794854412520.jpg';
import { AcousticSpectrumChart } from '../components/Charts';
import { MediaImage } from '../components/MediaImage';
import { evaluateGyroidDesign } from '../engine/acousticsPhysics';
import { SUBSTRATE_PRESETS, getSubstrateById } from '../engine/materials';
import { DesignRequirements, GyroidDesignParameters } from '../engine/types';
import { PageId } from './HomePage';

interface MaterialIntelligencePageProps {
  requirements: DesignRequirements;
  onApplySubstrate: (substrateId: string) => void;
  onNavigate: (page: PageId) => void;
}

const AnimatedAcousticPoreVisualizer: React.FC<{
  porosityPct: number;
  thicknessMm: number;
  cellSizeMm: number;
  airGapMm: number;
  avgAlpha: number;
  tintHex: string;
}> = ({ porosityPct, thicknessMm, cellSizeMm, airGapMm, avgAlpha, tintHex }) => {
  const panelWidthPx = Math.round(90 + ((thicknessMm - 18) / 42) * 120);
  const gapWidthPx = Math.round((airGapMm / 30) * 65);
  const strutGapPx = Math.round(10 + ((porosityPct - 28) / 28) * 14);
  const waveAmp = Math.max(4, Math.round(14 * (1 - avgAlpha * 0.55)));
  const channels = Math.max(3, Math.min(6, Math.round(110 / cellSizeMm)));

  return (
    <div className="bg-[#141414] border border-[#2E2D2A] p-4 text-[#FAF9F6] space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
        <span className="text-[#D4FF38] tracking-wide">
          Acoustic Wave &amp; Tortuous Pore Cross-Section
        </span>
        <span className="text-[#9E9B93] tabular-nums">
          Core: {thicknessMm} mm · Air Plenum: {airGapMm} mm · α_avg: {avgAlpha.toFixed(2)}
        </span>
      </div>

      <svg
        viewBox="0 0 680 165"
        className="w-full h-40 bg-[#1B1A18] border border-[#2E2D2A]"
        aria-label="Live cross-section schematic of sound waves attenuating inside porous mycelium TPMS channels"
      >
        <text x="16" y="20" className="fill-[#9E9B93] font-mono text-[9px]">
          INCIDENT SOUND WAVE
        </text>
        <motion.path
          d={`M 18 82 Q 45 ${82 - 18}, 72 82 T 126 82 T 178 82`}
          fill="none"
          stroke="#D4FF38"
          strokeWidth="1.8"
          strokeDasharray="6 4"
          animate={{ strokeDashoffset: [0, -20] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}
        />

        <g transform="translate(188, 22)">
          <rect
            x="0"
            y="0"
            width={panelWidthPx}
            height="120"
            fill="#1D1C1A"
            stroke="#5E5C57"
            strokeWidth="1"
          />
          {Array.from({ length: channels }).map((_, idx) => {
            const yBase = (idx + 0.5) * (120 / channels);
            const thick = Math.max(4, 15 - strutGapPx * 0.45);
            return (
              <g key={idx}>
                <path
                  d={`M 4 ${yBase - thick * 0.5} C ${panelWidthPx * 0.35} ${
                    yBase - thick - 4
                  }, ${panelWidthPx * 0.65} ${yBase + 6}, ${panelWidthPx - 4} ${
                    yBase - thick * 0.5
                  }`}
                  fill="none"
                  stroke={tintHex}
                  strokeWidth={thick}
                  strokeLinecap="round"
                  strokeOpacity="0.88"
                />
                <motion.circle
                  cy={yBase + 3}
                  r={2.8}
                  fill="#D4FF38"
                  animate={{
                    cx: [6, panelWidthPx - 6],
                    opacity: [0.95, 1 - avgAlpha * 0.72],
                  }}
                  transition={{
                    duration: 2.1 + idx * 0.18,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                />
              </g>
            );
          })}
          <text
            x={panelWidthPx / 2}
            y="134"
            textAnchor="middle"
            className="fill-[#D4FF38] font-mono text-[9px]"
          >
            TPMS CORE ({thicknessMm} mm)
          </text>
        </g>

        <g transform={`translate(${188 + panelWidthPx}, 22)`}>
          {gapWidthPx > 2 && (
            <>
              <rect
                x="0"
                y="0"
                width={gapWidthPx}
                height="120"
                fill="#141414"
                stroke="#7A7770"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <motion.path
                d={`M 6 60 Q ${gapWidthPx * 0.5} ${60 - waveAmp}, ${gapWidthPx - 6} 60`}
                fill="none"
                stroke="#D4FF38"
                strokeWidth="1.4"
                animate={{ opacity: [0.35, 0.9, 0.35] }}
                transition={{ duration: 2, repeat: Infinity }}
              />
              <text
                x={gapWidthPx / 2}
                y="134"
                textAnchor="middle"
                className="fill-[#9E9B93] font-mono text-[9px]"
              >
                PLENUM ({airGapMm} mm)
              </text>
            </>
          )}
          <rect x={gapWidthPx} y="0" width="10" height="120" fill="#5E5C57" />
          <text x={gapWidthPx + 18} y="64" className="fill-[#9E9B93] font-mono text-[9px]">
            RIGID WALL
          </text>
        </g>
      </svg>
    </div>
  );
};

export const MaterialIntelligencePage: React.FC<MaterialIntelligencePageProps> = ({
  requirements,
  onApplySubstrate,
  onNavigate,
}) => {
  const [selectedSubstrateId, setSelectedSubstrateId] = useState(requirements.substrateId);
  const [speciesFilter, setSpeciesFilter] = useState<string>('all');
  const [simPorosityPct, setSimPorosityPct] = useState(40);
  const [simThicknessMm, setSimThicknessMm] = useState(30);
  const [simCellSizeMm, setSimCellSizeMm] = useState(20);
  const [simMoisturePct, setSimMoisturePct] = useState(9.5);
  const [simAirGapMm, setSimAirGapMm] = useState(12);

  const speciesList = useMemo(
    () => Array.from(new Set(SUBSTRATE_PRESETS.map((s) => s.fungalSpecies))),
    []
  );

  const visibleSubstrates = useMemo(
    () =>
      speciesFilter === 'all'
        ? SUBSTRATE_PRESETS
        : SUBSTRATE_PRESETS.filter((s) => s.fungalSpecies === speciesFilter),
    [speciesFilter]
  );

  const substrate = useMemo(
    () => getSubstrateById(selectedSubstrateId),
    [selectedSubstrateId]
  );

  const liveEval = useMemo(() => {
    const req: DesignRequirements = {
      ...requirements,
      substrateId: selectedSubstrateId,
      panelThicknessMm: simThicknessMm,
      targetPorosityPct: simPorosityPct,
    };
    const params: GyroidDesignParameters = {
      geometryFamily: 'gyroid',
      panelLengthMm: 600,
      panelWidthMm: 300,
      panelThicknessMm: simThicknessMm,
      cellSizeMm: simCellSizeMm,
      surfaceOffsetC: 0.0,
      wallThresholdT: 0.48,
      orientationDeg: 15,
      backingThicknessMm: 0,
      airGapMm: simAirGapMm,
      moistureContentPct: simMoisturePct,
    };
    return evaluateGyroidDesign('mat-lab', 'Material Sensitivity Probe', params, req, true);
  }, [
    requirements,
    selectedSubstrateId,
    simPorosityPct,
    simThicknessMm,
    simCellSizeMm,
    simMoisturePct,
    simAirGapMm,
  ]);

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-10 space-y-12">
      {/* Header & Material Specimen Trays */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
          <div>
            <div className="font-mono text-xs text-[#5E5C57]">
              Material Archive · Fungal &amp; Fiber Sculpting Media
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#141414] mt-2 leading-[1.02]">
              Hyphal Matrices &amp; Macro-Porosity Physics
            </h1>
            <p className="text-sm text-[#363532] leading-relaxed mt-3 max-w-2xl">
              Mycelium composites behave as dual-scale porous media: fine fibrous pores inside
              sculpted walls damp high frequencies through viscous shear, while macro-scale TPMS
              channels govern tortuosity and impedance matching across 250–4000 Hz.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSpeciesFilter('all')}
                className={`px-3 py-1 text-[11px] font-mono border ${
                  speciesFilter === 'all'
                    ? 'bg-[#141414] text-[#D4FF38] border-[#141414]'
                    : 'bg-[#FAF9F6] text-[#141414] border-[#D8D5CD]'
                }`}
              >
                All Species ({SUBSTRATE_PRESETS.length})
              </button>
              {speciesList.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setSpeciesFilter(sp)}
                  className={`px-3 py-1 text-[11px] font-mono border ${
                    speciesFilter === sp
                      ? 'bg-[#141414] text-[#D4FF38] border-[#141414]'
                      : 'bg-[#FAF9F6] text-[#141414] border-[#D8D5CD]'
                  }`}
                >
                  {sp}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {visibleSubstrates.map((sp) => {
                const active = sp.id === selectedSubstrateId;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => {
                      setSelectedSubstrateId(sp.id);
                      setSimMoisturePct(sp.defaultMoisturePct);
                    }}
                    className={`p-4 text-left border transition-colors ${
                      active
                        ? 'bg-[#141414] text-[#FAF9F6] border-[#141414]'
                        : 'bg-[#FAF9F6] text-[#141414] border-[#D8D5CD] hover:border-[#141414]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">{sp.name}</span>
                      <span
                        className="w-3.5 h-3.5 border border-[#5E5C57] shrink-0"
                        style={{ backgroundColor: sp.tintHex }}
                      />
                    </div>
                    <div
                      className={`mt-2 font-mono text-[11px] tabular-nums ${
                        active ? 'text-[#D4FF38]' : 'text-[#5E5C57]'
                      }`}
                    >
                      ρ {sp.dryDensityKgM3} kg/m³ · σ {(sp.airflowResistivityPaSM2 / 1000).toFixed(1)} kPa·s/m² · φ{' '}
                      {(sp.intrinsicPorosity * 100).toFixed(0)}%
                    </div>
                    <div
                      className={`mt-1 text-[11px] ${
                        active ? 'text-[#D6D3CB]' : 'text-[#5E5C57]'
                      }`}
                    >
                      {sp.feedstock} · ${sp.substrateCostPerKgUsd.toFixed(2)}/kg
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 border border-[#141414] bg-[#FAF9F6] flex flex-col">
          <div className="h-64 overflow-hidden border-b border-[#D8D5CD]">
            <MediaImage
              src={workbenchImg}
              alt="Freshly cast porous mycelium gyroid sculpture on an oak workbench with calipers and hemp fiber"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-6 space-y-4 flex-1 flex flex-col justify-between bg-[#EFECE6]">
            <div>
              <div className="font-mono text-[11px] text-[#5E5C57]">Active Literature Prior</div>
              <div className="text-base font-bold text-[#141414] mt-1">{substrate.name}</div>
              <p className="text-xs text-[#363532] mt-2 leading-relaxed">{substrate.notes}</p>
            </div>
            <div className="pt-3 border-t border-[#D8D5CD] flex items-center justify-between gap-3">
              <div className="text-[11px] font-mono text-[#5E5C57] truncate">
                {substrate.citations[0]}
              </div>
              <button
                type="button"
                onClick={() => {
                  onApplySubstrate(selectedSubstrateId);
                  onNavigate('studio');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#141414] text-[#D4FF38] hover:bg-[#242321] whitespace-nowrap shrink-0"
              >
                Use in Studio
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Dual-Scale Acoustic Physics Sandbox */}
      <section className="border border-[#D8D5CD] bg-[#FAF9F6] p-6 lg:p-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D8D5CD] pb-4">
          <div>
            <div className="font-mono text-[11px] text-[#5E5C57]">
              Dual-Scale JCA + Transfer Matrix Simulator
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141414] mt-1">
              Porosity &amp; Thickness Sensitivity (250–4000 Hz)
            </h2>
          </div>
          <div className="font-mono text-xs text-[#141414] bg-[#D4FF38] px-3 py-1.5 font-semibold tabular-nums">
            α_avg {liveEval.avgAbsorption.toFixed(2)} · S/V{' '}
            {liveEval.measured.surfaceToVolumeMm1.toFixed(3)} mm⁻¹ · τ{' '}
            {liveEval.measured.geometricTortuosity.toFixed(2)}
          </div>
        </div>

        <AnimatedAcousticPoreVisualizer
          porosityPct={simPorosityPct}
          thicknessMm={simThicknessMm}
          cellSizeMm={simCellSizeMm}
          airGapMm={simAirGapMm}
          avgAlpha={liveEval.avgAbsorption}
          tintHex={substrate.tintHex}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-4 bg-[#FAFAFA] p-5 border border-[#E0E0E0] text-xs">
            <div>
              <div className="flex justify-between mb-1">
                <span className="font-semibold text-[#0F0F0F]">Target Macro-Porosity</span>
                <span className="font-mono tabular-nums font-semibold">{simPorosityPct}%</span>
              </div>
              <input
                type="range"
                min={28}
                max={56}
                step={1}
                value={simPorosityPct}
                onChange={(e) => setSimPorosityPct(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="font-semibold text-[#0F0F0F]">Panel Thickness</span>
                <span className="font-mono tabular-nums font-semibold">{simThicknessMm} mm</span>
              </div>
              <input
                type="range"
                min={18}
                max={60}
                step={2}
                value={simThicknessMm}
                onChange={(e) => setSimThicknessMm(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="font-semibold text-[#0F0F0F]">Gyroid Unit-Cell Size</span>
                <span className="font-mono tabular-nums font-semibold">{simCellSizeMm} mm</span>
              </div>
              <input
                type="range"
                min={12}
                max={34}
                step={1}
                value={simCellSizeMm}
                onChange={(e) => setSimCellSizeMm(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="font-semibold text-[#0F0F0F]">Rear Air Gap Plenum</span>
                <span className="font-mono tabular-nums font-semibold">{simAirGapMm} mm</span>
              </div>
              <input
                type="range"
                min={0}
                max={30}
                step={1}
                value={simAirGapMm}
                onChange={(e) => setSimAirGapMm(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="font-semibold text-[#0F0F0F]">Equilibrium Moisture</span>
                <span className="font-mono tabular-nums font-semibold">
                  {simMoisturePct.toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                min={6}
                max={16}
                step={0.5}
                value={simMoisturePct}
                onChange={(e) => setSimMoisturePct(Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>

          <div className="lg:col-span-8 space-y-4">
            <AcousticSpectrumChart
              design={liveEval}
              roomProfileId={requirements.roomProfile}
            />
            <div className="grid grid-cols-2 sm:grid-cols-4 border border-[#E0E0E0] divide-y sm:divide-y-0 sm:divide-x divide-[#E0E0E0] text-xs font-mono tabular-nums">
              <div className="p-3.5 bg-[#FAFAFA]">
                <div className="text-[10px] uppercase text-[#6E6E6E]">Measured Porosity</div>
                <div className="font-bold text-[#0F0F0F] mt-1">
                  {liveEval.measured.actualPorosityPct.toFixed(1)}%
                </div>
              </div>
              <div className="p-3.5 bg-[#FAFAFA]">
                <div className="text-[10px] uppercase text-[#6E6E6E]">Hydraulic Pore</div>
                <div className="font-bold text-[#0F0F0F] mt-1">
                  {liveEval.measured.avgPoreSizeMm.toFixed(2)} mm
                </div>
              </div>
              <div className="p-3.5 bg-[#FAFAFA]">
                <div className="text-[10px] uppercase text-[#6E6E6E]">Estimated Mass</div>
                <div className="font-bold text-[#0F0F0F] mt-1">
                  {liveEval.massKg.toFixed(2)} kg
                </div>
              </div>
              <div className="p-3.5 bg-[#FAFAFA]">
                <div className="text-[10px] uppercase text-[#6E6E6E]">Min Wall</div>
                <div className="font-bold text-[#0F0F0F] mt-1">
                  {liveEval.measured.minWallThicknessMm.toFixed(2)} mm
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Epistemic Provenance Matrix */}
      <section className="border border-[#E0E0E0] bg-[#FFFFFF]">
        <div className="px-6 py-4 border-b border-[#E0E0E0] bg-[#FAFAFA]">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F0F0F]">
            Data Provenance &amp; Scientific Boundaries
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F2F2F2] border-b border-[#E0E0E0] text-[#6E6E6E] font-mono text-[10px] uppercase">
                <th className="py-3 px-5">Parameter / Metric</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Value / Range</th>
                <th className="py-3 px-5">Basis &amp; Validation Requirement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              <tr>
                <td className="py-3 px-5 font-semibold">Substrate Density &amp; Porosity</td>
                <td className="py-3 px-4 font-mono text-[#0F0F0F]">Published Experimental Data</td>
                <td className="py-3 px-4 font-mono tabular-nums">104–142 kg/m³ · 82–89%</td>
                <td className="py-3 px-5 text-[#6E6E6E]">
                  Elsacker et al. (2019), Walter &amp; Gürsoy (2022), Gezer &amp; Kuştaş (2024), Pelletier et al. (2019).
                </td>
              </tr>
              <tr>
                <td className="py-3 px-5 font-semibold">TPMS Volume, Porosity &amp; Area</td>
                <td className="py-3 px-4 font-mono text-[#0F0F0F]">Measured Computational Geometry</td>
                <td className="py-3 px-4 font-mono tabular-nums">
                  {liveEval.measured.actualPorosityPct.toFixed(1)}% · {liveEval.measured.solidVolumeCm3.toFixed(0)} cm³
                </td>
                <td className="py-3 px-5 text-[#6E6E6E]">
                  Directly integrated over the 3D voxel lattice and Marching Tetrahedra triangles.
                </td>
              </tr>
              <tr>
                <td className="py-3 px-5 font-semibold">250–4000 Hz Absorption α(f)</td>
                <td className="py-3 px-4 font-mono text-[#6E6E6E]">Simulated Data (JCA+TMM)</td>
                <td className="py-3 px-4 font-mono tabular-nums">
                  α_avg = {liveEval.avgAbsorption.toFixed(2)}
                </td>
                <td className="py-3 px-5 text-[#6E6E6E]">
                  Equivalent-fluid acoustic computation; physical ISO 10534-2 impedance-tube testing required for certification.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
