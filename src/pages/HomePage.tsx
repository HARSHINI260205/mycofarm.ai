import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Compass, Flame, Layers, SlidersHorizontal } from 'lucide-react';
import studioHeroImg from '../assets/images/studio_atelier_hero_1794854411930.jpg';
import workbenchImg from '../assets/images/sculpture_workbench_process_1794854412520.jpg';
import galleryWallImg from '../assets/images/gallery_installation_wall_1794854412787.jpg';
import { MediaImage } from '../components/MediaImage';
import { evaluateGyroidField } from '../engine/gyroidGenerator';
import { EvaluatedGyroidDesign, GeometryFamily, GyroidDesignParameters } from '../engine/types';

export type PageId =
  | 'home'
  | 'materials'
  | 'studio'
  | 'optimization'
  | 'explainability'
  | 'gallery'
  | 'research';

interface HomePageProps {
  featuredDesigns: EvaluatedGyroidDesign[];
  onNavigate: (page: PageId) => void;
  onSelectInStudio: (designId: string) => void;
  onExploreGeometry: (family: GeometryFamily) => void;
}

const LOOP_STAGES = [
  {
    id: 'generate',
    step: '01',
    title: 'Carve the Implicit Field',
    body: 'Constructs Gyroid, Schwarz-P, or Diamond minimal-surface scalar fields calibrated via 9-step volumetric bisection to lock macro-porosity within ±2 percentage points.',
    formula: 'F(x,y,z) = sin(kx)cos(ky) + sin(ky)cos(kz) + sin(kz)cos(kx) ± t',
    metric: 'Watertight Marching Tetrahedra · Direct Millimeter Scale',
  },
  {
    id: 'evaluate',
    step: '02',
    title: 'Measure Before Predicting',
    body: 'Measures actual solid/void volume, internal surface-to-volume ratio S/V, hydraulic pore diameter, and 3D shortest-path void tortuosity before any acoustic prediction runs.',
    formula: 'τ = L_geodesic / L_panel · d_pore = 4 · φ / (S/V)',
    metric: '1-Component Structural Continuity · Minimum Strut ≥ 2.8 mm',
  },
  {
    id: 'optimize',
    step: '03',
    title: 'NSGA-II Trade-Off Search',
    body: 'Balances 250–4000 Hz JCA+TMM acoustic absorption against panel dry mass, substrate cost, and castability across 120 Latin-Hypercube geometry-first specimens.',
    formula: 'max α_avg(250–4000 Hz) · min Mass(kg) · max Mfg(0–100)',
    metric: 'XGBoost / Random Forest / SVR Benchmark · K-Means Archetypes',
  },
  {
    id: 'explore',
    step: '04',
    title: 'Sculpt & Cast Export',
    body: 'Inspects Monte Carlo Shapley attributions on physical descriptors, tests natural-language critique edits with confirmation, and exports watertight STL/OBJ mold frames.',
    formula: 'φ_i = E[f(x) | S ∪ {i}] − E[f(x) | S]',
    metric: 'Turntable & Section Workbench · Binary STL & OBJ',
  },
] as const;

export const HomePage: React.FC<HomePageProps> = ({
  featuredDesigns,
  onNavigate,
  onSelectInStudio,
  onExploreGeometry,
}) => {
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [labFamily, setLabFamily] = useState<GeometryFamily>('gyroid');
  const [labSliceMm, setLabSliceMm] = useState(14);
  const [labCellMm, setLabCellMm] = useState(20);
  const [labOffsetC, setLabOffsetC] = useState(0);
  const [lighterLit, setLighterLit] = useState(true);

  const activeStage = LOOP_STAGES[activeStageIdx];
  const heroCandidate = featuredDesigns[featuredDesigns.length - 1] ?? featuredDesigns[0];

  const sectionPreview = useMemo(() => {
    const cols = 30;
    const rows = 15;
    const tThresh = 0.48;
    const params: GyroidDesignParameters = {
      geometryFamily: labFamily,
      panelLengthMm: 180,
      panelWidthMm: 90,
      panelThicknessMm: 30,
      cellSizeMm: labCellMm,
      surfaceOffsetC: labOffsetC,
      wallThresholdT: tThresh,
      orientationDeg: 15,
      backingThicknessMm: 0,
      airGapMm: 10,
      moistureContentPct: 10,
    };

    const voxels: { x: number; y: number; solid: boolean; intensity: number }[] = [];
    let voidCount = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const xMm = ((c + 0.5) / cols) * 180;
        const yMm = ((r + 0.5) / rows) * 90;
        const val = evaluateGyroidField(xMm, yMm, labSliceMm, params);
        const dist = Math.abs(val - labOffsetC);
        const solid = dist <= tThresh;
        if (!solid) voidCount++;
        const norm = Math.max(0, Math.min(1, 1 - dist / 1.4));
        voxels.push({ x: c * 10, y: r * 10, solid, intensity: norm });
      }
    }
    const estPorosity = Math.round((voidCount / (cols * rows)) * 100);
    return { voxels, estPorosity };
  }, [labFamily, labSliceMm, labCellMm, labOffsetC]);

  return (
    <div className="bg-transparent text-[#141414] pb-20">
      {/* 1. Raw Sculpture Atelier Exhibition Hero */}
      <section className="border-b border-[#D8D5CD] bg-studio-grid">
        <div className="max-w-[1440px] mx-auto px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-between space-y-10">
              <div className="space-y-6">
                <div className="font-mono text-xs text-[#5E5C57]">
                  Studio Exhibition 01 · Computational Biomaterial Sculpture
                </div>

                <h1 className="text-5xl sm:text-7xl lg:text-[80px] font-bold tracking-[-0.035em] leading-[0.95] text-[#141414]">
                  Raw Concrete.
                  <br />
                  <span className="inline-block bg-[#D4FF38] text-[#141414] px-2.5 -ml-2.5 mt-1.5">
                    Living Minimal Surfaces.
                  </span>
                </h1>

                <p className="text-base sm:text-lg text-[#363532] max-w-2xl leading-relaxed">
                  Step onto the workbench. MYCOFORM AI treats mycelium-bound hemp and flax composites
                  as contemporary sculptural relief and precision acoustic architecture—uniting live
                  TPMS carving, dual-scale JCA+TMM wave physics, and multi-objective search.
                </p>
              </div>

              <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-3">
                  <motion.button
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.985 }}
                    type="button"
                    onClick={() => onNavigate('studio')}
                    className="inline-flex items-center gap-2.5 px-7 py-3.5 text-xs font-bold bg-[#141414] text-[#D4FF38] hover:bg-[#242321] transition-colors"
                  >
                    Step Into Sculpture Studio
                    <ArrowRight className="w-4 h-4" />
                  </motion.button>
                  <button
                    type="button"
                    onClick={() => onNavigate('optimization')}
                    className="inline-flex items-center gap-2 px-6 py-3.5 text-xs font-semibold border border-[#141414] bg-[#FAF9F6] text-[#141414] hover:bg-[#EBE9E2] transition-colors"
                  >
                    <Compass className="w-4 h-4" />
                    Pareto Salon
                  </button>
                </div>

                <div className="grid grid-cols-3 border-t border-[#D8D5CD] pt-5 gap-6">
                  <div>
                    <div className="font-mono text-[11px] text-[#5E5C57]">Acoustic Band</div>
                    <div className="font-mono text-lg font-bold text-[#141414] mt-0.5 tabular-nums">
                      250–4000 Hz
                    </div>
                  </div>
                  <div>
                    <div className="font-mono text-[11px] text-[#5E5C57]">Porosity Lock</div>
                    <div className="font-mono text-lg font-bold text-[#141414] mt-0.5 tabular-nums">
                      40% ± 2%
                    </div>
                  </div>
                  <div>
                    <div className="font-mono text-[11px] text-[#5E5C57]">Workbench Piece</div>
                    <div className="font-mono text-lg font-bold text-[#141414] mt-0.5 tabular-nums">
                      α = {heroCandidate ? heroCandidate.avgAbsorption.toFixed(2) : '0.79'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Atelier Documentary Photography Plate with Interactive Lighter Warm Glow */}
            <div className="lg:col-span-5 flex flex-col justify-between border border-[#141414] bg-[#141414] text-[#FAF9F6]">
              <div className="relative h-80 lg:h-[430px] overflow-hidden">
                <MediaImage
                  src={studioHeroImg}
                  alt="Contemporary university sculpture studio with raw concrete walls, industrial black steel windows, warm clamp lamp, and organic mycelium gyroid pieces on the worktable"
                  className={`w-full h-full object-cover transition-all duration-500 ${
                    lighterLit ? 'brightness-90 contrast-105' : 'brightness-100'
                  }`}
                />
                {lighterLit && (
                  <motion.div
                    aria-hidden="true"
                    animate={{ opacity: [0.32, 0.44, 0.34] }}
                    transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'radial-gradient(circle at 22% 78%, rgba(255, 160, 66, 0.42), rgba(20, 20, 20, 0.18) 55%, rgba(10, 10, 12, 0.55) 100%)',
                    }}
                  />
                )}
                <button
                  type="button"
                  onClick={() => setLighterLit((v) => !v)}
                  className={`absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono border transition-colors ${
                    lighterLit
                      ? 'bg-[#C98A3A] text-[#141414] border-[#141414] font-semibold'
                      : 'bg-[#141414] text-[#FAF9F6] border-[#2E2D2A] hover:border-[#D4FF38]'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  {lighterLit ? 'Lighter Lit' : 'Flick Lighter'}
                </button>
              </div>
              <div className="p-5 flex items-center justify-between gap-4 border-t border-[#2E2D2A]">
                <div>
                  <div className="font-mono text-[11px] text-[#D4FF38]">
                    Workbench Study · {heroCandidate?.name ?? 'Gyroid-04'}
                  </div>
                  <div className="text-xs text-[#D6D3CB] mt-1 font-mono tabular-nums">
                    600 × 300 × 30 mm · φ {heroCandidate?.measured.actualPorosityPct.toFixed(1) ?? '40.0'}% ·{' '}
                    {heroCandidate?.massKg.toFixed(2) ?? '1.90'} kg
                  </div>
                </div>
                {heroCandidate && (
                  <button
                    type="button"
                    onClick={() => onSelectInStudio(heroCandidate.id)}
                    className="px-3.5 py-2 text-xs font-semibold bg-[#D4FF38] text-[#141414] hover:bg-[#c8f529] shrink-0"
                  >
                    Sculpt in 3D
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Interactive Live Minimal-Surface Section Lab */}
      <section className="max-w-[1440px] mx-auto px-6 py-14 border-b border-[#D8D5CD]">
        <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#141414] bg-[#141414] text-[#FAF9F6]">
          <div className="lg:col-span-5 p-6 lg:p-8 flex flex-col justify-between space-y-6 border-b lg:border-b-0 lg:border-r border-[#2E2D2A]">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#D4FF38]">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Live Scalar-Field Cross-Section Lab
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Carve &amp; Slice Before Casting
              </h2>
              <p className="text-xs text-[#D6D3CB] leading-relaxed">
                Scrub through Z-depth and unit-cell rhythm right here to inspect how real minimal-surface
                mathematics turns raw mycelium blocks into open acoustic channels.
              </p>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['gyroid', 'Gyroid'],
                    ['schwarz_p', 'Schwarz-P'],
                    ['diamond', 'Diamond'],
                  ] as [GeometryFamily, string][]
                ).map(([fam, label]) => (
                  <button
                    key={fam}
                    type="button"
                    onClick={() => setLabFamily(fam)}
                    className={`py-2 font-medium border transition-colors ${
                      labFamily === fam
                        ? 'bg-[#D4FF38] text-[#141414] border-[#D4FF38] font-semibold'
                        : 'bg-[#1D1C1A] text-[#D6D3CB] border-[#2E2D2A] hover:border-[#FAF9F6]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div>
                <div className="flex justify-between font-mono text-[11px] mb-1">
                  <span className="text-[#9E9B93]">Z-Slice Depth</span>
                  <span className="text-[#D4FF38] tabular-nums">{labSliceMm} mm / 30 mm</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={1}
                  value={labSliceMm}
                  onChange={(e) => setLabSliceMm(Number(e.target.value))}
                  className="w-full accent-[#D4FF38]"
                />
              </div>

              <div>
                <div className="flex justify-between font-mono text-[11px] mb-1">
                  <span className="text-[#9E9B93]">Cell Scale</span>
                  <span className="text-[#D4FF38] tabular-nums">{labCellMm} mm</span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={34}
                  step={1}
                  value={labCellMm}
                  onChange={(e) => setLabCellMm(Number(e.target.value))}
                  className="w-full accent-[#D4FF38]"
                />
              </div>

              <div>
                <div className="flex justify-between font-mono text-[11px] mb-1">
                  <span className="text-[#9E9B93]">Level-Set Swell c</span>
                  <span className="text-[#D4FF38] tabular-nums">
                    {labOffsetC >= 0 ? '+' : ''}
                    {labOffsetC.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={-0.45}
                  max={0.45}
                  step={0.03}
                  value={labOffsetC}
                  onChange={(e) => setLabOffsetC(Number(e.target.value))}
                  className="w-full accent-[#D4FF38]"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => onExploreGeometry(labFamily)}
              className="inline-flex items-center justify-between w-full px-4 py-3 text-xs font-bold bg-[#D4FF38] text-[#141414] hover:bg-[#c8f529] transition-colors"
            >
              <span>Carve This {labFamily.replace('_', '-')} Form in 3D Studio</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="lg:col-span-7 p-6 lg:p-8 flex flex-col justify-between space-y-4 bg-[#1B1A18]">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
              <span className="text-[#9E9B93]">
                180 × 90 mm Planar Slice · z = {labSliceMm} mm
              </span>
              <span className="text-[#D4FF38] tabular-nums">
                Estimated Slice Void: ~{sectionPreview.estPorosity}% · Strut Wall Contour
              </span>
            </div>

            <svg viewBox="0 0 300 150" className="w-full h-64 sm:h-72 bg-[#141414] border border-[#2E2D2A]">
              {sectionPreview.voxels.map((v, i) => (
                <rect
                  key={i}
                  x={v.x + 0.6}
                  y={v.y + 0.6}
                  width={8.8}
                  height={8.8}
                  fill={v.solid ? '#ECE8DF' : '#242321'}
                  fillOpacity={v.solid ? 0.96 : 0.35 + v.intensity * 0.35}
                />
              ))}
            </svg>

            <div className="flex flex-wrap items-center justify-between gap-4 font-mono text-[11px] text-[#9E9B93]">
              <span>Raw Plaster / Mycelium Strut = Cream · Open Acoustic Pore = Charcoal</span>
              <span className="text-[#FAF9F6] tabular-nums">
                k = {((2 * Math.PI) / labCellMm).toFixed(3)} rad/mm
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Atelier Practice Chapters (Clean Editorial Grid) */}
      <section className="max-w-[1440px] mx-auto px-6 py-16 border-b border-[#D8D5CD]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-4 space-y-3">
            <div className="font-mono text-xs text-[#5E5C57]">
              Atelier Process Sequence
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight text-[#141414]">
              Form First. Acoustic Physics Second.
            </h2>
            <p className="text-sm text-[#5E5C57] leading-relaxed">
              Just as a sculptor shapes physical plaster before testing how light falls across it,
              MYCOFORM synthesizes the closed 3D lattice first, measures real pore geometry, and
              computes acoustic attenuation and Shapley explanations directly from physical form.
            </p>
          </div>

          <div className="lg:col-span-8 border border-[#D8D5CD] bg-[#FAF9F6]">
            <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-[#D8D5CD]">
              {LOOP_STAGES.map((stage, idx) => {
                const active = idx === activeStageIdx;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => setActiveStageIdx(idx)}
                    className={`p-4 text-left border-r last:border-r-0 border-[#D8D5CD] transition-colors ${
                      active
                        ? 'bg-[#141414] text-[#FAF9F6]'
                        : 'bg-[#EFECE6] text-[#141414] hover:bg-[#E5E1D9]'
                    }`}
                  >
                    <div
                      className={`font-mono text-[11px] ${
                        active ? 'text-[#D4FF38]' : 'text-[#5E5C57]'
                      }`}
                    >
                      {stage.step}
                    </div>
                    <div className="text-xs font-bold mt-1">{stage.title}</div>
                  </button>
                );
              })}
            </div>

            <div className="p-6 lg:p-8 bg-[#FAF9F6] space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-xl font-bold text-[#141414]">{activeStage.title}</h3>
                <span className="font-mono text-[11px] text-[#5E5C57]">{activeStage.metric}</span>
              </div>
              <p className="text-sm text-[#363532] leading-relaxed max-w-2xl">
                {activeStage.body}
              </p>
              <div className="p-3.5 bg-[#141414] text-[#D4FF38] font-mono text-xs overflow-x-auto">
                {activeStage.formula}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Sculptural Lattice Families */}
      <section className="max-w-[1440px] mx-auto px-6 py-16 border-b border-[#D8D5CD]">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <div className="font-mono text-xs text-[#5E5C57]">
              Minimal Surface Typologies
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#141414] mt-1">
              Three Implicit Sculptural Topologies
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('materials')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141414] border-b border-[#141414] pb-0.5 hover:text-[#4E6E28]"
          >
            <Layers className="w-3.5 h-3.5" />
            Explore Mycelium Substrates
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 border border-[#D8D5CD] divide-y md:divide-y-0 md:divide-x divide-[#D8D5CD]">
          {(
            [
              {
                family: 'gyroid' as GeometryFamily,
                name: 'Gyroid Relief',
                eq: 'sin(kx)cos(ky) + sin(ky)cos(kz) + sin(kz)cos(kx) = c',
                desc: 'Continuous flowing labyrinths with zero self-intersection, ideal for uniform hyphal growth and organic acoustic shadow play.',
              },
              {
                family: 'schwarz_p' as GeometryFamily,
                name: 'Schwarz-P Vault',
                eq: 'cos(kx) + cos(ky) + cos(kz) = c',
                desc: 'Architectural cellular vaults with clear orthogonal openings—easy to cast in reusable studio timber/silicone frames.',
              },
              {
                family: 'diamond' as GeometryFamily,
                name: 'Schwarz Diamond',
                eq: 'sin(kx)sin(ky)sin(kz) + cyclic cos terms = c',
                desc: 'Dense tetrahedral filigree maximizing internal surface-to-volume ratio S/V within slim 25–35 mm wall panels.',
              },
            ]
          ).map((item) => (
            <div key={item.family} className="p-6 flex flex-col justify-between space-y-6 bg-[#FAF9F6]">
              <div className="space-y-3">
                <div className="font-mono text-[11px] text-[#5E5C57]">TPMS Form</div>
                <h3 className="text-xl font-bold text-[#141414]">{item.name}</h3>
                <div className="font-mono text-[11px] bg-[#EBE9E2] p-2.5 text-[#141414]">
                  {item.eq}
                </div>
                <p className="text-xs text-[#363532] leading-relaxed">{item.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => onExploreGeometry(item.family)}
                className="inline-flex items-center justify-between w-full px-4 py-2.5 text-xs font-semibold bg-[#141414] text-[#FAF9F6] hover:bg-[#D4FF38] hover:text-[#141414] transition-colors"
              >
                <span>Sculpt {item.name.split(' ')[0]}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Sculptor's Workbench & Gallery Wall Split */}
      <section className="max-w-[1440px] mx-auto px-6 pt-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 border border-[#D8D5CD] divide-y lg:divide-y-0 lg:divide-x divide-[#D8D5CD] bg-[#FAF9F6]">
          <div className="flex flex-col justify-between">
            <div className="h-72 overflow-hidden">
              <MediaImage
                src={workbenchImg}
                alt="Freshly cast porous mycelium gyroid sculpture beside timber mold collar, metal calipers, and raw hemp fibers on an oak workbench"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 space-y-2 bg-[#EFECE6]">
              <div className="font-mono text-[11px] text-[#5E5C57]">
                Tactile Materiality · 4 Fungal/Fiber Composites
              </div>
              <h3 className="text-xl font-bold text-[#141414]">
                Hemp Hurds, Flax Tow, Wheat Straw &amp; Recycled Pulp
              </h3>
              <p className="text-xs text-[#363532] leading-relaxed">
                Real dry densities (104–142 kg/m³), airflow resistivity, and moisture variance
                drawn directly from peer-reviewed biomaterials measurements.
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-between">
            <div className="h-72 overflow-hidden">
              <MediaImage
                src={galleryWallImg}
                alt="Modular acoustic mycelium gyroid reliefs installed on a raw concrete gallery wall under warm track lighting"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 space-y-2 bg-[#EFECE6]">
              <div className="font-mono text-[11px] text-[#5E5C57]">
                Exhibition &amp; Fabrication · 600 × 300 mm Modules
              </div>
              <h3 className="text-xl font-bold text-[#141414]">
                Watertight CAD &amp; Reusable Perimeter Mold Output
              </h3>
              <p className="text-xs text-[#363532] leading-relaxed">
                Download millimeter-accurate STL/OBJ sculptures plus matching two-part perimeter
                casting frames ready for physical studio fabrication.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
