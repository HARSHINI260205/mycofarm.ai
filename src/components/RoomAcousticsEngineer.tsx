import React, { useMemo, useState } from 'react';
import { CheckCircle2, Leaf, Sparkles } from 'lucide-react';
import { getSubstrateById } from '../engine/materials';
import {
  BaseSurfaceFinishId,
  ROOM_SURFACE_FINISHES,
  ROOM_TEMPLATES,
  RoomTemplateId,
  simulateRoomAcousticsAndRecipe,
} from '../engine/roomAcoustics';
import { EvaluatedGyroidDesign } from '../engine/types';

interface RoomAcousticsEngineerProps {
  design: EvaluatedGyroidDesign;
}

export const RoomAcousticsEngineer: React.FC<RoomAcousticsEngineerProps> = ({
  design,
}) => {
  const [templateId, setTemplateId] = useState<RoomTemplateId>('conference_room');
  const [lengthM, setLengthM] = useState<number>(5.5);
  const [widthM, setWidthM] = useState<number>(4.2);
  const [heightM, setHeightM] = useState<number>(2.9);
  const [finishId, setFinishId] = useState<BaseSurfaceFinishId>('gypsum_wood');
  const [panelCount, setPanelCount] = useState<number>(28);
  const [recipeScope, setRecipeScope] = useState<'batch' | 'single'>('batch');
  const [hoveredFreq, setHoveredFreq] = useState<number | null>(null);

  const activeTemplate = useMemo(
    () => ROOM_TEMPLATES.find((t) => t.id === templateId) ?? ROOM_TEMPLATES[0],
    [templateId]
  );

  const targetMidRt60 = useMemo(
    () =>
      +((activeTemplate.targetRt60Sec[0] + activeTemplate.targetRt60Sec[1]) / 2).toFixed(
        2
      ),
    [activeTemplate]
  );

  const sim = useMemo(
    () =>
      simulateRoomAcousticsAndRecipe(design, {
        lengthM,
        widthM,
        heightM,
        finishId,
        panelCount,
        targetMidRt60Sec: targetMidRt60,
      }),
    [design, lengthM, widthM, heightM, finishId, panelCount, targetMidRt60]
  );

  const substrate = getSubstrateById(design.substrateId);
  const inTargetBand =
    sim.treatedMidRt60 >= activeTemplate.targetRt60Sec[0] &&
    sim.treatedMidRt60 <= activeTemplate.targetRt60Sec[1]
      ? true
      : sim.treatedMidRt60 <= activeTemplate.targetRt60Sec[1];

  const handleSelectTemplate = (id: RoomTemplateId) => {
    const tpl = ROOM_TEMPLATES.find((t) => t.id === id);
    if (!tpl) return;
    setTemplateId(id);
    setLengthM(tpl.lengthM);
    setWidthM(tpl.widthM);
    setHeightM(tpl.heightM);
    setFinishId(tpl.defaultFinish);
  };

  // Chart scaling for 6 octave bands
  const maxRt60Chart = useMemo(() => {
    const peak = Math.max(
      1.2,
      ...sim.bandRows.map((r) => Math.max(r.untreatedSec, r.flatSlabSec, r.treatedSec))
    );
    return Math.min(4.2, Math.ceil(peak * 2) / 2);
  }, [sim.bandRows]);

  const activeRecipe =
    recipeScope === 'single' ? sim.recipe.perPanel : sim.recipe.batchTotal;

  return (
    <div className="space-y-5">
      {/* Intro & Controls Bar */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D8D5CD] pb-4">
        <div>
          <h3 className="text-sm font-bold text-[#141414]">
            Architectural Room Reverberation (RT₆₀) &amp; Bio-Casting Recipe
          </h3>
          <p className="text-xs text-[#5E5C57] mt-0.5 max-w-2xl">
            Applies Norris–Eyring / Sabine room acoustics using your active sculpture&apos;s
            simulated 250–4000 Hz absorption curve, then scales wet-mix feedstock quantities for
            casting.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPanelCount(sim.recommendedPanelsForTarget)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#141414] text-[#D4FF38] hover:bg-[#242321] transition-colors whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Auto-Size ({sim.recommendedPanelsForTarget} Panels for ≤{targetMidRt60}s)
        </button>
      </div>

      {/* Room Inputs Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-[#F5F4F0] border border-[#D8D5CD] p-4">
        <div className="lg:col-span-5 space-y-3">
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5E5C57] mb-1">
              Room Typology Preset
            </label>
            <select
              value={templateId}
              onChange={(e) => handleSelectTemplate(e.target.value as RoomTemplateId)}
              className="w-full px-2.5 py-1.5 text-xs bg-[#FAF9F6] border border-[#D8D5CD] text-[#141414]"
            >
              {ROOM_TEMPLATES.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[#5E5C57] mt-1">{activeTemplate.notes}</p>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5E5C57] mb-1">
              Existing Wall &amp; Ceiling Finish
            </label>
            <select
              value={finishId}
              onChange={(e) => setFinishId(e.target.value as BaseSurfaceFinishId)}
              className="w-full px-2.5 py-1.5 text-xs bg-[#FAF9F6] border border-[#D8D5CD] text-[#141414]"
            >
              {ROOM_SURFACE_FINISHES.map((fin) => (
                <option key={fin.id} value={fin.id}>
                  {fin.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[#363532]">Room Length</span>
              <span className="font-mono font-semibold tabular-nums">{lengthM.toFixed(1)} m</span>
            </div>
            <input
              type="range"
              min={2.5}
              max={15}
              step={0.1}
              value={lengthM}
              onChange={(e) => setLengthM(Number(e.target.value))}
              className="w-full"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[#363532]">Room Width</span>
              <span className="font-mono font-semibold tabular-nums">{widthM.toFixed(1)} m</span>
            </div>
            <input
              type="range"
              min={2.5}
              max={12}
              step={0.1}
              value={widthM}
              onChange={(e) => setWidthM(Number(e.target.value))}
              className="w-full"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[#363532]">Ceiling Height</span>
              <span className="font-mono font-semibold tabular-nums">{heightM.toFixed(1)} m</span>
            </div>
            <input
              type="range"
              min={2.4}
              max={5.5}
              step={0.1}
              value={heightM}
              onChange={(e) => setHeightM(Number(e.target.value))}
              className="w-full"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[#363532] font-semibold">
                Mounted Mycelium Panels
              </span>
              <span className="font-mono font-bold text-[#141414] tabular-nums">
                {sim.appliedPanelCount} pcs ({sim.coveragePct}% wall/ceil)
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={sim.maxPanelsFit}
              step={1}
              value={sim.appliedPanelCount}
              onChange={(e) => setPanelCount(Number(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between font-mono text-[10px] text-[#5E5C57] mt-0.5 tabular-nums">
              <span>{sim.totalCoverageAreaM2} m² active face</span>
              <span>Volume {sim.volumeM3} m³</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Architectural Acoustic KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#D8D5CD] divide-y lg:divide-y-0 lg:divide-x divide-[#D8D5CD] bg-[#FAF9F6]">
        <div className="p-3.5">
          <div className="font-mono text-[10px] uppercase text-[#5E5C57]">
            Mid-Band RT₆₀ (500–2k Hz)
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-[#141414] tabular-nums">
              {sim.treatedMidRt60.toFixed(2)}s
            </span>
            <span className="font-mono text-xs text-[#5E5C57] line-through tabular-nums">
              {sim.untreatedMidRt60.toFixed(2)}s
            </span>
          </div>
          <div className="mt-1 flex items-center gap-1 text-[11px] font-mono">
            {inTargetBand ? (
              <span className="inline-flex items-center gap-1 text-[#4A6B26] font-semibold">
                <CheckCircle2 className="w-3 h-3" /> Meets ≤{activeTemplate.targetRt60Sec[1]}s target
              </span>
            ) : (
              <span className="text-[#8A5A19]">
                Target: {activeTemplate.targetRt60Sec[0]}–{activeTemplate.targetRt60Sec[1]}s
              </span>
            )}
          </div>
        </div>

        <div className="p-3.5">
          <div className="font-mono text-[10px] uppercase text-[#5E5C57]">
            Reverb Reduction &amp; Gain
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#141414] tabular-nums">
            -{sim.rt60ReductionPct}%
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#5E5C57] tabular-nums">
            -{sim.splDropDb} dB steady-state echo · Flat: {sim.flatMidRt60.toFixed(2)}s
          </div>
        </div>

        <div className="p-3.5">
          <div className="font-mono text-[10px] uppercase text-[#5E5C57]">
            TPMS vs. Flat Mycelium
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#141414] tabular-nums">
            {sim.flatMidRt60 > sim.treatedMidRt60
              ? `-${(sim.flatMidRt60 - sim.treatedMidRt60).toFixed(2)}s`
              : '+0.00s'}
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#5E5C57] tabular-nums">
            Extra echo cut over flat solid slabs
          </div>
        </div>

        <div className="p-3.5 bg-[#EFECE6]/70">
          <div className="font-mono text-[10px] uppercase text-[#5E5C57] flex items-center gap-1">
            <Leaf className="w-3 h-3 text-[#4A6B26]" />
            CO₂ Delta vs. PU Foam
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#141414] tabular-nums">
            {sim.recipe.batchTotal.co2SavedVsPuFoamKg} kg
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#5E5C57] tabular-nums">
            Est. LCA benchmark vs {sim.recipe.batchTotal.equivalentPuFoamKg} kg PU foam
          </div>
        </div>
      </div>

      {/* Multi-Band RT60 Comparison + Bio-Mix Recipe Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Octave-Band RT60 Chart */}
        <div className="lg:col-span-7 border border-[#D8D5CD] bg-[#FAF9F6] p-4 flex flex-col justify-between space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#141414]">
                Octave-Band Decay Curve (RT₆₀ Seconds)
              </div>
              <div className="text-[11px] text-[#5E5C57]">
                Lower bars mean shorter, clearer acoustic decay across speech frequencies.
              </div>
            </div>
            <div className="flex items-center gap-3 font-mono text-[10px] text-[#5E5C57]">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block w-2.5 h-2.5 bg-[#CFCBC2]" /> Bare Room
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block w-2.5 h-2.5 bg-[#7A7770]" /> Flat Slab
              </span>
              <span className="inline-flex items-center gap-1 text-[#141414] font-semibold">
                <span className="inline-block w-2.5 h-2.5 bg-[#141414] border border-[#D4FF38]" />{' '}
                Sculpted TPMS
              </span>
            </div>
          </div>

          {/* Clean Responsive SVG Column Comparison */}
          <div className="w-full">
            <svg
              viewBox="0 0 600 220"
              className="w-full h-auto border border-[#D8D5CD] bg-[#F5F4F0]"
              role="img"
              aria-label="Room reverberation time RT60 by frequency band"
            >
              {/* Target RT60 band */}
              {(() => {
                const plotTop = 18;
                const plotBottom = 184;
                const plotH = plotBottom - plotTop;
                const yMax = plotBottom - (activeTemplate.targetRt60Sec[1] / maxRt60Chart) * plotH;
                const yMin = plotBottom - (activeTemplate.targetRt60Sec[0] / maxRt60Chart) * plotH;
                return (
                  <g>
                    <rect
                      x={46}
                      y={Math.max(plotTop, yMax)}
                      width={538}
                      height={Math.max(4, yMin - yMax)}
                      fill="#D4FF38"
                      fillOpacity={0.22}
                    />
                    <text
                      x={578}
                      y={Math.max(plotTop + 10, yMax - 3)}
                      textAnchor="end"
                      fontSize="9"
                      fill="#4A6B26"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      Target {activeTemplate.targetRt60Sec[0]}–{activeTemplate.targetRt60Sec[1]}s
                    </text>
                  </g>
                );
              })()}

              {/* Horizontal grid lines */}
              {[0.25, 0.5, 0.75, 1].map((frac) => {
                const y = 184 - frac * (184 - 18);
                const labelVal = (frac * maxRt60Chart).toFixed(1);
                return (
                  <g key={frac}>
                    <line
                      x1={46}
                      y1={y}
                      x2={584}
                      y2={y}
                      stroke="#D8D5CD"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={40}
                      y={y + 3}
                      textAnchor="end"
                      fontSize="9"
                      fill="#5E5C57"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {labelVal}s
                    </text>
                  </g>
                );
              })}

              {/* 6 Octave Groups */}
              {sim.bandRows.map((row, idx) => {
                const groupWidth = 528 / 6;
                const gx = 54 + idx * groupWidth;
                const plotH = 184 - 18;
                const barW = 16;
                const toH = (sec: number) => Math.max(3, (sec / maxRt60Chart) * plotH);
                const hUntreated = toH(row.untreatedSec);
                const hFlat = toH(row.flatSlabSec);
                const hTreated = toH(row.treatedSec);
                const isHov = hoveredFreq === row.freqHz;

                return (
                  <g
                    key={row.freqHz}
                    onMouseEnter={() => setHoveredFreq(row.freqHz)}
                    onMouseLeave={() => setHoveredFreq(null)}
                    className="cursor-pointer"
                  >
                    {isHov && (
                      <rect
                        x={gx + 4}
                        y={16}
                        width={68}
                        height={170}
                        fill="#141414"
                        fillOpacity={0.045}
                      />
                    )}
                    {/* Untreated */}
                    <rect
                      x={gx + 10}
                      y={184 - hUntreated}
                      width={barW}
                      height={hUntreated}
                      fill="#CFCBC2"
                    />
                    {/* Flat Slab */}
                    <rect
                      x={gx + 29}
                      y={184 - hFlat}
                      width={barW}
                      height={hFlat}
                      fill="#7A7770"
                    />
                    {/* Treated TPMS */}
                    <rect
                      x={gx + 48}
                      y={184 - hTreated}
                      width={barW}
                      height={hTreated}
                      fill="#141414"
                      stroke={isHov ? '#D4FF38' : 'none'}
                      strokeWidth={1.5}
                    />
                    <text
                      x={gx + 56}
                      y={184 - hTreated - 4}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="700"
                      fill="#141414"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {row.treatedSec.toFixed(2)}
                    </text>
                    <text
                      x={gx + 38}
                      y={202}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#141414"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {row.freqHz} Hz
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="font-mono text-[11px] text-[#5E5C57] flex flex-wrap items-center justify-between gap-2">
            <span>
              {hoveredFreq
                ? (() => {
                    const row = sim.bandRows.find((r) => r.freqHz === hoveredFreq);
                    return row
                      ? `${row.freqHz} Hz: Bare ${row.untreatedSec}s → Flat ${row.flatSlabSec}s → Sculpted ${row.treatedSec}s (α=${row.panelAlpha})`
                      : '';
                  })()
                : 'Hover any frequency column to inspect exact RT₆₀ values by band.'}
            </span>
            <span className="tabular-nums">
              {design.params.panelLengthMm}×{design.params.panelWidthMm} mm/panel
            </span>
          </div>
        </div>

        {/* Right: Wet-Mix Bio-Fabrication Recipe */}
        <div className="lg:col-span-5 border border-[#D8D5CD] bg-[#F5F4F0] p-4 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#141414]">
                  Mycelium Wet-Mix Casting Recipe
                </div>
                <div className="text-[11px] text-[#5E5C57]">
                  {substrate.name}
                </div>
              </div>
              <div className="flex border border-[#D8D5CD] bg-[#FAF9F6] text-[10px] font-mono">
                <button
                  type="button"
                  onClick={() => setRecipeScope('single')}
                  className={`px-2 py-1 transition-colors ${
                    recipeScope === 'single'
                      ? 'bg-[#141414] text-[#D4FF38]'
                      : 'text-[#5E5C57] hover:text-[#141414]'
                  }`}
                >
                  1 Panel
                </button>
                <button
                  type="button"
                  onClick={() => setRecipeScope('batch')}
                  className={`px-2 py-1 transition-colors ${
                    recipeScope === 'batch'
                      ? 'bg-[#141414] text-[#D4FF38]'
                      : 'text-[#5E5C57] hover:text-[#141414]'
                  }`}
                >
                  {sim.appliedPanelCount} Panels
                </button>
              </div>
            </div>

            <div className="border border-[#D8D5CD] bg-[#FAF9F6] divide-y divide-[#EBE9E2] text-xs">
              <div className="px-3 py-2 flex items-center justify-between">
                <span className="text-[#363532]">Dry Lignocellulosic Feedstock</span>
                <span className="font-mono font-bold tabular-nums">
                  {activeRecipe.drySubstrateKg} kg
                </span>
              </div>
              <div className="px-3 py-2 flex items-center justify-between">
                <span className="text-[#363532]">Hydration Water (~62% wet-pack)</span>
                <span className="font-mono font-bold tabular-nums">
                  {activeRecipe.hydrationWaterKg} L
                </span>
              </div>
              <div className="px-3 py-2 flex items-center justify-between">
                <span className="text-[#363532]">Colonized Grain Spawn (12%)</span>
                <span className="font-mono font-bold tabular-nums">
                  {activeRecipe.myceliumSpawnKg} kg
                </span>
              </div>
              <div className="px-3 py-2 flex items-center justify-between bg-[#EFECE6]/60">
                <span className="font-semibold text-[#141414]">Total Wet Mold Pack</span>
                <span className="font-mono font-bold tabular-nums text-[#141414]">
                  {activeRecipe.wetPackMassKg} kg
                </span>
              </div>
              <div className="px-3 py-2 flex items-center justify-between">
                <span className="text-[#363532]">Oven-Dried Acoustic Mass</span>
                <span className="font-mono font-bold tabular-nums">
                  {activeRecipe.finishedMassKg} kg
                </span>
              </div>
              <div className="px-3 py-2 flex items-center justify-between">
                <span className="text-[#363532]">Estimated Substrate Cost</span>
                <span className="font-mono font-bold tabular-nums">
                  ${activeRecipe.substrateCostUsd.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          <div className="p-3 border border-[#D8D5CD] bg-[#FAF9F6] text-[11px] text-[#5E5C57] space-y-1">
            <div className="font-mono text-[#141414] font-semibold">
              Incubation &amp; Cure Window: {sim.recipe.growthWindowDays}
            </div>
            <p className="leading-relaxed">
              Pack hydrated mix into exported 2-part TPMS mold at 24°C (5–7d growth), demold, then
              dry at 70°C to halt fruiting and lock {design.params.moistureContentPct}% equilibrium
              moisture. Carbon savings are literature-based LCA benchmarks.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
