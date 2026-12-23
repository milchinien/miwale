import * as THREE from 'three';
import { Builder } from '../core/assets.js';
import { PARENT } from './reloads.js';
import meshes, { palette } from './weaponMeshes.js';

// Grip and muzzle positions along the Blender model in cm.
function gun(id, name, grip, muzzle, sight, mag, rate, dmg, recoil, pellets = 1) {
  return { id, name, grip, muzzle, sight, mag, rate, dmg, recoil, pellets };
}
export const guns = [
  gun('G17', 'Glock 17', 3, 19.3, 2, 17, 6, 24, 1),
  gun('Eagle', 'Desert Eagle', 3, 26.5, 3.1, 7, 3, 62, 1.65),
  gun('Python', 'Colt Python', 3, 26.5, 3.6, 6, 3.5, 54, 1.4),
  gun('MP5', 'MP5', 30, 69, 4.9, 30, 13, 16, .55),
  gun('AK47', 'AK-47', 30, 88, 4.3, 30, 10, 29, .95),
  gun('Garand', 'M1 Garand', 29, 104, 3.6, 8, 4, 55, 1.25),
  gun('Model 70', 'Winchester Model 70', 29, 110, 3.2, 5, 1.5, 95, 1.45),
  gun('AWM', 'AWM', 26, 116, 10.6, 5, 1, 165, 1.9),
  gun('870', 'Remington 870', 29, 103.5, 2, 8, 1.5, 14, 1.55, 8),
  gun('Double', 'Double Barrel', 29, 107, 2, 2, 4, 16, 1.85, 10),
  gun('M249', 'M249', 30, 103, 7.3, 100, 14, 21, .8),
];

export function viewModel(spec, material) {
  const root = new THREE.Group(), parts = {};
  const scale = spec.grip < 10 ? (spec.id === 'G17' ? 2.95 : 2.35) : 1.52;
  root.scale.setScalar(scale);
  root.position.set(0, .068, .068 + spec.grip * scale / 100);
  for (const [part, batches] of Object.entries(meshes[spec.id])) {
    const b = new Builder(spec.id + part);
    for (const [color, [vertices, indices]] of Object.entries(batches)) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      g.setIndex(indices);
      const wood = ['wood', 'grain', 'honey'].includes(color);
      b.l(wood ? 'bretter' : 'metall', 320 * scale).add(g, '#' + palette[color]);
    }
    const mesh = new THREE.Mesh(b.geo(), material);
    mesh.name = part; mesh.matrixAutoUpdate = false;
    root.add(mesh);
    parts[part] = mesh;
  }
  // Das alte Magazin fliegt weg, während das neue schon hochkommt
  if (parts.Magazine && !parts.Belt) { parts.Old = new THREE.Mesh(parts.Magazine.geometry, material); parts.Old.matrixAutoUpdate = false; root.add(parts.Old); }
  // Eltern vor Kindern
  const order = Object.keys(parts).sort((a, b) => (PARENT[a] ? 1 : 0) - (PARENT[b] ? 1 : 0));
  return { root, parts, scale, order };
}
