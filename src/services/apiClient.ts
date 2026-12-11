import { evaluateGyroidDesign } from '../engine/acousticsPhysics';
import { runMycoformGyroidPipeline } from '../engine/mlPipeline';
import {
  DesignRequirements,
  EvaluatedGyroidDesign,
  GyroidDesignParameters,
  OptimizationRunSummary,
} from '../engine/types';

export interface BackendConnectionStatus {
  apiBaseUrl: string | null;
  executionMode: 'client-physics-surrogate' | 'fastapi-backend';
  backendConnected: boolean;
  note: string;
}

const API_BASE_URL =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_MYCOFORM_API_URL ?? null;

export function getBackendStatus(): BackendConnectionStatus {
  if (!API_BASE_URL) {
    return {
      apiBaseUrl: null,
      executionMode: 'client-physics-surrogate',
      backendConnected: false,
      note: 'Running in-browser JCA+TMM computational geometry & JS surrogate engine. Set VITE_MYCOFORM_API_URL to route calls to Python FastAPI (NumPy/Trimesh/XGBoost/pymoo/SHAP).',
    };
  }
  return {
    apiBaseUrl: API_BASE_URL,
    executionMode: 'fastapi-backend',
    backendConnected: true,
    note: `Configured for Python FastAPI service at ${API_BASE_URL} with automatic client-side physics fallback if unreachable.`,
  };
}

/**
 * Generates and measures a single parameterized TPMS mycelium component.
 * Routes to Python FastAPI (`POST /api/v1/geometry/generate`) when configured and reachable,
 * otherwise executes the client-side Marching Tetrahedra + JCA+TMM evaluator.
 */
export async function generateDesignViaService(
  id: string,
  name: string,
  params: GyroidDesignParameters,
  requirements: DesignRequirements,
  autoCalibrate = true
): Promise<{ design: EvaluatedGyroidDesign; executionMode: BackendConnectionStatus['executionMode'] }> {
  if (API_BASE_URL) {
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/geometry/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, name, params, requirements, autoCalibrate }),
      });
      if (res.ok) {
        const data = (await res.json()) as EvaluatedGyroidDesign;
        return { design: data, executionMode: 'fastapi-backend' };
      }
    } catch {
      // Fallback transparently to client-side geometry + physics engine
    }
  }
  const design = evaluateGyroidDesign(id, name, params, requirements, autoCalibrate);
  return { design, executionMode: 'client-physics-surrogate' };
}

/**
 * Runs multi-objective NSGA-II optimization and surrogate benchmarking.
 * Routes to Python FastAPI (`POST /api/v1/optimize/nsga2`) when configured and reachable,
 * otherwise executes the in-browser NSGA-II + XGBoost/RF/SVR pipeline.
 */
export async function runOptimizationViaService(
  requirements: DesignRequirements,
  seed: number
): Promise<{ summary: OptimizationRunSummary; executionMode: BackendConnectionStatus['executionMode'] }> {
  if (API_BASE_URL) {
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/optimize/nsga2`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requirements, seed }),
      });
      if (res.ok) {
        const data = (await res.json()) as OptimizationRunSummary;
        return { summary: data, executionMode: 'fastapi-backend' };
      }
    } catch {
      // Fallback transparently to client-side NSGA-II pipeline
    }
  }
  const summary = runMycoformGyroidPipeline(requirements, seed);
  return { summary, executionMode: 'client-physics-surrogate' };
}
