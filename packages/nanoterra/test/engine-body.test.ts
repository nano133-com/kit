// "@nano133/nanoterra/engine/body": the body that crosses from the page to an Unreal Engine web game: the kit's character as bytes, and its pose as
// matrices (src/engine/bytes.ts; the game's reader is NanoSkin.cpp in the Nano Page plugin of nano133-com/nano-unreal-starter). The kit runs here as it
// runs in the page. The proof of the pose is three.js itself: a vertex moved by this file's matrices is where three.js puts it. Then `startBody`
// against a fake `window.nanoPage` that keeps what the game would get. No engine and no browser: the frames are run by hand.
import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { createCharacter, DEFAULT_RECORD, diceRecord, HEIGHT, type Character, type LookRecord } from "../src/character/index.js";
import { INK, INK_WIDTH } from "../src/character/toon.js";
import { BODY_MAGIC, bodyBytes, corners, HEAD_LIFT, HEADER_FIELDS, MATRIX_FLOATS, MAX_BONES, MAX_VERTICES, startBody, TOON_FLIP, writeMatrix, writePose } from "../src/engine/body.js";

const OPTIONS = { unitHeight: HEIGHT, inkPixels: 2.6, ink: [0.012, 0.008, 0.03] as const, skipBones: ["shadow"] };
const pad4 = (n: number) => (n + 3) & ~3;
const near = (actual: number, expected: number, within: number, what = "") => assert.ok(Math.abs(actual - expected) <= within, `${what} ${actual} is not within ${within} of ${expected}`);

function meshes(c: Character) {
  const found: Record<string, THREE.SkinnedMesh> = {};
  c.object.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) found[o.name] = o as THREE.SkinnedMesh;
  });
  return { toon: found["character-toon"]!, ink: found["character-ink"] ?? null };
}

/** Reads the bytes as NanoSkin.h says. */
function read(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const head = {
    magic: view.getUint32(0, true),
    size: view.getUint32(4, true),
    bones: view.getUint32(8, true),
    toon: view.getUint32(12, true),
    ink: view.getUint32(16, true),
    unitHeight: view.getFloat32(20, true),
    inkPixels: view.getFloat32(24, true),
    inkColor: [view.getFloat32(28, true), view.getFloat32(32, true), view.getFloat32(36, true)],
    spare: [40, 44, 48, 52, 56, 60].map((at) => view.getUint32(at, true)),
  };
  let at = HEADER_FIELDS * 4;
  const floats = (n: number) => {
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = view.getFloat32(at + i * 4, true);
    at += n * 4;
    return out;
  };
  const raw = (n: number) => {
    const out = bytes.slice(at, at + n);
    at = pad4(at + n);
    return out;
  };
  const toon = { place: floats(head.toon * 3), normal: floats(head.toon * 3), color: raw(head.toon * 4), bone: raw(head.toon * 2), weight: raw(head.toon) };
  const ink = { place: floats(head.ink * 3), normal: floats(head.ink * 3), bone: raw(head.ink * 2), weight: raw(head.ink) };
  return { head, toon, ink, end: at };
}

/** A vertex in a pose, as the game works it out (NanoSkin.cpp, Pose). */
function posed(part: { place: Float32Array; bone: Uint8Array; weight: Uint8Array }, v: number, pose: Float32Array) {
  const p = [part.place[v * 3]!, part.place[v * 3 + 1]!, part.place[v * 3 + 2]!];
  const first = part.weight[v]! / 255;
  const out = [0, 0, 0];
  for (const [bone, share] of [[part.bone[v * 2]!, first], [part.bone[v * 2 + 1]!, 1 - first]] as const) {
    const m = 1 + bone * MATRIX_FLOATS;
    for (let row = 0; row < 3; row++) out[row]! += share * (pose[m + row * 4]! * p[0]! + pose[m + row * 4 + 1]! * p[1]! + pose[m + row * 4 + 2]! * p[2]! + pose[m + row * 4 + 3]!);
  }
  return out;
}

// ---- the body's bytes ----

const first = createCharacter({ quality: "high" });
const firstBytes = bodyBytes(meshes(first), OPTIONS);
const body = read(firstBytes);

test("the body's bytes are a header, the toon mesh and the ink hull, with nothing after them", () => {
  assert.equal(body.head.magic, BODY_MAGIC);
  assert.equal(body.head.size, firstBytes.length);
  assert.equal(body.end, firstBytes.length);
  assert.equal(body.head.bones, 28);
  assert.equal(body.head.toon % 3, 0);
  assert.equal(body.head.ink % 3, 0);
  assert.ok(body.head.toon > 3000);
  assert.ok(body.head.ink > 3000);
  near(body.head.unitHeight, 229, 0.0005);
  near(body.head.inkPixels, 2.6, 0.0005);
  body.head.inkColor.forEach((c, i) => near(c, OPTIONS.ink[i]!, 1e-6));
  assert.deepEqual(body.head.spare, [0, 0, 0, 0, 0, 0], "the six spare fields are zero");
});

test("the body's bytes stay inside what the game takes", () => {
  assert.ok(body.head.bones <= MAX_BONES);
  assert.ok(body.head.toon <= MAX_VERTICES);
  assert.ok(body.head.ink <= MAX_VERTICES);
  for (const part of [body.toon, body.ink]) for (const bone of part.bone) assert.ok(bone < body.head.bones);
  // The plugin's buffer for a body is 4 MiB (NanoPage.cpp, BodySize; the page reads it as window.nanoPage.bodyLimit).
  assert.ok(firstBytes.length < 4 * 1024 * 1024);
});

test("the body stands in the engine's space: centimetres, Z up, feet at the ground, the kit's height", () => {
  let top = -Infinity;
  let low = Infinity;
  let wide = 0;
  for (let v = 0; v < body.head.toon; v++) {
    top = Math.max(top, body.toon.place[v * 3 + 2]!);
    low = Math.min(low, body.toon.place[v * 3 + 2]!);
    wide = Math.max(wide, Math.abs(body.toon.place[v * 3 + 1]!));
  }
  assert.ok(top > 224 && top < 232, `the top is at ${top}`);
  assert.ok(low > -3 && low < 3, `the feet are at ${low}`);
  // The arms hang at the sides (Y), about 0.6 m from the middle.
  assert.ok(wide > 45 && wide < 80, `the widest place is ${wide}`);
});

test("the body leaves the kit's flat shadow disc out (the engine casts a real shadow)", () => {
  const shadow = meshes(first).toon.skeleton.bones.findIndex((b) => b.name === "shadow");
  assert.ok(shadow > 0);
  for (let v = 0; v < body.head.toon; v++) assert.notEqual(body.toon.bone[v * 2], shadow);
  assert.ok(body.head.toon < meshes(first).toon.geometry.getAttribute("position").count);
  // With no bone to leave out, the disc's triangles are in.
  const { skipBones: _, ...withShadow } = OPTIONS;
  assert.ok(read(bodyBytes(meshes(first), withShadow)).head.toon > body.head.toon);
});

test("the body keeps every colour as sRGB bytes with 255 after them", () => {
  for (let v = 0; v < body.head.toon; v++) assert.equal(body.toon.color[v * 4 + 3], 255);
  // The first body's shirt is a strong colour: not every vertex is grey.
  let coloured = 0;
  for (let v = 0; v < body.head.toon; v++) if (Math.abs(body.toon.color[v * 4]! - body.toon.color[v * 4 + 2]!) > 40) coloured++;
  assert.ok(coloured > 100);
});

test("a body with no ink hull (the kit's quality 'low') is the header and the toon mesh", () => {
  const { toon } = meshes(first);
  const bytes = bodyBytes({ toon, ink: null }, OPTIONS);
  const plain = read(bytes);
  assert.equal(plain.head.ink, 0);
  assert.equal(plain.head.toon, body.head.toon);
  assert.equal(plain.end, bytes.length);
  assert.equal(bytes.length, HEADER_FIELDS * 4 + plain.head.toon * 24 + pad4(plain.head.toon * 4) + pad4(plain.head.toon * 2) + pad4(plain.head.toon));
});

test("bodyBytes refuses a body that the game would refuse", () => {
  const { toon } = meshes(first);
  const many = { ...toon, skeleton: { bones: Array.from({ length: MAX_BONES + 1 }, () => ({ name: "b" })) } } as unknown as THREE.SkinnedMesh;
  assert.throws(() => bodyBytes({ toon: many, ink: null }, OPTIONS), RangeError);
});

test("the numbers of the format are the plugin's (NanoSkin.h and NanoSkin.cpp; the starter's tests read the C++ for the same numbers)", () => {
  assert.equal(BODY_MAGIC, 0x31444252, "'RBD1', little-endian");
  assert.equal(new TextDecoder().decode(firstBytes.slice(0, 4)), "RBD1");
  assert.equal(HEADER_FIELDS, 16);
  assert.equal(MAX_BONES, 96);
  assert.equal(MAX_VERTICES, 90000);
  assert.equal(MATRIX_FLOATS, 12);
  assert.equal(TOON_FLIP, false, "measured in the engine: the toon mesh keeps the kit's triangle order, and the hull is turned round");
});

// ---- a matrix for the engine ----

test("a matrix keeps a place: one metre forward (three.js z) is 100 centimetres along X, and left (x) is -Y", () => {
  const out = new Float32Array(12);
  writeMatrix(out, 0, new THREE.Matrix4().makeTranslation(1, 2, 3).elements);
  // (n + 0: a minus zero is a zero here.)
  assert.deepEqual([...out].map((n) => n + 0), [1, 0, 0, 300, 0, 1, 0, -100, 0, 0, 1, 200]);
});

test("a matrix keeps a turn: a turn to the character's left about 'up' is a turn about Z from X to -Y", () => {
  const out = new Float32Array(12);
  // three.js: +90 degrees about y takes forward (z) to left (x).
  writeMatrix(out, 0, new THREE.Matrix4().makeRotationY(Math.PI / 2).elements);
  // The engine: forward (1, 0, 0) goes to the left (0, -1, 0). The first column is where X goes.
  near(out[0]!, 0, 1e-6);
  near(out[4]!, -1, 1e-6);
  near(out[8]!, 0, 1e-6);
});

test("a matrix with a scale makes the turn part larger and leaves the place", () => {
  const out = new Float32Array(12);
  writeMatrix(out, 0, new THREE.Matrix4().makeTranslation(1, 2, 3).elements, 2);
  assert.deepEqual([...out].map((n) => n + 0), [2, 0, 0, 300, 0, 2, 0, -100, 0, 0, 2, 200]);
});

// ---- a pose ----

// A character of every kind, walking: the vertices that this file's numbers give are three.js's own.
let seed = 11;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const records = [undefined, diceRecord(rand), diceRecord(rand), diceRecord(rand), diceRecord(rand)];

for (const [i, record] of records.entries()) {
  test(`a pose moves each vertex to where three.js draws it (character ${i})`, () => {
    const c = createCharacter(record ? { record, quality: "high" } : { quality: "high" });
    for (let step = 0; step < 40; step++) c.update(1 / 60, { speed: 3.5 });
    c.wave();
    c.update(1 / 60, { speed: 3.5 });
    c.object.updateMatrixWorld(true);
    const { toon, ink } = meshes(c);
    const made = read(bodyBytes({ toon, ink }, OPTIONS));
    const pose = writePose(new Float32Array(1 + (toon.skeleton.bones.length + 1) * MATRIX_FLOATS), toon.skeleton, [{ matrix: c.socket("head").matrixWorld.elements }], new THREE.Matrix4());
    assert.equal(pose[0], toon.skeleton.bones.length + 1);

    // The game's vertex i is the kit's vertex order[i] (the shadow disc is out).
    const shadow = new Set([toon.skeleton.bones.findIndex((b) => b.name === "shadow")]);
    const order = corners(toon, TOON_FLIP, shadow);
    assert.equal(order.length, made.head.toon);
    const at = new THREE.Vector3();
    let worst = 0;
    for (let v = 0; v < made.head.toon; v += 5) {
      const mine = posed(made.toon, v, pose);
      // three.js's own answer for that vertex, in the world, then in the engine's space.
      toon.getVertexPosition(order[v]!, at).applyMatrix4(toon.matrixWorld);
      worst = Math.max(worst, Math.hypot(at.z * 100 - mine[0]!, -at.x * 100 - mine[1]!, at.y * 100 - mine[2]!));
    }
    // A weight is one byte (1/255): a vertex between two bones is off by a fraction of a millimetre at most.
    assert.ok(worst < 0.2, `the worst vertex is ${worst} cm off`);
    c.dispose();
  });
}

test("a pose that does not fit is refused", () => {
  const { toon } = meshes(first);
  assert.throws(() => writePose(new Float32Array(1 + toon.skeleton.bones.length * MATRIX_FLOATS), toon.skeleton, [{ matrix: new THREE.Matrix4().elements }], new THREE.Matrix4()), RangeError);
});

// ---- startBody: the page's side of window.nanoPage.body, pose and motion ----

/** The game's half as the page sees it (NanoPage.cpp): it keeps what the page gave. The limits are the plugin's. */
function fakeGame(over: { bodyLimit?: number; poseLimit?: number; motion?: number[] } = {}) {
  const game = {
    bodies: [] as Uint8Array[],
    poses: [] as Float32Array[],
    moving: over.motion ?? [0, 0, 0, 0, 0, 0, 0, 0],
    bodyLimit: over.bodyLimit ?? 4 * 1024 * 1024,
    poseLimit: over.poseLimit ?? 1 + 12 * 100,
    set() {},
    body(bytes: Uint8Array) {
      if (!(bytes instanceof Uint8Array) || bytes.length > game.bodyLimit) return false;
      game.bodies.push(bytes.slice());
      return true;
    },
    pose(floats: Float32Array) {
      if (!(floats instanceof Float32Array) || floats.length > game.poseLimit) return false;
      game.poses.push(floats.slice());
      return true;
    },
    motion: () => new Float32Array(game.moving),
  };
  return game;
}

/** The frames that the page asked for, run by hand. */
const frames: ((now: number) => void)[] = [];
let now = 1000;
/** Runs `count` frames of 1/60 s each. A stopped body asks for no more: the count of frames that ran is the answer. */
function run(count: number): number {
  let ran = 0;
  for (let i = 0; i < count; i++) {
    const frame = frames.shift();
    if (!frame) break;
    now += 1000 / 60;
    frame(now);
    ran++;
  }
  return ran;
}
/** The page for one test: the game (or none), and the engine's canvas with its own pixels in one CSS pixel. */
function pageWith(game: object | undefined, canvas: { width: number; clientWidth: number } | null = null) {
  frames.length = 0;
  Object.assign(globalThis, {
    window: { nanoPage: game, matchMedia: () => ({ matches: false }) },
    document: { querySelector: (what: string) => (what === "canvas" ? canvas : null) },
    requestAnimationFrame: (frame: (now: number) => void) => frames.push(frame),
  });
}
const FIRST = { record: null, shirt: null };
/** The last matrix of a pose: the head's frame. */
const headOf = (pose: Float32Array) => [...pose.slice(pose.length - MATRIX_FLOATS)];
/** How many vertices have this sRGB colour. */
const painted = (bytes: Uint8Array, [r, g, b]: [number, number, number]) => {
  const made = read(bytes);
  let count = 0;
  for (let v = 0; v < made.head.toon; v++) if (made.toon.color[v * 4] === r && made.toon.color[v * 4 + 1] === g && made.toon.color[v * 4 + 2] === b) count++;
  return count;
};

test("startBody: null when the game has no room for a body (no game yet, or a build with the line of state only)", () => {
  pageWith(undefined);
  assert.equal(startBody(FIRST), null);
  pageWith({ set() {} });
  assert.equal(startBody(FIRST), null);
  const { pose: _, ...noPose } = fakeGame();
  pageWith(noPose);
  assert.equal(startBody(FIRST), null);
  pageWith({ ...fakeGame(), poseLimit: 0 });
  assert.equal(startBody(FIRST), null);
  assert.equal(frames.length, 0, "no frame was asked for");
});

test("startBody gives the game the kit's first body at once: the same bytes as bodyBytes, the kit's height and the kit's ink", () => {
  const game = fakeGame();
  pageWith(game);
  const started = startBody(FIRST);
  assert.ok(started);
  assert.equal(game.bodies.length, 1);
  const made = read(game.bodies[0]!);
  assert.equal(made.head.magic, BODY_MAGIC);
  assert.equal(made.head.bones, 28);
  assert.equal(made.head.toon, body.head.toon, "the shadow disc is out");
  assert.equal(made.head.ink, body.head.ink, "quality 'high': the ink hull is in");
  near(made.head.unitHeight, HEIGHT * 100, 0.0005);
  near(made.head.inkPixels, INK_WIDTH, 0.0005, "no canvas on the page: one pixel in a pixel");
  const ink = new THREE.Color(INK);
  [ink.r, ink.g, ink.b].forEach((c, i) => near(made.head.inkColor[i]!, c, 1e-6));
  started.stop();
});

test("startBody counts the ink line in the engine canvas's own pixels, between a half and four", () => {
  for (const [canvas, pixels] of [[{ width: 2560, clientWidth: 1280 }, 2 * INK_WIDTH], [{ width: 1280, clientWidth: 1280 }, INK_WIDTH], [{ width: 100, clientWidth: 1000 }, 0.5 * INK_WIDTH], [{ width: 9000, clientWidth: 1000 }, 4 * INK_WIDTH], [{ width: 300, clientWidth: 0 }, INK_WIDTH]] as const) {
    const game = fakeGame();
    pageWith(game, canvas);
    startBody(FIRST)!.stop();
    near(read(game.bodies[0]!).head.inkPixels, pixels, 0.0005, JSON.stringify(canvas));
  }
});

test("set: a shirt colour paints the body and the game gets the shapes again; null gives the record's own shirt back", () => {
  const game = fakeGame();
  pageWith(game);
  const started = startBody(FIRST)!;
  assert.equal(painted(game.bodies[0]!, [255, 0, 0]), 0);
  assert.equal(started.set({ record: null, shirt: "#ff0000" }), true);
  assert.equal(game.bodies.length, 2);
  assert.ok(painted(game.bodies[1]!, [255, 0, 0]) > 100, "the shirt's vertices are that colour");
  assert.equal(started.set({ record: null, shirt: null }), true);
  assert.deepEqual(game.bodies[2], game.bodies[0], "the first body again, byte for byte");
  started.stop();
});

test("set: another record builds another body; a record that is not whole changes nothing and answers false", () => {
  const game = fakeGame();
  pageWith(game);
  const started = startBody(FIRST)!;
  let other: LookRecord = DEFAULT_RECORD;
  let pick = 5;
  const dice = () => (pick = (pick * 16807) % 2147483647) / 2147483647;
  while (other.base === DEFAULT_RECORD.base) other = diceRecord(dice);
  assert.equal(started.set({ record: other, shirt: null }), true);
  assert.equal(game.bodies.length, 2);
  assert.notDeepEqual(game.bodies[1], game.bodies[0]);
  // The island's 28 bones, and the few more that a look may add (this one has 30): the pose still fits the game's room.
  const bones = read(game.bodies[1]!).head.bones;
  assert.ok(bones >= 28 && bones <= MAX_BONES, `${bones} bones`);
  run(1);
  assert.equal(game.poses[0]![0], bones + 1, "a matrix for each bone, and the head's frame");

  for (const bad of [{ ...other, base: 99 }, { ...other, base: "classic" }, { v: 1 }] as unknown as LookRecord[]) assert.equal(started.set({ record: bad, shirt: null }), false);
  assert.equal(started.set({ record: other, shirt: "not a colour" }), false, "a colour that the kit refuses");
  assert.equal(game.bodies.length, 2, "the game got nothing for them");
  started.stop();
});

test("startBody with a record that is not whole: no body, and the game keeps its own", () => {
  const game = fakeGame();
  pageWith(game);
  assert.equal(startBody({ record: { ...DEFAULT_RECORD, base: 99 } as unknown as LookRecord, shirt: null }), null);
  assert.equal(game.bodies.length, 0);
  assert.equal(frames.length, 0);
});

test("a body larger than the game's room is not sent", () => {
  const game = fakeGame({ bodyLimit: 1000 });
  pageWith(game);
  const started = startBody(FIRST);
  assert.ok(started, "the body is there for a later, smaller look");
  assert.equal(game.bodies.length, 0);
  assert.equal(started.set({ record: null, shirt: "#00ff00" }), false);
  started.stop();
});

test("each frame the game gets one pose: the count, a matrix for each of the 28 bones, and the head's frame", () => {
  const game = fakeGame();
  pageWith(game);
  const started = startBody(FIRST)!;
  assert.equal(frames.length, 1, "one frame is asked for at the start");
  assert.equal(run(3), 3);
  assert.equal(game.poses.length, 3);
  for (const pose of game.poses) {
    assert.equal(pose.length, 1 + 29 * MATRIX_FLOATS);
    assert.equal(pose[0], 29);
    assert.ok(pose.every(Number.isFinite), "the game refuses a pose with a number that is not finite");
    assert.ok(pose.length <= game.poseLimit);
  }
  started.stop();
});

test("a pose that does not fit the game's room is not sent", () => {
  const game = fakeGame({ poseLimit: 1 + 28 * MATRIX_FLOATS });
  pageWith(game);
  const started = startBody(FIRST)!;
  assert.equal(run(3), 3);
  assert.equal(game.poses.length, 0, "29 matrices do not fit 28");
  started.stop();
});

test("the body moves as the game says: the page reads window.nanoPage.motion each frame", () => {
  const poseAfter = (motion: number[]) => {
    const game = fakeGame({ motion });
    pageWith(game);
    const started = startBody(FIRST)!;
    run(30);
    started.stop();
    return game.poses.at(-1)!;
  };
  const still = poseAfter([0, 0, 0]);
  const walks = poseAfter([3.5, 0, 0]);
  const jumps = poseAfter([0, 1, 2]);
  const apart = (a: Float32Array, b: Float32Array) => Math.max(...[...a].map((n, i) => Math.abs(n - b[i]!)));
  assert.ok(apart(still, walks) > 1, "a walk is another pose (centimetres)");
  assert.ok(apart(still, jumps) > 1, "so is a jump");
  assert.deepEqual(poseAfter([0, 0, 0]), still, "the same motion gives the same pose");
});

test("the head's frame: the kit's head socket lifted to the top of the head; `head` changes the lift and the scale", () => {
  const headWith = (options?: Parameters<typeof startBody>[1]) => {
    const game = fakeGame();
    pageWith(game);
    const started = startBody(FIRST, options)!;
    run(1);
    started.stop();
    return headOf(game.poses[0]!);
  };
  const plain = headWith();
  assert.deepEqual(headWith({}), plain);
  assert.deepEqual(headWith({ head: { lift: HEAD_LIFT, scale: 1 } }), plain, "the defaults");
  // The frame is over the head: its place (the fourth number of each row) is above the kit's neck and under the top of the body.
  assert.ok(plain[11]! > 150 && plain[11]! < HEIGHT * 100 + 5, `the frame's height is ${plain[11]} cm`);

  // A larger scale makes the turn part larger and leaves the place.
  const large = headWith({ head: { scale: 0.42 / 0.34 } });
  for (const row of [0, 1, 2]) {
    for (const column of [0, 1, 2]) near(large[row * 4 + column]!, plain[row * 4 + column]! * (0.42 / 0.34), 1e-4);
    near(large[row * 4 + 3]!, plain[row * 4 + 3]!, 1e-4);
  }
  // No lift: the frame is lower (the middle of the head), by the lift in the socket's own size.
  const low = headWith({ head: { lift: 0 } });
  assert.ok(low[11]! < plain[11]! - 10, `${low[11]} is under ${plain[11]}`);
  for (const row of [0, 1, 2]) for (const column of [0, 1, 2]) near(low[row * 4 + column]!, plain[row * 4 + column]!, 1e-6);
});

test("wave: the body waves the kit's wave", () => {
  const poseAfter = (wave: boolean) => {
    const game = fakeGame();
    pageWith(game);
    const started = startBody(FIRST)!;
    if (wave) started.wave();
    run(20);
    started.stop();
    return game.poses.at(-1)!;
  };
  const still = poseAfter(false);
  const apart = Math.max(...[...poseAfter(true)].map((n, i) => Math.abs(n - still[i]!)));
  assert.ok(apart > 5, `the arm moved ${apart} cm`);
});

test("stop takes the body away: the game gets no bytes (it shows its own body again), no more poses, and set answers false", () => {
  const game = fakeGame();
  pageWith(game);
  const started = startBody(FIRST)!;
  run(2);
  started.stop();
  assert.equal(game.bodies.length, 2);
  assert.equal(game.bodies[1]!.length, 0, "an empty body: the page took it away");
  assert.equal(run(5), 1, "the frame that was asked for runs and asks for no more");
  assert.equal(game.poses.length, 2);
  assert.equal(started.set(FIRST), false);
  started.wave();
  assert.equal(game.bodies.length, 2);
});
