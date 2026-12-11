import * as THREE from 'three';
import { evaluateGyroidDesign } from '../engine/acousticsPhysics';
import { buildPanelGeometryWithMetrics } from '../engine/geometryBuilder';
import {
  DesignRequirements,
  EvaluatedGyroidDesign,
  GyroidDesignParameters,
  MeshResolution,
} from '../engine/types';
import type { WorkerRequest, WorkerResponse } from '../workers/tpmsWorker';

let workerInstance: Worker | null = null;
let nextRequestId = 1;

interface PendingEntry {
  resolve: (value: WorkerResponse) => void;
  reject: (reason?: unknown) => void;
}

const pending = new Map<number, PendingEntry>();

function getWorker(): Worker | null {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') {
    return null;
  }
  if (!workerInstance) {
    try {
      workerInstance = new Worker(new URL('../workers/tpmsWorker.ts', import.meta.url), {
        type: 'module',
      });
      workerInstance.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const res = event.data;
        const entry = pending.get(res.requestId);
        if (!entry) return;
        pending.delete(res.requestId);
        if (res.type === 'ERROR') {
          entry.reject(new Error(res.error));
        } else {
          entry.resolve(res);
        }
      };
      workerInstance.onerror = (err) => {
        for (const entry of pending.values()) {
          entry.reject(err);
        }
        pending.clear();
        workerInstance = null;
      };
    } catch {
      workerInstance = null;
    }
  }
  return workerInstance;
}

export async function buildPanelGeometryAsync(
  params: GyroidDesignParameters,
  resolution: MeshResolution
): Promise<{ geometry: THREE.BufferGeometry; surfaceAreaCm2: number }> {
  const worker = getWorker();
  if (!worker) {
    return buildPanelGeometryWithMetrics(params, resolution);
  }

  const requestId = nextRequestId++;
  const req: WorkerRequest = {
    type: 'BUILD_MESH',
    requestId,
    params,
    resolution,
  };

  try {
    const res = (await new Promise<WorkerResponse>((resolve, reject) => {
      pending.set(requestId, { resolve, reject });
      worker.postMessage(req);
    })) as Extract<WorkerResponse, { type: 'MESH_RESULT' }>;

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(res.positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(res.normals, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(res.uvs, 2));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return {
      geometry,
      surfaceAreaCm2: res.surfaceAreaCm2,
    };
  } catch {
    return buildPanelGeometryWithMetrics(params, resolution);
  }
}

export async function evaluateGyroidDesignAsync(
  id: string,
  name: string,
  params: GyroidDesignParameters,
  requirements: DesignRequirements,
  autoCalibratePorosity = true
): Promise<EvaluatedGyroidDesign> {
  const worker = getWorker();
  if (!worker) {
    return evaluateGyroidDesign(id, name, params, requirements, autoCalibratePorosity);
  }

  const requestId = nextRequestId++;
  const req: WorkerRequest = {
    type: 'EVALUATE_DESIGN',
    requestId,
    id,
    name,
    params,
    requirements,
    autoCalibratePorosity,
  };

  try {
    const res = (await new Promise<WorkerResponse>((resolve, reject) => {
      pending.set(requestId, { resolve, reject });
      worker.postMessage(req);
    })) as Extract<WorkerResponse, { type: 'EVALUATE_RESULT' }>;
    return res.design;
  } catch {
    return evaluateGyroidDesign(id, name, params, requirements, autoCalibratePorosity);
  }
}
