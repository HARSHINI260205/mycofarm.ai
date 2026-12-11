import * as THREE from 'three';
import { buildGyroidBufferGeometry } from './gyroidGenerator';
import { GyroidDesignParameters } from './types';

/**
 * Generates both the 3D Gyroid Panel BufferGeometry and a 2-Part Perimeter Casting Frame
 * for visualization and CAD export.
 */
export function buildPanelGeometryWithMetrics(
  params: GyroidDesignParameters,
  resolution: 'drag_preview' | 'preview' | 'export' = 'preview'
): { geometry: THREE.BufferGeometry; surfaceAreaCm2: number } {
  if (resolution === 'export') {
    return buildGyroidBufferGeometry(params, 56, 28, 12);
  }
  if (resolution === 'drag_preview') {
    return buildGyroidBufferGeometry(params, 26, 13, 6);
  }
  return buildGyroidBufferGeometry(params, 42, 21, 10);
}

/**
 * Generates a reusable perimeter mold frame around the L x W x H gyroid panel
 */
export function buildMoldFrameGeometry(params: GyroidDesignParameters): THREE.BufferGeometry {
  const scale = 0.01;
  const L = params.panelLengthMm * scale;
  const W = params.panelWidthMm * scale;
  const H = params.panelThicknessMm * scale;
  const wall = 0.14; // 14 mm mold collar wall

  const outerShape = new THREE.Shape();
  outerShape.moveTo(-L / 2 - wall, -W / 2 - wall);
  outerShape.lineTo(L / 2 + wall, -W / 2 - wall);
  outerShape.lineTo(L / 2 + wall, W / 2 + wall);
  outerShape.lineTo(-L / 2 - wall, W / 2 + wall);
  outerShape.closePath();

  const innerHole = new THREE.Path();
  innerHole.moveTo(-L / 2, -W / 2);
  innerHole.lineTo(-L / 2, W / 2);
  innerHole.lineTo(L / 2, W / 2);
  innerHole.lineTo(L / 2, -W / 2);
  innerHole.closePath();
  outerShape.holes.push(innerHole);

  const geom = new THREE.ExtrudeGeometry(outerShape, {
    depth: H + 0.08,
    bevelEnabled: false,
  });
  geom.rotateX(-Math.PI / 2);
  geom.translate(0, 0, 0);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Serializes a BufferGeometry into IEEE Binary STL in millimeters (100x scene units)
 */
export function geometryToBinarySTL(geometry: THREE.BufferGeometry): Blob {
  const nonIndexed = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = nonIndexed.getAttribute('position');
  const triCount = Math.floor(pos.count / 3);
  const bufferLength = 84 + triCount * 50;
  const arrayBuffer = new ArrayBuffer(bufferLength);
  const view = new DataView(arrayBuffer);

  const header = 'MYCOFORM AI Gyroid Panel Watertight STL (mm)';
  for (let i = 0; i < Math.min(80, header.length); i++) {
    view.setUint8(i, header.charCodeAt(i));
  }
  view.setUint32(80, triCount, true);

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const cb = new THREE.Vector3();
  const ab = new THREE.Vector3();

  let offset = 84;
  const mmScale = 100;

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3;
    vA.fromBufferAttribute(pos, i0).multiplyScalar(mmScale);
    vB.fromBufferAttribute(pos, i0 + 1).multiplyScalar(mmScale);
    vC.fromBufferAttribute(pos, i0 + 2).multiplyScalar(mmScale);

    cb.subVectors(vC, vB);
    ab.subVectors(vA, vB);
    cb.cross(ab).normalize();

    view.setFloat32(offset, cb.x, true);
    view.setFloat32(offset + 4, cb.y, true);
    view.setFloat32(offset + 8, cb.z, true);

    view.setFloat32(offset + 12, vA.x, true);
    view.setFloat32(offset + 16, vA.y, true);
    view.setFloat32(offset + 20, vA.z, true);

    view.setFloat32(offset + 24, vB.x, true);
    view.setFloat32(offset + 28, vB.y, true);
    view.setFloat32(offset + 32, vB.z, true);

    view.setFloat32(offset + 36, vC.x, true);
    view.setFloat32(offset + 40, vC.y, true);
    view.setFloat32(offset + 44, vC.z, true);

    view.setUint16(offset + 48, 0, true);
    offset += 50;
  }

  if (nonIndexed !== geometry) nonIndexed.dispose();
  return new Blob([arrayBuffer], { type: 'application/octet-stream' });
}

/**
 * Exports a BufferGeometry as Wavefront .OBJ text in millimeters
 */
export function geometryToOBJ(geometry: THREE.BufferGeometry, objectName = 'MYCOFORM_Gyroid'): Blob {
  const nonIndexed = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = nonIndexed.getAttribute('position');
  const lines: string[] = [`# MYCOFORM AI Gyroid Mesh (units: mm)`, `o ${objectName}`];
  const mmScale = 100;

  for (let i = 0; i < pos.count; i++) {
    const x = (pos.getX(i) * mmScale).toFixed(3);
    const y = (pos.getY(i) * mmScale).toFixed(3);
    const z = (pos.getZ(i) * mmScale).toFixed(3);
    lines.push(`v ${x} ${y} ${z}`);
  }
  const triCount = Math.floor(pos.count / 3);
  for (let t = 0; t < triCount; t++) {
    const i1 = t * 3 + 1;
    lines.push(`f ${i1} ${i1 + 1} ${i1 + 2}`);
  }

  if (nonIndexed !== geometry) nonIndexed.dispose();
  return new Blob([lines.join('\n')], { type: 'text/plain' });
}
