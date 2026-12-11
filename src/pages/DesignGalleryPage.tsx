import React, { useMemo, useState } from 'react';
import { Download, Eye, FileJson, Trash2, X } from 'lucide-react';
import galleryWallImg from '../assets/images/gallery_installation_wall_1794854412787.jpg';
import { MediaImage } from '../components/MediaImage';
import MyceliumViewport3D from '../components/MyceliumViewport3D';
import { evaluateGyroidField } from '../engine/gyroidGenerator';
import { getSubstrateById } from '../engine/materials';
import {
  ApplicationType,
  EvaluatedGyroidDesign,
  GeometryFamily,
  SavedDesignRecord,
} from '../engine/types';
import { PageId } from './HomePage';

interface DesignGalleryPageProps {
  generatedCandidates: EvaluatedGyroidDesign[];
  savedDesigns: SavedDesignRecord[];
  onLoadInStudio: (design: EvaluatedGyroidDesign) => void;
  onRemoveSaved: (designId: string) => void;
  onExportMesh: (design: EvaluatedGyroidDesign, format: 'stl' | 'obj') => void;
  onExportJson: (design: EvaluatedGyroidDesign) => void;
  onNavigate: (page: PageId) => void;
  onNotify: (msg: string) => void;
}

const TpmsCrossSectionPreview: React.FC<{ design: EvaluatedGyroidDesign }> = ({ design }) => {
  const cells = useMemo(() => {
    const cols = 18;
    const rows = 9;
    const pts: { x: number; y: number; solid: boolean }[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const xMm = ((c + 0.5) / cols) * Math.min(240, design.params.panelLengthMm);
        const yMm = ((r + 0.5) / rows) * Math.min(120, design.params.panelWidthMm);
        const g = evaluateGyroidField(xMm, yMm, design.params.panelThicknessMm * 0.5, design.params);
        const solid = Math.abs(g - design.params.surfaceOffsetC) <= design.params.wallThresholdT;
        pts.push({ x: c * 10, y: r * 10, solid });
      }
    }
    return pts;
  }, [design.params]);

  return (
    <svg
      viewBox="0 0 180 90"
      className="w-full h-32 bg-[#141414] border-b border-[#D8D5CD]"
      aria-label={`${design.name} TPMS mid-plane cross section`}
    >
      {cells.map((cell, idx) => (
        <rect
          key={idx}
          x={cell.x + 0.8}
          y={cell.y + 0.8}
          width={8.4}
          height={8.4}
          fill={cell.solid ? '#ECE8DF' : '#232220'}
          fillOpacity={cell.solid ? 0.94 : 0.6}
        />
      ))}
    </svg>
  );
};

export const DesignGalleryPage: React.FC<DesignGalleryPageProps> = ({
  generatedCandidates,
  savedDesigns,
  onLoadInStudio,
  onRemoveSaved,
  onExportMesh,
  onExportJson,
  onNavigate,
  onNotify,
}) => {
  const [familyFilter, setFamilyFilter] = useState<'all' | GeometryFamily>('all');
  const [appFilter, setAppFilter] = useState<'all' | ApplicationType>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'saved'>('all');
  const [detailDesign, setDetailDesign] = useState<EvaluatedGyroidDesign | null>(null);

  const combinedItems = useMemo(() => {
    const savedIds = new Set(savedDesigns.map((s) => s.design.id));
    const list: { design: EvaluatedGyroidDesign; isSaved: boolean; notes?: string }[] = [
      ...savedDesigns.map((s) => ({ design: s.design, isSaved: true, notes: s.notes })),
      ...generatedCandidates
        .filter((c) => !savedIds.has(c.id))
        .map((c) => ({ design: c, isSaved: false })),
    ];
    return list.filter((item) => {
      if (sourceFilter === 'saved' && !item.isSaved) return false;
      if (familyFilter !== 'all' && item.design.params.geometryFamily !== familyFilter) return false;
      if (appFilter !== 'all' && item.design.application !== appFilter) return false;
      return true;
    });
  }, [generatedCandidates, savedDesigns, familyFilter, appFilter, sourceFilter]);

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-10 space-y-10">
      {/* Gallery Header */}
      <section className="border border-[#141414] bg-[#FAF9F6] grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-8 flex flex-col justify-between space-y-6">
          <div>
            <div className="font-mono text-xs text-[#5E5C57]">
              Object Gallery · Archived &amp; Generated Sculptures
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#141414] mt-1">
              Sculpture Exhibition Library
            </h1>
            <p className="text-sm text-[#363532] mt-2 leading-relaxed max-w-xl">
              Inspect any TPMS relief directly on a 3D turntable plinth, compare acoustic
              porosity trade-offs, or export fabrication meshes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <div className="flex border border-[#D8D5CD] bg-[#EFECE6]">
              {(
                [
                  ['all', `All (${generatedCandidates.length + savedDesigns.length})`],
                  ['saved', `Saved (${savedDesigns.length})`],
                ] as ['all' | 'saved', string][]
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setSourceFilter(val)}
                  className={`px-3 py-1.5 font-medium transition-colors ${
                    sourceFilter === val
                      ? 'bg-[#141414] text-[#D4FF38]'
                      : 'text-[#141414] hover:bg-[#E4E0D7]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <select
              value={familyFilter}
              onChange={(e) => setFamilyFilter(e.target.value as 'all' | GeometryFamily)}
              className="px-3 py-1.5 bg-[#EFECE6] border border-[#D8D5CD] text-[#141414]"
            >
              <option value="all">All TPMS Families</option>
              <option value="gyroid">Gyroid</option>
              <option value="schwarz_p">Schwarz-P</option>
              <option value="diamond">Diamond</option>
            </select>

            <select
              value={appFilter}
              onChange={(e) => setAppFilter(e.target.value as 'all' | ApplicationType)}
              className="px-3 py-1.5 bg-[#EFECE6] border border-[#D8D5CD] text-[#141414]"
            >
              <option value="all">All Installations</option>
              <option value="wall_panel">Wall Relief</option>
              <option value="ceiling_panel">Ceiling Baffle</option>
            </select>
          </div>
        </div>

        <div className="lg:col-span-5 min-h-[240px] border-t lg:border-t-0 lg:border-l border-[#D8D5CD]">
          <MediaImage
            src={galleryWallImg}
            alt="Modular architectural mycelium panel installation on concrete gallery wall"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* Specimens Grid */}
      {combinedItems.length === 0 ? (
        <div className="border border-[#D8D5CD] p-12 text-center space-y-3 bg-[#FAF9F6]">
          <div className="text-base font-bold text-[#141414]">No matching sculptures</div>
          <button
            type="button"
            onClick={() => {
              setFamilyFilter('all');
              setAppFilter('all');
              setSourceFilter('all');
            }}
            className="px-4 py-2 text-xs font-semibold bg-[#141414] text-[#D4FF38]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {combinedItems.map(({ design, isSaved, notes }) => {
            const sub = getSubstrateById(design.substrateId);
            return (
              <div
                key={design.id}
                className="border border-[#D8D5CD] hover:border-[#141414] transition-colors bg-[#FAF9F6] flex flex-col justify-between"
              >
                <div>
                  <TpmsCrossSectionPreview design={design} />
                  <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-[#141414] font-semibold">
                        {design.highlightRole ?? (isSaved ? 'Saved Specimen' : design.archetypeLabel)}
                      </span>
                      <span className="text-[#5E5C57] uppercase">
                        {design.params.geometryFamily.replace('_', '-')}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-[#141414]">{design.name}</h3>
                      <div className="text-xs text-[#5E5C57] mt-0.5">{sub.fungalSpecies}</div>
                    </div>

                    <div className="grid grid-cols-3 border border-[#D8D5CD] divide-x divide-[#D8D5CD] font-mono text-xs tabular-nums">
                      <div className="p-2.5 bg-[#EFECE6]">
                        <div className="text-[10px] text-[#5E5C57]">α_avg</div>
                        <div className="font-bold text-[#141414]">{design.avgAbsorption.toFixed(2)}</div>
                      </div>
                      <div className="p-2.5 bg-[#EFECE6]">
                        <div className="text-[10px] text-[#5E5C57]">Porosity</div>
                        <div className="font-bold text-[#141414]">
                          {design.measured.actualPorosityPct.toFixed(1)}%
                        </div>
                      </div>
                      <div className="p-2.5 bg-[#EFECE6]">
                        <div className="text-[10px] text-[#5E5C57]">Mass</div>
                        <div className="font-bold text-[#141414]">{design.massKg.toFixed(2)} kg</div>
                      </div>
                    </div>

                    {notes && (
                      <p className="text-xs text-[#5E5C57] border-t border-[#D8D5CD] pt-2">{notes}</p>
                    )}
                  </div>
                </div>

                <div className="px-5 py-3 bg-[#EFECE6] border-t border-[#D8D5CD] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setDetailDesign(design)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141414] hover:underline"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Inspect 3D
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onLoadInStudio(design);
                        onNavigate('studio');
                      }}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#141414] text-[#D4FF38] hover:bg-[#242321]"
                    >
                      Place on Workbench
                    </button>
                    {isSaved && (
                      <button
                        type="button"
                        onClick={() => onRemoveSaved(design.id)}
                        className="p-1.5 text-[#5E5C57] hover:text-red-700"
                        aria-label={`Delete saved ${design.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* 3D Specimen Modal */}
      {detailDesign && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gallery-detail-title"
        >
          <div className="bg-[#FAF9F6] border border-[#141414] max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#E0E0E0] pb-3">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#6E6E6E]">
                  {detailDesign.highlightRole ?? detailDesign.archetypeLabel}
                </div>
                <h2 id="gallery-detail-title" className="text-2xl font-bold text-[#0F0F0F]">
                  {detailDesign.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailDesign(null)}
                className="p-1 text-[#6E6E6E] hover:text-[#0F0F0F]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <MyceliumViewport3D
              design={detailDesign}
              heightClass="h-[360px]"
              onExportSuccess={onNotify}
              compact
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E0E0E0]">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onExportMesh(detailDesign, 'stl')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0F0F0F] text-[#D4FF38]"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export STL
                </button>
                <button
                  type="button"
                  onClick={() => onExportMesh(detailDesign, 'obj')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#E0E0E0]"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export OBJ
                </button>
                <button
                  type="button"
                  onClick={() => onExportJson(detailDesign)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#E0E0E0]"
                >
                  <FileJson className="w-3.5 h-3.5" />
                  Export JSON
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  onLoadInStudio(detailDesign);
                  setDetailDesign(null);
                  onNavigate('studio');
                }}
                className="px-4 py-2 text-xs font-semibold bg-[#D4FF38] text-[#111111] border border-[#0F0F0F]"
              >
                Edit in Sculpture Studio →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
