import React, { useState } from 'react';
import { ArrowRight, Check, Loader2, Sparkles, X } from 'lucide-react';
import {
  DesignRequirements,
  EvaluatedGyroidDesign,
  GyroidDesignParameters,
} from '../engine/types';

export interface AiProposalPayload {
  explanation: string;
  recalibratePorosity: boolean;
  safetyNotes: string;
  proposedPatch: Partial<GyroidDesignParameters> & {
    targetPorosityPct?: number;
    substrateId?: string;
    optimizationMode?: DesignRequirements['optimizationMode'];
    application?: DesignRequirements['application'];
  };
}

interface AiDesignAssistantProps {
  currentDesign: EvaluatedGyroidDesign;
  requirements: DesignRequirements;
  onApplyProposal: (
    patch: AiProposalPayload['proposedPatch'],
    recalibratePorosity: boolean,
    explanation: string,
    userPrompt: string
  ) => void;
}

const STARTER_PROMPTS = [
  'Increase porosity toward 48% and keep wall threshold safe for light ceiling mounting',
  'Tune cell size and add a 18 mm air gap to boost 250–500 Hz low-mid absorption',
  'Switch to a Diamond lattice with finer 16 mm unit cells and 22° orientation',
  'Make TPMS walls thicker (wallThresholdT = 0.65) without auto-recalibrating porosity',
];

const PARAM_LABELS: Record<string, { label: string; unit: string }> = {
  geometryFamily: { label: 'TPMS Family', unit: '' },
  cellSizeMm: { label: 'Unit-Cell Size', unit: 'mm' },
  surfaceOffsetC: { label: 'Surface Offset c', unit: '' },
  wallThresholdT: { label: 'Wall Threshold t', unit: '' },
  orientationDeg: { label: 'Cell Orientation', unit: '°' },
  panelLengthMm: { label: 'Panel Length', unit: 'mm' },
  panelWidthMm: { label: 'Panel Width', unit: 'mm' },
  panelThicknessMm: { label: 'Panel Thickness', unit: 'mm' },
  backingThicknessMm: { label: 'Backing Skin', unit: 'mm' },
  airGapMm: { label: 'Rear Air Gap', unit: 'mm' },
  moistureContentPct: { label: 'Moisture Content', unit: '%' },
  targetPorosityPct: { label: 'Target Porosity', unit: '%' },
  substrateId: { label: 'Substrate Preset', unit: '' },
  optimizationMode: { label: 'Optimization Priority', unit: '' },
  application: { label: 'Application', unit: '' },
};

export const AiDesignAssistant: React.FC<AiDesignAssistantProps> = ({
  currentDesign,
  requirements,
  onApplyProposal,
}) => {
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingProposal, setPendingProposal] = useState<{
    userPrompt: string;
    payload: AiProposalPayload;
  } | null>(null);

  const handleRequestProposal = async (customPrompt?: string) => {
    const query = (customPrompt ?? prompt).trim();
    if (!query || isLoading) return;
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: query,
          currentParams: currentDesign.params,
          requirements,
          currentMetrics: {
            actualPorosityPct: currentDesign.measured.actualPorosityPct,
            avgAbsorption: currentDesign.avgAbsorption,
            nrcMean: currentDesign.nrcMean,
            massKg: currentDesign.massKg,
            minWallThicknessMm: currentDesign.measured.minWallThicknessMm,
            isManufacturable: currentDesign.measured.isManufacturable,
          },
        }),
      });

      const data = (await res.json()) as AiProposalPayload & { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? `Assistant endpoint returned HTTP ${res.status}.`);
        return;
      }

      setPendingProposal({
        userPrompt: query,
        payload: data,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to reach AI Design Assistant service.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const getCurrentVal = (key: string): string => {
    if (key in currentDesign.params) {
      return String(currentDesign.params[key as keyof GyroidDesignParameters]);
    }
    if (key in requirements) {
      return String(requirements[key as keyof DesignRequirements]);
    }
    return '—';
  };

  const patchEntries = pendingProposal
    ? Object.entries(pendingProposal.payload.proposedPatch).filter(
        ([, val]) => val !== undefined && val !== null
      )
    : [];

  return (
    <div className="border border-[#D8D5CD] bg-[#FAF9F6]">
      <div className="px-5 py-3.5 border-b border-[#D8D5CD] bg-[#141414] text-[#FAF9F6] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#D4FF38]" />
          <span className="text-xs font-semibold tracking-wide">
            Studio Form &amp; Acoustic Critique Assistant
          </span>
        </div>
        <span className="font-mono text-[11px] text-[#9E9B93]">
          All edits await your confirmation
        </span>
      </div>

      <div className="p-5 space-y-4">
        <p className="text-xs text-[#5E5C57] leading-relaxed">
          Describe an acoustic, sculptural, or weight intention in natural language. Proposed TPMS parameter mutations are validated against physical bounds and wait for your review before carving the 3D piece.
        </p>

        {/* Quick-Start Studio Directives */}
        <div className="grid sm:grid-cols-2 gap-1.5">
          {STARTER_PROMPTS.map((starter) => (
            <button
              key={starter}
              type="button"
              onClick={() => {
                setPrompt(starter);
                handleRequestProposal(starter);
              }}
              className="text-left px-3 py-2 text-[11px] text-[#141414] bg-[#F5F4F0] hover:bg-[#EBE9E2] border border-[#D8D5CD] transition-colors leading-snug"
            >
              “{starter}”
            </button>
          ))}
        </div>

        {/* Prompt Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleRequestProposal();
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g., Carve lighter porous channels while preserving 500–2000 Hz speech absorption..."
            className="flex-1 px-3.5 py-2.5 text-xs bg-[#FAF9F6] border border-[#141414] text-[#141414] placeholder:text-[#7A7770] focus:outline-none focus:ring-2 focus:ring-[#D4FF38]"
          />
          <button
            type="submit"
            disabled={isLoading || !prompt.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#141414] text-[#D4FF38] hover:bg-[#242321] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Analyzing…
              </>
            ) : (
              <>
                Propose Edits
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </form>

        {/* Error Display (Honest Error Reporting) */}
        {errorMsg && (
          <div className="p-3 border border-red-300 bg-red-50 text-xs text-red-900 flex items-start justify-between gap-3">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-red-700 hover:text-red-950 font-mono text-[11px]"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Confirmation Gate: Proposed Diff + Explanation */}
        {pendingProposal && (
          <div className="border border-[#0F0F0F] bg-[#FAFAFA] p-4 space-y-3">
            <div className="flex items-start justify-between gap-3 border-b border-[#E0E0E0] pb-2.5">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#6E6E6E]">
                  Proposed Mutation — Pending Your Confirmation
                </div>
                <p className="text-xs font-medium text-[#0F0F0F] mt-1 leading-relaxed">
                  {pendingProposal.payload.explanation}
                </p>
              </div>
            </div>

            {patchEntries.length > 0 ? (
              <div className="border border-[#E0E0E0] bg-[#FFFFFF]">
                <table className="w-full text-xs">
                  <thead className="bg-[#F2F2F2] text-[10px] font-mono uppercase text-[#6E6E6E] border-b border-[#E0E0E0]">
                    <tr>
                      <th className="py-1.5 px-3 text-left">Parameter</th>
                      <th className="py-1.5 px-3 text-right">Current</th>
                      <th className="py-1.5 px-3 text-right">Proposed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EBEBEB] font-mono text-[11px]">
                    {patchEntries.map(([key, val]) => {
                      const meta = PARAM_LABELS[key] ?? { label: key, unit: '' };
                      return (
                        <tr key={key}>
                          <td className="py-1.5 px-3 font-sans font-medium text-[#0F0F0F]">
                            {meta.label}
                          </td>
                          <td className="py-1.5 px-3 text-right text-[#6E6E6E] tabular-nums">
                            {getCurrentVal(key)} {meta.unit}
                          </td>
                          <td className="py-1.5 px-3 text-right font-semibold text-[#0F0F0F] bg-[#D4FF38]/40 tabular-nums">
                            {String(val)} {meta.unit}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-[#6E6E6E]">
                No numeric changes required from your current configuration.
              </p>
            )}

            <div className="text-[11px] text-[#6E6E6E] flex flex-wrap items-center justify-between gap-2">
              <span>
                {pendingProposal.payload.recalibratePorosity
                  ? 'Mode: Auto-solve wall threshold t to hit target porosity.'
                  : 'Mode: Direct wall threshold override (actual porosity will recompute).'}
              </span>
              {pendingProposal.payload.safetyNotes && (
                <span className="font-mono text-[10px] text-[#0F0F0F]">
                  {pendingProposal.payload.safetyNotes}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onApplyProposal(
                    pendingProposal.payload.proposedPatch,
                    pendingProposal.payload.recalibratePorosity,
                    pendingProposal.payload.explanation,
                    pendingProposal.userPrompt
                  );
                  setPendingProposal(null);
                  setPrompt('');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#D4FF38] text-[#111111] border border-[#0F0F0F] hover:bg-[#c8f529] transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                Confirm &amp; Apply Changes
              </button>
              <button
                type="button"
                onClick={() => setPendingProposal(null)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#FFFFFF] text-[#0F0F0F] border border-[#E0E0E0] hover:border-[#0F0F0F] transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                Discard
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
