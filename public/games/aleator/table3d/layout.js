// Aleator 3D table – shared geometry (port of UE AleatorTable3DLayout.h).
// World units = cm of the UE scene; a die is a 16-unit cube. three.js axes: +x right, +y up, +z toward the camera.
// UE (X away, Y right, Z up) maps to three (x = Y, y = Z, z = -X).
import { THREE } from './vendor/vendor.js';

export const DIE = 16, DIE_H = 8, BEVEL = DIE * 0.12;

// tray (inner felt) and rim: a compact felt holding the dice row in front and the cup in the back-left corner
export const FELT_HX = 66, FELT_HZ = 27;
export const RIM_W = 6, RIM_H = 4, TRAY_BOTTOM = -5;
export const STAIR = 1.5, STAIR_STEPS = 2;
export const OUT_HX = FELT_HX + RIM_W, OUT_HZ = FELT_HZ + RIM_W;

// dice row in front of the cup (row of 5 centred, 6 dice closer together)
export const SLOT_Z = 13;
export const slotGap = (n) => (n > 5 ? 21 : 24);
export const slotPos = (i, n) => new THREE.Vector3((i - (n - 1) / 2) * slotGap(n), DIE_H, SLOT_Z);

// cup (lathe, #9A4E2C) in the back-left corner, tips toward the dice row
export const CUP_BASE = new THREE.Vector3(-54, 0, -13);
export const CUP_HEIGHT = 19, CUP_R_TOP = 9.5, CUP_R_BOTTOM = 7.5, CUP_TIP_DEG = 75;
export function cupDir() {
  const d = new THREE.Vector3(0, 0, SLOT_Z).sub(CUP_BASE); d.y = 0;
  return d.normalize();
}
/** Cup mouth centre when fully tipped, and the pour direction. */
export function cupMouth() {
  const dir = cupDir(), up = new THREE.Vector3(0, 1, 0);
  const a = THREE.MathUtils.degToRad(CUP_TIP_DEG), c = Math.cos(a), s = Math.sin(a);
  // vector pivot -> mouth = (-dir * rBottom + up * height), rotated by the tip about side = up x dir
  const along = -CUP_R_BOTTOM * c + CUP_HEIGHT * s, high = CUP_R_BOTTOM * s + CUP_HEIGHT * c;
  const mouth = CUP_BASE.clone().addScaledVector(dir, CUP_R_BOTTOM + along).addScaledVector(up, high);
  return { mouth, dir };
}

// physics (presentation only; outcomes come from the rules)
export const GRAVITY = -2900;
export const SIM_DT = 0.02;            // recording rate (50 Hz), two solver substeps inside
// highest a thrown die's centre may reach along the camera's up axis (frame top = +32 units incl. the focus shift)
export const UP_Y = Math.cos(56 * Math.PI / 180), UP_Z = -Math.sin(56 * Math.PI / 180);
export const MAX_SCREEN_UP = 22;

// timing budget (master spec §6.2): roll <= 1.2 s, reroll <= 0.8 s
export const CUP_TIP_TIME = 0.14, RELEASE_STAGGER = 0.04, GLIDE_TIME = 0.25;
export const HOP_STAGGER = 0.02, HOP_GLIDE_TIME = 0.2;
export const ROLL_BUDGET = 1.2, REROLL_BUDGET = 0.8;

// camera: orthographic, pitched -56 deg, 4.4 virtual px per world unit for the 660 x 312 dice window
export const PITCH_DEG = 56;
export const PX_PER_UNIT = 4.4;

// props
export const PILE_CENTRE = new THREE.Vector3(30, 0, -15);
export const LAMP_FOOT = new THREE.Vector3(OUT_HX - RIM_W * 0.5, RIM_H, -6);
