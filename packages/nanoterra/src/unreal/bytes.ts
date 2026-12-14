// The kit's character (../character), as the bytes that the game's C++ reads (NanoSkin.h in the Nano Page plugin: the folder Plugins/NanoPage of
// nano133-com/nano-unreal-starter). A part of "@nano133/nanoterra/unreal/body".
//
// The kit builds a character in the page with three.js: one skinned mesh with a colour on each vertex, one skinned hull
// for the ink line, and a skeleton. The game is Unreal Engine, so nothing of three.js draws here. This file turns the
// kit's shapes into plain numbers ONCE (`bodyBytes`), and the kit's pose into one matrix a bone EACH FRAME (`writePose`).
// The game does the rest: it moves each vertex by its two bones and draws.
//
// Every change of space is done here, so that the game only copies numbers:
//   three.js   x to the character's left, y up, z forward, metres
//   the engine X forward, Y to the right, Z up, centimetres
//
// The bytes (little-endian):
//   16 fields of 4 bytes: 'RBD1', the byte count, the bones, the toon vertices, the ink vertices, the height of the kit's first body in centimetres,
//     the ink line's width in pixels, the ink's colour (3 floats, linear), 6 spare.
//   the toon mesh:  places (3 floats a vertex), normals (3 floats), colours (4 bytes: sRGB and 255), bones (2 bytes), the first bone's weight
//                   (1 byte; the second has the rest)
//   the ink hull:   places, normals, bones, weight
//   Each run of bytes ends on a multiple of 4. Three vertices are one triangle, in the order given.
//
// This file names three.js for its types only: the meshes come from the caller.

import type * as THREE from "three";

/** 'RBD1' as a little-endian number. */
export const BODY_MAGIC = 0x31444252;
export const HEADER_FIELDS = 16;
/** The game refuses more (NanoSkin.h in the Nano Page plugin). */
export const MAX_BONES = 96;
export const MAX_VERTICES = 90000;
/** A pose's numbers a matrix: three rows of a 3 x 4. */
export const MATRIX_FLOATS = 12;

/** Centimetres in a metre. */
const CM = 100;
// The engine's axis i is the three.js axis AXIS[i], with the sign SIGN[i]: X = z, Y = -x, Z = y.
const AXIS = [2, 0, 1] as const;
const SIGN = [1, -1, 1] as const;

/** False: the toon mesh keeps the kit's triangle order, and the ink hull is turned round. See bodyBytes. */
export const TOON_FLIP = false;

const pad4 = (n: number) => (n + 3) & ~3;
const srgbByte = (linear: number) => {
  const c = Math.min(1, Math.max(0, linear));
  return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055));
};

export type BodyParts = {
  /** The kit's toon mesh: places, normals, colours (linear), and two bones a vertex. */
  toon: THREE.SkinnedMesh;
  /** The kit's ink hull, or null (the kit's quality "low"). */
  ink: THREE.SkinnedMesh | null;
};

export type BodyBytesOptions = {
  /** The height of the kit's first body in metres (the kit's HEIGHT): the game scales the drawing so that this fills its capsule. */
  unitHeight: number;
  /** The ink line's width in the screen's own pixels. */
  inkPixels: number;
  /** The ink's colour, linear, 0 to 1. */
  ink: readonly [number, number, number];
  /** Bones whose triangles the game does not draw. The kit's flat shadow disc is one: the engine casts a real shadow. */
  skipBones?: readonly string[];
};

type Run = { place: Float32Array; normal: Float32Array; color: Uint8Array | null; bone: Uint8Array; weight: Uint8Array; count: number };

/** The bone with the most weight on a vertex, the next one, and the first one's share of the two. */
function twoBones(mesh: THREE.SkinnedMesh, v: number) {
  const si = mesh.geometry.getAttribute("skinIndex");
  const sw = mesh.geometry.getAttribute("skinWeight");
  let a = 0;
  let b = -1;
  for (let k = 1; k < 4; k++) if (sw.getComponent(v, k) > sw.getComponent(v, a)) a = k;
  for (let k = 0; k < 4; k++) if (k !== a && sw.getComponent(v, k) > 0 && (b < 0 || sw.getComponent(v, k) > sw.getComponent(v, b))) b = k;
  const wa = sw.getComponent(v, a);
  const wb = b < 0 ? 0 : sw.getComponent(v, b);
  return { a: si.getComponent(v, a), b: b < 0 ? si.getComponent(v, a) : si.getComponent(v, b), first: wa + wb > 0 ? wa / (wa + wb) : 1 };
}

/**
 * The vertices of a mesh in the order that the game gets them: three for each triangle that is kept. `flip` turns each
 * triangle round; a triangle with a vertex on a bone of `skip` is left out.
 */
export function corners(mesh: THREE.SkinnedMesh, flip: boolean, skip: ReadonlySet<number>): number[] {
  const index = mesh.geometry.getIndex();
  const count = index ? index.count : mesh.geometry.getAttribute("position").count;
  const corner = (i: number) => (index ? index.getX(i) : i);
  const keep: number[] = [];
  for (let t = 0; t + 2 < count; t += 3) {
    const tri = [corner(t), corner(t + 1), corner(t + 2)] as const;
    if (tri.some((v) => skip.has(twoBones(mesh, v).a))) continue;
    if (flip) keep.push(tri[0], tri[2], tri[1]);
    else keep.push(tri[0], tri[1], tri[2]);
  }
  return keep;
}

/** One mesh as runs of numbers in the engine's space. */
function runOf(mesh: THREE.SkinnedMesh, withColor: boolean, flip: boolean, skip: ReadonlySet<number>): Run {
  const g = mesh.geometry;
  const pos = g.getAttribute("position");
  const nor = g.getAttribute("normal");
  const col = withColor ? g.getAttribute("color") : null;
  const two = (v: number) => twoBones(mesh, v);
  const keep = corners(mesh, flip, skip);

  const count = keep.length;
  const run: Run = { place: new Float32Array(count * 3), normal: new Float32Array(count * 3), color: col ? new Uint8Array(count * 4) : null, bone: new Uint8Array(count * 2), weight: new Uint8Array(count), count };
  keep.forEach((v, i) => {
    for (let axis = 0; axis < 3; axis++) {
      run.place[i * 3 + axis] = SIGN[axis]! * pos.getComponent(v, AXIS[axis]!) * CM;
      run.normal[i * 3 + axis] = SIGN[axis]! * nor.getComponent(v, AXIS[axis]!);
    }
    if (col && run.color) {
      for (let c = 0; c < 3; c++) run.color[i * 4 + c] = srgbByte(col.getComponent(v, c));
      run.color[i * 4 + 3] = 255;
    }
    const bones = two(v);
    run.bone[i * 2] = bones.a;
    run.bone[i * 2 + 1] = bones.b;
    run.weight[i] = Math.round(255 * bones.first);
  });
  return run;
}

/**
 * The bytes of a body: a header of 16 fields, the toon mesh, the ink hull. Throws when the body is larger than the game
 * takes (more than 96 bones or 90,000 vertices a mesh): the game would refuse it.
 */
export function bodyBytes(parts: BodyParts, options: BodyBytesOptions): Uint8Array {
  const bones = parts.toon.skeleton.bones;
  const skip = new Set((options.skipBones ?? []).map((name) => bones.findIndex((b) => b.name === name)).filter((i) => i >= 0));
  // Which way round a triangle goes was MEASURED in the engine (web build 3), not reasoned: with the kit's own order the
  // toon mesh shows its front, and the hull, turned round, shows its back (the kit draws the hull with THREE.BackSide).
  // The other way round, the hull covered the whole body in ink.
  const toon = runOf(parts.toon, true, TOON_FLIP, skip);
  const ink = parts.ink ? runOf(parts.ink, false, !TOON_FLIP, skip) : null;
  const inkCount = ink ? ink.count : 0;
  if (bones.length < 1 || bones.length > MAX_BONES) throw new RangeError(`a body of ${bones.length} bones: the game takes 1 to ${MAX_BONES}`);
  if (toon.count < 3 || toon.count > MAX_VERTICES || inkCount > MAX_VERTICES) throw new RangeError(`a body of ${toon.count} and ${inkCount} vertices: the game takes ${MAX_VERTICES} a mesh`);

  const size =
    HEADER_FIELDS * 4 + toon.count * 24 + pad4(toon.count * 4) + pad4(toon.count * 2) + pad4(toon.count) + inkCount * 24 + pad4(inkCount * 2) + pad4(inkCount);
  const buffer = new ArrayBuffer(size);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  view.setUint32(0, BODY_MAGIC, true);
  view.setUint32(4, size, true);
  view.setUint32(8, bones.length, true);
  view.setUint32(12, toon.count, true);
  view.setUint32(16, inkCount, true);
  view.setFloat32(20, options.unitHeight * CM, true);
  view.setFloat32(24, options.inkPixels, true);
  options.ink.forEach((c, i) => view.setFloat32(28 + i * 4, c, true));

  let at = HEADER_FIELDS * 4;
  const floats = (values: Float32Array) => {
    for (let i = 0; i < values.length; i++) view.setFloat32(at + i * 4, values[i]!, true);
    at += values.length * 4;
  };
  const raw = (values: Uint8Array) => {
    bytes.set(values, at);
    at = pad4(at + values.length);
  };
  floats(toon.place);
  floats(toon.normal);
  raw(toon.color!);
  raw(toon.bone);
  raw(toon.weight);
  if (ink) {
    floats(ink.place);
    floats(ink.normal);
    raw(ink.bone);
    raw(ink.weight);
  }
  return bytes;
}

/**
 * Writes a three.js matrix (its 16 `elements`, column by column) as 12 numbers in the engine's space: the three rows of
 * a 3 x 4 that moves a place in centimetres. `scale` makes the turn part larger (a hat made for another head).
 */
export function writeMatrix(out: Float32Array, at: number, e: ArrayLike<number>, scale = 1): void {
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 3; column++) {
      // The engine's row and column are three.js's AXIS[row] and AXIS[column]; elements keep a column in each run of 4.
      out[at + row * 4 + column] = SIGN[row]! * SIGN[column]! * e[AXIS[column]! * 4 + AXIS[row]!]! * scale;
    }
    out[at + row * 4 + 3] = SIGN[row]! * e[12 + AXIS[row]!]! * CM;
  }
}

/**
 * The pose now: the count of matrices, then 12 numbers for each bone, then for each of `frames` (a hat's frame, say).
 * A bone's matrix moves a vertex from its place at rest to its place in the pose: the bone's world matrix times the
 * skeleton's inverse for it. Call `object.updateMatrixWorld(true)` on the character first.
 */
export function writePose(out: Float32Array, skeleton: THREE.Skeleton, frames: readonly { matrix: ArrayLike<number>; scale?: number }[], scratch: THREE.Matrix4): Float32Array {
  const count = skeleton.bones.length + frames.length;
  if (out.length < 1 + count * MATRIX_FLOATS) throw new RangeError("the pose does not fit");
  out[0] = count;
  skeleton.bones.forEach((bone, i) => {
    scratch.multiplyMatrices(bone.matrixWorld, skeleton.boneInverses[i]!);
    writeMatrix(out, 1 + i * MATRIX_FLOATS, scratch.elements);
  });
  frames.forEach((frame, i) => writeMatrix(out, 1 + (skeleton.bones.length + i) * MATRIX_FLOATS, frame.matrix, frame.scale ?? 1));
  return out;
}
