import { evaluateGyroidDesign } from '../engine/acousticsPhysics';
import { buildPanelGeometryWithMetrics } from '../engine/geometryBuilder';
import {
  DesignRequirements,
  GyroidDesignParameters,
  MeshResolution,
} from '../engine/types';

export type WorkerRequest =
  | {
      type: 'BUILD_MESH';
      requestId: number;
      params: GyroidDesignParameters;
      resolution: MeshResolution;
    }
  | {
      type: 'EVALUATE_DESIGN';
      requestId: number;
      id: string;
      name: string;
      params: GyroidDesignParameters;
      requirements: DesignRequirements;
      autoCalibratePorosity: boolean;
    };

export type WorkerResponse =
  | {
      type: 'MESH_RESULT';
      requestId: number;
      positions: Float32Array;
      normals: Float32Array;
      uvs: Float32Array;
      surfaceAreaCm2: number;
    }
  | {
      type: 'EVALUATE_RESULT';
      requestId: number;
      design: ReturnType<typeof evaluateGyroidDesign>;
    }
  | {
      type: 'ERROR';
      requestId: number;
      error: string;
    };

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  try {
    if (msg.type === 'BUILD_MESH') {
      const { geometry, surfaceAreaCm2 } = buildPanelGeometryWithMetrics(
        msg.params,
        msg.resolution
      );
      const posAttr = geometry.getAttribute('position');
      const normAttr = geometry.getAttribute('normal');
      const uvAttr = geometry.getAttribute('uv');

      const positions = new Float32Array(posAttr.array as Float32Array);
      const normals = new Float32Array(normAttr.array as Float32Array);
      const uvs = new Float32Array(uvAttr.array as Float32Array);
      geometry.dispose();

      const response: WorkerResponse = {
        type: 'MESH_RESULT',
        requestId: msg.requestId,
        positions,
        normals,
        uvs,
        surfaceAreaCm2,
      };
      (self as unknown as Worker).postMessage(response, [
        positions.buffer,
        normals.buffer,
        uvs.buffer,
      ]);
      return;
    }

    if (msg.type === 'EVALUATE_DESIGN') {
      const design = evaluateGyroidDesign(
        msg.id,
        msg.name,
        msg.params,
        msg.requirements,
        msg.autoCalibratePorosity
      );
      const response: WorkerResponse = {
        type: 'EVALUATE_RESULT',
        requestId: msg.requestId,
        design,
      };
      (self as unknown as Worker).postMessage(response);
    }
  } catch (err) {
    const response: WorkerResponse = {
      type: 'ERROR',
      requestId: msg.requestId,
      error: err instanceof Error ? err.message : 'Worker geometry computation failed.',
    };
    (self as unknown as Worker).postMessage(response);
  }
};
