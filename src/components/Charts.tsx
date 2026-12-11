import React, { useEffect, useMemo, useRef } from 'react';
import Plotly from 'plotly.js-dist-min';
import { EVAL_BANDS_HZ, getRoomProfileById } from '../engine/materials';
import {
  EvaluatedGyroidDesign,
  GlobalFeatureImportanceItem,
  RoomProfileId,
  ShapAttribution,
} from '../engine/types';

interface PlotlyEventPoint {
  customdata?: string;
}

interface PlotlyClickEvent {
  points?: PlotlyEventPoint[];
}

interface PlotlyGraphProps {
  data: Plotly.Data[];
  layout: Partial<Plotly.Layout>;
  className?: string;
  height?: number;
  onPointClick?: (customId: string) => void;
  onPointHover?: (customId: string | null) => void;
}

export const PlotlyGraph: React.FC<PlotlyGraphProps> = ({
  data,
  layout,
  className = '',
  height = 310,
  onPointClick,
  onPointHover,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onClickRef = useRef(onPointClick);
  const onHoverRef = useRef(onPointHover);
  onClickRef.current = onPointClick;
  onHoverRef.current = onPointHover;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const mergedLayout: Partial<Plotly.Layout> = {
      autosize: true,
      height,
      paper_bgcolor: '#FAF9F6',
      plot_bgcolor: '#F5F4F0',
      font: {
        family: "'Helvetica Neue', Helvetica, Arial, sans-serif",
        size: 11,
        color: '#141414',
      },
      margin: { t: 20, r: 20, b: 44, l: 54 },
      ...layout,
    };

    const config: Partial<Plotly.Config> = {
      displayModeBar: false,
      responsive: true,
    };

    Plotly.react(el, data as Plotly.Data[], mergedLayout, config);

    const plotlyEl = el as unknown as {
      on?: (ev: string, fn: (d: PlotlyClickEvent) => void) => void;
      removeAllListeners?: (ev: string) => void;
    };

    plotlyEl.removeAllListeners?.('plotly_click');
    plotlyEl.removeAllListeners?.('plotly_hover');
    plotlyEl.removeAllListeners?.('plotly_unhover');

    if (onClickRef.current && plotlyEl.on) {
      plotlyEl.on('plotly_click', (ev: PlotlyClickEvent) => {
        const id = ev?.points?.[0]?.customdata;
        if (typeof id === 'string') onClickRef.current?.(id);
      });
    }
    if (onHoverRef.current && plotlyEl.on) {
      plotlyEl.on('plotly_hover', (ev: PlotlyClickEvent) => {
        const id = ev?.points?.[0]?.customdata;
        if (typeof id === 'string') onHoverRef.current?.(id);
      });
      plotlyEl.on('plotly_unhover', () => {
        onHoverRef.current?.(null);
      });
    }

    const observer = new ResizeObserver(() => {
      if (containerRef.current) {
        Plotly.Plots.resize(containerRef.current);
      }
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
    };
  }, [data, layout, height]);

  useEffect(() => {
    const el = containerRef.current;
    return () => {
      if (el) {
        Plotly.purge(el);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={`w-full border border-[#D8D5CD] bg-[#FAF9F6] ${className}`}
      style={{ minHeight: `${height}px` }}
    />
  );
};

// ============================================================================
// 1. Acoustic Frequency Spectrum Chart (250 - 4000 Hz + Optional Compare Overlay)
// ============================================================================

export const AcousticSpectrumChart: React.FC<{
  design: EvaluatedGyroidDesign;
  roomProfileId: RoomProfileId;
  compareDesign?: EvaluatedGyroidDesign | null;
}> = ({ design, roomProfileId, compareDesign = null }) => {
  const room = getRoomProfileById(roomProfileId);

  const traces = useMemo(() => {
    const list: Plotly.Data[] = [
      {
        x: [...design.frequenciesHz, ...[...design.frequenciesHz].reverse()],
        y: [...design.alphaHigh2Sigma, ...[...design.alphaLow2Sigma].reverse()],
        fill: 'toself',
        fillcolor: 'rgba(15, 15, 15, 0.08)',
        line: { color: 'transparent' },
        name: '±2σ Batch Band',
        hoverinfo: 'skip',
        type: 'scatter',
      },
      {
        x: design.frequenciesHz,
        y: design.flatBaselineAlpha,
        mode: 'lines',
        name: 'Flat Solid Slab',
        line: { color: '#8A8A8A', width: 1.5, dash: 'dash' },
        type: 'scatter',
      },
      {
        x: EVAL_BANDS_HZ,
        y: room.targetCurve,
        mode: 'lines+markers',
        name: 'Room Target',
        line: { color: '#525252', width: 1.4, dash: 'dot' },
        marker: { size: 5, color: '#525252' },
        type: 'scatter',
      },
      {
        x: design.frequenciesHz,
        y: design.alphaMean,
        mode: 'lines+markers',
        name: `${design.name} (JCA+TMM)`,
        line: { color: '#0F0F0F', width: 2.6 },
        marker: { size: 6, color: '#D4FF38', line: { color: '#0F0F0F', width: 1.4 } },
        type: 'scatter',
      },
    ];

    if (compareDesign) {
      list.push({
        x: compareDesign.frequenciesHz,
        y: compareDesign.alphaMean,
        mode: 'lines+markers',
        name: `Compare: ${compareDesign.name}`,
        line: { color: '#4E7A27', width: 2.2, dash: 'solid' },
        marker: { size: 5, color: '#4E7A27' },
        type: 'scatter',
      });
    }

    return list;
  }, [design, compareDesign, room.targetCurve]);

  const layout = useMemo<Partial<Plotly.Layout>>(
    () => ({
      xaxis: {
        type: 'log',
        title: { text: 'Frequency (Hz) — Proposed 250–4000 Hz Evaluation Range' },
        tickvals: [250, 500, 1000, 1600, 2000, 4000],
        ticktext: ['250', '500', '1000', '1600', '2000', '4000'],
        gridcolor: '#EBEBEB',
        linecolor: '#D4D4D4',
      },
      yaxis: {
        title: { text: 'Absorption Coefficient α(f)' },
        range: [0, 1.02],
        dtick: 0.2,
        gridcolor: '#EBEBEB',
        linecolor: '#D4D4D4',
      },
      legend: {
        orientation: 'h',
        y: 1.14,
        x: 0,
        font: { size: 10 },
      },
      margin: { t: 38, r: 18, b: 44, l: 50 },
    }),
    []
  );

  return <PlotlyGraph data={traces} layout={layout} height={280} />;
};

// ============================================================================
// 2. Interactive Multi-Objective Pareto Frontier Scatter (Plotly.js)
// ============================================================================

const CLUSTER_COLORS = ['#0F0F0F', '#4E7A27', '#6E6E6E'];

function getRoleLetter(role: EvaluatedGyroidDesign['highlightRole']): string | null {
  if (role === 'High Acoustic Priority') return 'A';
  if (role === 'Material Efficiency') return 'B';
  if (role === 'Lower Weight Priority') return 'C';
  if (role === 'Balanced Compromise') return 'D';
  return null;
}

export const ParetoFrontierPlot: React.FC<{
  candidates: EvaluatedGyroidDesign[];
  selectedId: string;
  onSelect: (id: string) => void;
  hoveredId?: string | null;
  onHover?: (id: string | null) => void;
  height?: number;
}> = ({ candidates, selectedId, onSelect, hoveredId = null, onHover, height = 315 }) => {
  const traces = useMemo(() => {
    const paretoSorted = candidates
      .filter((c) => c.isPareto)
      .sort((a, b) => a.massKg - b.massKg);

    const nonPareto = candidates.filter((c) => !c.isPareto);
    const paretoPts = candidates.filter((c) => c.isPareto);

    const buildText = (c: EvaluatedGyroidDesign) =>
      `${c.name} (${c.highlightRole ?? (c.isPareto ? 'Pareto' : 'Dominated')})<br>` +
      `α_avg: ${c.avgAbsorption.toFixed(3)} · Mass: ${c.massKg.toFixed(2)} kg<br>` +
      `Porosity: ${c.measured.actualPorosityPct.toFixed(1)}% · Cell: ${c.params.cellSizeMm} mm`;

    const list: Plotly.Data[] = [];

    if (paretoSorted.length > 1) {
      list.push({
        x: paretoSorted.map((c) => c.massKg),
        y: paretoSorted.map((c) => c.avgAbsorption),
        mode: 'lines',
        name: 'Pareto Frontier',
        line: { color: '#0F0F0F', width: 1.5, dash: 'dot' },
        hoverinfo: 'skip',
        type: 'scatter',
      });
    }

    if (nonPareto.length > 0) {
      list.push({
        x: nonPareto.map((c) => c.massKg),
        y: nonPareto.map((c) => c.avgAbsorption),
        customdata: nonPareto.map((c) => c.id),
        text: nonPareto.map(buildText),
        hovertemplate: '%{text}<extra></extra>',
        mode: 'markers',
        name: 'Explored Pool',
        marker: {
          size: nonPareto.map((c) => (c.id === selectedId || c.id === hoveredId ? 13 : 8)),
          color: nonPareto.map((c) =>
            c.id === selectedId ? '#D4FF38' : '#BDBDBD'
          ),
          line: {
            color: nonPareto.map((c) =>
              c.id === selectedId ? '#0F0F0F' : '#6E6E6E'
            ),
            width: 1.4,
          },
        },
        type: 'scatter',
      });
    }

    if (paretoPts.length > 0) {
      list.push({
        x: paretoPts.map((c) => c.massKg),
        y: paretoPts.map((c) => c.avgAbsorption),
        customdata: paretoPts.map((c) => c.id),
        text: paretoPts.map(buildText),
        textposition: 'top center',
        hovertemplate: '%{text}<extra></extra>',
        mode: 'markers+text',
        textfont: {
          family: "'JetBrains Mono', monospace",
          size: 10,
          color: '#0F0F0F',
        },
        name: 'Non-Dominated Pareto',
        marker: {
          size: paretoPts.map((c) => {
            if (c.id === selectedId) return 16;
            if (c.id === hoveredId) return 14;
            return getRoleLetter(c.highlightRole) ? 12 : 10;
          }),
          color: paretoPts.map((c) =>
            c.id === selectedId
              ? '#D4FF38'
              : CLUSTER_COLORS[c.archetypeId % CLUSTER_COLORS.length]
          ),
          line: {
            color: '#0F0F0F',
            width: paretoPts.map((c) => (c.id === selectedId ? 2.4 : 1.2)),
          },
        },
        type: 'scatter',
      });
    }

    return list;
  }, [candidates, selectedId, hoveredId]);

  const layout = useMemo<Partial<Plotly.Layout>>(
    () => ({
      hovermode: 'closest',
      xaxis: {
        title: { text: 'Panel Mass (kg) — Lower is Lighter' },
        gridcolor: '#EBEBEB',
        linecolor: '#D4D4D4',
      },
      yaxis: {
        title: { text: 'Predicted α_avg (250–4000 Hz)' },
        gridcolor: '#EBEBEB',
        linecolor: '#D4D4D4',
      },
      legend: {
        orientation: 'h',
        y: 1.13,
        x: 0,
        font: { size: 10 },
      },
      margin: { t: 34, r: 18, b: 44, l: 54 },
    }),
    []
  );

  return (
    <PlotlyGraph
      data={traces}
      layout={layout}
      height={height}
      onPointClick={onSelect}
      onPointHover={onHover}
    />
  );
};

// ============================================================================
// 3. PCA 2D Design Space & K-Means Archetype Clustering Plot (Plotly.js)
// ============================================================================

export const PcaClusterPlot: React.FC<{
  candidates: EvaluatedGyroidDesign[];
  explainedVariance: [number, number];
  selectedId: string;
  onSelect: (id: string) => void;
  hoveredId?: string | null;
  onHover?: (id: string | null) => void;
}> = ({ candidates, explainedVariance, selectedId, onSelect, hoveredId = null, onHover }) => {
  const traces = useMemo(() => {
    const clusterIds = Array.from(new Set(candidates.map((c) => c.archetypeId))).sort();
    return clusterIds.map((cid) => {
      const group = candidates.filter((c) => c.archetypeId === cid);
      const label = group[0]?.archetypeLabel ?? `Cluster ${cid + 1}`;
      return {
        x: group.map((c) => c.pcaCoords[0]),
        y: group.map((c) => c.pcaCoords[1]),
        customdata: group.map((c) => c.id),
        text: group.map((c) => {
          const letter = getRoleLetter(c.highlightRole);
          return letter ? `${letter} ${c.name.replace('Gyroid-', '#')}` : c.name.replace('Gyroid-', '#');
        }),
        hovertext: group.map(
          (c) =>
            `${c.name} · ${c.archetypeLabel}<br>α_avg: ${c.avgAbsorption.toFixed(3)} · φ: ${c.measured.actualPorosityPct.toFixed(1)}%`
        ),
        hovertemplate: '%{hovertext}<extra></extra>',
        textposition: 'top center',
        textfont: { family: "'JetBrains Mono', monospace", size: 9, color: '#0F0F0F' },
        mode: 'markers+text',
        name: label,
        marker: {
          size: group.map((c) =>
            c.id === selectedId ? 15 : c.id === hoveredId ? 13 : 9
          ),
          color: group.map((c) =>
            c.id === selectedId ? '#D4FF38' : CLUSTER_COLORS[cid % CLUSTER_COLORS.length]
          ),
          line: {
            color: '#0F0F0F',
            width: group.map((c) => (c.id === selectedId ? 2.2 : 1)),
          },
        },
        type: 'scatter',
      } as Plotly.Data;
    });
  }, [candidates, selectedId, hoveredId]);

  const layout = useMemo<Partial<Plotly.Layout>>(
    () => ({
      hovermode: 'closest',
      xaxis: {
        title: { text: `PC1 (${(explainedVariance[0] * 100).toFixed(1)}% variance)` },
        zeroline: true,
        zerolinecolor: '#D4D4D4',
        gridcolor: '#EBEBEB',
      },
      yaxis: {
        title: { text: `PC2 (${(explainedVariance[1] * 100).toFixed(1)}% variance)` },
        zeroline: true,
        zerolinecolor: '#D4D4D4',
        gridcolor: '#EBEBEB',
      },
      legend: { orientation: 'h', y: 1.14, x: 0, font: { size: 10 } },
      margin: { t: 34, r: 18, b: 44, l: 50 },
    }),
    [explainedVariance]
  );

  return (
    <PlotlyGraph
      data={traces}
      layout={layout}
      height={310}
      onPointClick={onSelect}
      onPointHover={onHover}
    />
  );
};

// ============================================================================
// 4. SHAP Local Attribution Waterfall / Diverging Bar Chart (Plotly.js)
// ============================================================================

export const ShapWaterfallChart: React.FC<{
  baseValue: number;
  attributions: ShapAttribution[];
  activeFeature?: string | null;
  onHoverFeature?: (feature: string | null) => void;
}> = ({ baseValue, attributions, activeFeature = null }) => {
  const topAttrs = useMemo(() => [...attributions.slice(0, 8)].reverse(), [attributions]);

  const traces = useMemo<Plotly.Data[]>(
    () => [
      {
        type: 'bar',
        orientation: 'h',
        y: topAttrs.map((a) => `${a.feature} (${a.valueLabel})`),
        x: topAttrs.map((a) => a.contribution),
        marker: {
          color: topAttrs.map((a) => {
            if (activeFeature === a.feature) return '#D4FF38';
            return a.contribution >= 0 ? '#0F0F0F' : '#8A8A8A';
          }),
          line: {
            color: '#0F0F0F',
            width: topAttrs.map((a) => (activeFeature === a.feature ? 1.8 : 0.6)),
          },
        },
        text: topAttrs.map((a) =>
          `${a.contribution >= 0 ? '+' : ''}${a.contribution.toFixed(4)}`
        ),
        textposition: 'outside',
        textfont: { family: "'JetBrains Mono', monospace", size: 10 },
        hovertemplate: '%{y}<br>SHAP Δα: %{x:+.4f}<extra></extra>',
      },
    ],
    [topAttrs, activeFeature]
  );

  const layout = useMemo<Partial<Plotly.Layout>>(
    () => ({
      xaxis: {
        title: { text: `SHAP Contribution relative to E[f(x)] = ${baseValue.toFixed(3)}` },
        zeroline: true,
        zerolinecolor: '#0F0F0F',
        zerolinewidth: 1.5,
        gridcolor: '#EBEBEB',
      },
      yaxis: {
        automargin: true,
        tickfont: { size: 10 },
      },
      margin: { t: 14, r: 58, b: 42, l: 175 },
    }),
    [baseValue]
  );

  return <PlotlyGraph data={traces} layout={layout} height={300} />;
};

// ============================================================================
// 5. Global Feature Importance (Mean |SHAP|) Chart (Plotly.js)
// ============================================================================

export const GlobalFeatureImportanceChart: React.FC<{
  items: GlobalFeatureImportanceItem[];
  activeFeature?: string | null;
  onHoverFeature?: (feature: string | null) => void;
}> = ({ items, activeFeature = null }) => {
  const top = useMemo(() => [...items.slice(0, 8)].reverse(), [items]);

  const traces = useMemo<Plotly.Data[]>(
    () => [
      {
        type: 'bar',
        orientation: 'h',
        y: top.map((d) => d.feature),
        x: top.map((d) => d.meanAbsShap),
        marker: {
          color: top.map((d) =>
            activeFeature === d.feature ? '#D4FF38' : '#1E1E1E'
          ),
          line: { color: '#0F0F0F', width: 1 },
        },
        text: top.map((d) => d.meanAbsShap.toFixed(4)),
        textposition: 'outside',
        textfont: { family: "'JetBrains Mono', monospace", size: 10 },
        hovertemplate: '%{y}<br>Mean |SHAP|: %{x:.4f}<extra></extra>',
      },
    ],
    [top, activeFeature]
  );

  const layout = useMemo<Partial<Plotly.Layout>>(
    () => ({
      xaxis: {
        title: { text: 'Mean |SHAP| Impact on α_avg' },
        gridcolor: '#EBEBEB',
      },
      yaxis: {
        automargin: true,
        tickfont: { size: 10 },
      },
      margin: { t: 14, r: 52, b: 42, l: 165 },
    }),
    []
  );

  return <PlotlyGraph data={traces} layout={layout} height={300} />;
};

// ============================================================================
// 6. Predicted vs Reference (JCA+TMM) Parity Scatter Plot (Plotly.js)
// ============================================================================

export const PredictedVsReferenceChart: React.FC<{
  candidates: EvaluatedGyroidDesign[];
  selectedId: string;
  onSelect: (id: string) => void;
  hoveredId?: string | null;
  onHover?: (id: string | null) => void;
}> = ({ candidates, selectedId, onSelect, hoveredId = null, onHover }) => {
  const vals = candidates.flatMap((c) => [c.avgAbsorption, c.mlPredictedAvgAlpha]);
  const minV = Math.max(0.1, Math.min(...vals) - 0.04);
  const maxV = Math.min(0.98, Math.max(...vals) + 0.04);

  const traces = useMemo<Plotly.Data[]>(
    () => [
      {
        x: [minV, maxV],
        y: [minV, maxV],
        mode: 'lines',
        name: 'y = x Parity',
        line: { color: '#6E6E6E', width: 1.5, dash: 'dash' },
        hoverinfo: 'skip',
        type: 'scatter',
      },
      {
        x: candidates.map((c) => c.avgAbsorption),
        y: candidates.map((c) => c.mlPredictedAvgAlpha),
        customdata: candidates.map((c) => c.id),
        text: candidates.map(
          (c) =>
            `${c.name}<br>JCA+TMM: ${c.avgAbsorption.toFixed(3)} · ML Surrogate: ${c.mlPredictedAvgAlpha.toFixed(3)}`
        ),
        hovertemplate: '%{text}<extra></extra>',
        mode: 'markers',
        name: 'Evaluated Specimens',
        marker: {
          size: candidates.map((c) =>
            c.id === selectedId ? 14 : c.id === hoveredId ? 12 : 9
          ),
          color: candidates.map((c) =>
            c.id === selectedId ? '#D4FF38' : '#0F0F0F'
          ),
          line: { color: '#0F0F0F', width: 1.3 },
        },
        type: 'scatter',
      },
    ],
    [candidates, selectedId, hoveredId, minV, maxV]
  );

  const layout = useMemo<Partial<Plotly.Layout>>(
    () => ({
      hovermode: 'closest',
      xaxis: {
        title: { text: 'JCA+TMM Reference α_avg' },
        range: [minV, maxV],
        gridcolor: '#EBEBEB',
      },
      yaxis: {
        title: { text: 'ML Surrogate Predicted α_avg' },
        range: [minV, maxV],
        gridcolor: '#EBEBEB',
      },
      legend: { orientation: 'h', y: 1.13, x: 0, font: { size: 10 } },
      margin: { t: 34, r: 18, b: 44, l: 54 },
    }),
    [minV, maxV]
  );

  return (
    <PlotlyGraph
      data={traces}
      layout={layout}
      height={295}
      onPointClick={onSelect}
      onPointHover={onHover}
    />
  );
};
