import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const FASTAPI_URL = process.env.FASTAPI_URL || process.env.VITE_MYCOFORM_API_URL || '';

interface AssistantRequestBody {
  prompt?: string;
  currentParams?: Record<string, unknown>;
  requirements?: Record<string, unknown>;
  currentMetrics?: Record<string, unknown>;
}

interface RawProposedPatch {
  geometryFamily?: string;
  cellSizeMm?: number;
  surfaceOffsetC?: number;
  wallThresholdT?: number;
  orientationDeg?: number;
  panelLengthMm?: number;
  panelWidthMm?: number;
  panelThicknessMm?: number;
  backingThicknessMm?: number;
  airGapMm?: number;
  moistureContentPct?: number;
  targetPorosityPct?: number;
  substrateId?: string;
  optimizationMode?: string;
  application?: string;
}

const VALID_FAMILIES = new Set(['gyroid', 'schwarz_p', 'diamond']);
const VALID_SUBSTRATES = new Set([
  'trametes_hemp',
  'pleurotus_cardboard',
  'ganoderma_straw',
  'trametes_flax',
]);
const VALID_MODES = new Set(['balanced', 'acoustic_priority', 'lightweight_priority']);
const VALID_APPLICATIONS = new Set(['wall_panel', 'ceiling_panel']);

function clampNum(val: unknown, min: number, max: number, digits = 3): number | undefined {
  if (typeof val !== 'number' || !Number.isFinite(val)) return undefined;
  const clamped = Math.max(min, Math.min(max, val));
  return Number(clamped.toFixed(digits));
}

function sanitizePatch(raw: RawProposedPatch | undefined): RawProposedPatch {
  if (!raw || typeof raw !== 'object') return {};
  const out: RawProposedPatch = {};

  if (typeof raw.geometryFamily === 'string' && VALID_FAMILIES.has(raw.geometryFamily)) {
    out.geometryFamily = raw.geometryFamily;
  }
  if (typeof raw.substrateId === 'string' && VALID_SUBSTRATES.has(raw.substrateId)) {
    out.substrateId = raw.substrateId;
  }
  if (typeof raw.optimizationMode === 'string' && VALID_MODES.has(raw.optimizationMode)) {
    out.optimizationMode = raw.optimizationMode;
  }
  if (typeof raw.application === 'string' && VALID_APPLICATIONS.has(raw.application)) {
    out.application = raw.application;
  }

  const cellSizeMm = clampNum(raw.cellSizeMm, 12, 36, 1);
  if (cellSizeMm !== undefined) out.cellSizeMm = cellSizeMm;

  const surfaceOffsetC = clampNum(raw.surfaceOffsetC, -0.45, 0.45, 3);
  if (surfaceOffsetC !== undefined) out.surfaceOffsetC = surfaceOffsetC;

  const wallThresholdT = clampNum(raw.wallThresholdT, 0.15, 1.15, 4);
  if (wallThresholdT !== undefined) out.wallThresholdT = wallThresholdT;

  const orientationDeg = clampNum(raw.orientationDeg, 0, 45, 1);
  if (orientationDeg !== undefined) out.orientationDeg = orientationDeg;

  const panelLengthMm = clampNum(raw.panelLengthMm, 200, 1200, 0);
  if (panelLengthMm !== undefined) out.panelLengthMm = panelLengthMm;

  const panelWidthMm = clampNum(raw.panelWidthMm, 150, 900, 0);
  if (panelWidthMm !== undefined) out.panelWidthMm = panelWidthMm;

  const panelThicknessMm = clampNum(raw.panelThicknessMm, 18, 60, 0);
  if (panelThicknessMm !== undefined) out.panelThicknessMm = panelThicknessMm;

  const backingThicknessMm = clampNum(raw.backingThicknessMm, 0, 6, 1);
  if (backingThicknessMm !== undefined) out.backingThicknessMm = backingThicknessMm;

  const airGapMm = clampNum(raw.airGapMm, 0, 30, 0);
  if (airGapMm !== undefined) out.airGapMm = airGapMm;

  const moistureContentPct = clampNum(raw.moistureContentPct, 6, 16, 1);
  if (moistureContentPct !== undefined) out.moistureContentPct = moistureContentPct;

  const targetPorosityPct = clampNum(raw.targetPorosityPct, 28, 56, 1);
  if (targetPorosityPct !== undefined) out.targetPorosityPct = targetPorosityPct;

  return out;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      fastApiConfigured: Boolean(FASTAPI_URL),
    });
  });

  app.post('/api/ai-assistant', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as AssistantRequestBody;
    const promptText = typeof body.prompt === 'string' ? body.prompt.trim() : '';

    if (!promptText) {
      res.status(400).json({ error: 'Design request prompt cannot be empty.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured in the server environment. Configure it in Settings > Secrets to enable natural-language geometry proposals.',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const systemInstruction = `You are the MYCOFORM AI Computational Design Assistant for a contemporary sculpture and mycelium acoustic panel studio.
Your job is to translate a designer's natural-language intent into bounded, physically meaningful TPMS parametric modifications.

Strict Parameter Bounds & Physical Roles:
- geometryFamily: "gyroid" | "schwarz_p" | "diamond"
- cellSizeMm: 12..36 (smaller cells increase internal surface-to-volume ratio S/V and viscous drag; larger cells widen pores and reduce mold complexity)
- surfaceOffsetC: -0.45..0.45 (asymmetric level-set offset; non-zero values shift phase tortuosity and directional pore grading)
- wallThresholdT: 0.15..1.15 (half-width thickness of TPMS wall; larger t makes thicker walls & lowers porosity)
- orientationDeg: 0..45 (lattice rotation relative to panel frame)
- panelLengthMm: 200..1200, panelWidthMm: 150..900, panelThicknessMm: 18..60 (deeper panels boost low-mid 250-800 Hz absorption)
- backingThicknessMm: 0..6 (solid rear composite skin; 0 keeps open rear channels)
- airGapMm: 0..30 (rear mounting air plenum; shifts quarter-wave acoustic resonance lower)
- moistureContentPct: 6..16 (ambient hygroscopic equilibrium)
- targetPorosityPct: 28..56 (if changed or recalibratePorosity=true, bisection solves wallThresholdT to match this porosity)
- substrateId: "trametes_hemp" | "pleurotus_cardboard" | "ganoderma_straw" | "trametes_flax"
- optimizationMode: "balanced" | "acoustic_priority" | "lightweight_priority"
- application: "wall_panel" | "ceiling_panel"

Rules:
1. Only include parameters inside proposedPatch that actually need to change relative to the user's request. Leave untouched parameters omitted.
2. If the user asks to change wallThresholdT directly without specifying porosity, set recalibratePorosity=false so their direct wall thickness persists. Otherwise if they change targetPorosityPct or ask for a target porosity, set recalibratePorosity=true.
3. Explain the geometric, acoustic (JCA+TMM 250-4000 Hz), and manufacturability trade-offs concisely and honestly (1-3 crisp sentences).
4. Mention any manufacturability caution in safetyNotes (e.g. minimum mycelium wall thickness < 2.8 mm risk).`;

      const contextPayload = JSON.stringify(
        {
          userRequest: promptText,
          currentParams: body.currentParams ?? {},
          requirements: body.requirements ?? {},
          currentMetrics: body.currentMetrics ?? {},
        },
        null,
        2
      );

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Interpret this studio design modification request and return only the structured JSON proposal:\n${contextPayload}`,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              explanation: {
                type: Type.STRING,
                description:
                  'Concise technical explanation of proposed TPMS geometric changes and acoustic/mass trade-offs.',
              },
              recalibratePorosity: {
                type: Type.BOOLEAN,
                description:
                  'True when wallThresholdT should be solved automatically to match targetPorosityPct; false when modifying wallThresholdT directly.',
              },
              safetyNotes: {
                type: Type.STRING,
                description:
                  'Brief manufacturability or epistemic note (e.g., minimum wall thickness >= 2.8 mm, simulated JCA+TMM note).',
              },
              proposedPatch: {
                type: Type.OBJECT,
                properties: {
                  geometryFamily: { type: Type.STRING },
                  cellSizeMm: { type: Type.NUMBER },
                  surfaceOffsetC: { type: Type.NUMBER },
                  wallThresholdT: { type: Type.NUMBER },
                  orientationDeg: { type: Type.NUMBER },
                  panelLengthMm: { type: Type.NUMBER },
                  panelWidthMm: { type: Type.NUMBER },
                  panelThicknessMm: { type: Type.NUMBER },
                  backingThicknessMm: { type: Type.NUMBER },
                  airGapMm: { type: Type.NUMBER },
                  moistureContentPct: { type: Type.NUMBER },
                  targetPorosityPct: { type: Type.NUMBER },
                  substrateId: { type: Type.STRING },
                  optimizationMode: { type: Type.STRING },
                  application: { type: Type.STRING },
                },
              },
            },
            required: ['explanation', 'recalibratePorosity', 'proposedPatch'],
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Assistant returned an empty response.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        explanation?: string;
        recalibratePorosity?: boolean;
        safetyNotes?: string;
        proposedPatch?: RawProposedPatch;
      };

      const sanitizedPatch = sanitizePatch(parsed.proposedPatch);
      res.json({
        explanation:
          parsed.explanation ??
          'Proposed parametric adjustments computed for your review.',
        recalibratePorosity:
          typeof parsed.recalibratePorosity === 'boolean'
            ? parsed.recalibratePorosity
            : sanitizedPatch.wallThresholdT === undefined,
        safetyNotes:
          parsed.safetyNotes ??
          'Preview values are evaluated via in-browser Marching Tetrahedra + JCA-TMM physics after you confirm.',
        proposedPatch: sanitizedPatch,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gemini assistant request failed.';
      res.status(502).json({ error: message });
    }
  });

  // Optional FastAPI bridge proxy when FASTAPI_URL is configured
  app.use('/api/v1', async (req: Request, res: Response) => {
    if (!FASTAPI_URL) {
      res.status(503).json({ error: 'FastAPI external backend not configured.' });
      return;
    }
    try {
      const target = `${FASTAPI_URL.replace(/\/$/, '')}/api/v1${req.url}`;
      const upstream = await fetch(target, {
        method: req.method,
        headers: { 'Content-Type': 'application/json' },
        body: req.method === 'GET' ? undefined : JSON.stringify(req.body),
      });
      const text = await upstream.text();
      res.status(upstream.status).type('application/json').send(text);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'FastAPI upstream unreachable.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MYCOFORM AI Studio server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MYCOFORM AI server:', err);
  process.exit(1);
});
