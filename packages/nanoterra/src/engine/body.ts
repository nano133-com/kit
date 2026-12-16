// "@nano133/nanoterra/engine/body": the player's body in an Unreal Engine web game: the kit's character, built in the page and drawn by the game.
//
//   import { startBody } from "@nano133/nanoterra/engine/body";      // load it with import(), after the game is on the page
//   const body = startBody({ record: null, shirt: "#4aa8ff" });       // null: this game build draws no body of the page
//   body?.set({ record, shirt });  body?.wave();  body?.stop();
//
// It is the body that a player has on Nanoterra (a `record`: the kit's whole character as small whole numbers on closed lists). A visitor with no
// record gets the kit's first body. The kit's own code builds the shapes and moves the bones here, exactly as in a three.js game; the engine only
// draws them (bytes.ts says how they cross over). The game's half is the Nano Page plugin's body component (UNanoBodyComponent, NanoSkin.h): C++ that
// stays in nano133-com/nano-unreal-starter.
//
// A body is a drawing and nothing more: no collision and no mass. Keep the actor's collider, weight, speed and jump the same for every body.
//
// This path loads Three.js and the kit's character (in the starter's build the chunk is 395 kB, 99 kB gzip). A game with its own character never
// imports it, and a game with the kit's character loads it with import() after the game is on the page, so that it never slows the first screen. The bridge with no Three.js is "@nano133/nanoterra/engine".

import * as THREE from "three";
import { createCharacter, DEFAULT_RECORD, HEIGHT, recordProblem, type Character, type LookRecord } from "../character/index.js";
import type { SocketName } from "../character/sockets.js";
import { INK, INK_WIDTH } from "../character/toon.js";
import { bodyBytes, MATRIX_FLOATS, writePose } from "./bytes.js";

export { BODY_MAGIC, bodyBytes, corners, HEADER_FIELDS, MATRIX_FLOATS, MAX_BONES, MAX_VERTICES, TOON_FLIP, writeMatrix, writePose, type BodyBytesOptions, type BodyParts } from "./bytes.js";

/** What the game puts on the page for a body (the Nano Page plugin, NanoPage.cpp). */
type NanoBodyPage = {
  body(bytes: Uint8Array): boolean;
  pose(floats: Float32Array): boolean;
  /** Metres a second over the ground, 1 in the air, metres a second up: for a body of the kit's own size. */
  motion(): Float32Array;
  bodyLimit: number;
  poseLimit: number;
};
const page = () => (window as unknown as { nanoPage?: Partial<NanoBodyPage> }).nanoPage;

/**
 * The engine's pixels in one CSS pixel. The engine chooses its own canvas size (on Unreal Engine 5.9.0 it is the CSS size, not
 * the screen's), so the width that the game gets is counted in the canvas's own pixels. The page's first canvas is the engine's.
 */
function canvasScale(): number {
  const canvas = document.querySelector("canvas");
  const wide = canvas?.clientWidth ?? 0;
  return canvas && wide > 0 ? Math.min(Math.max(canvas.width / wide, 0.5), 4) : 1;
}

/** From the middle of the head (the kit's head socket) up to the top of the head, in the socket's own metres. */
export const HEAD_LIFT = 0.3;

export type BodyLook = {
  /** The player's Nanoterra character, or none: the kit's first body. */
  record: LookRecord | null;
  /** The shirt's colour, "#rrggbb": the worn look's body colour. Null: the record's own shirt. */
  shirt: string | null;
};

export type StartBodyOptions = {
  /**
   * The head's frame, which the game gets after the bones in each pose (the plugin's `UNanoBodyComponent::Head()`: a hat hangs on it). It is the
   * kit's head socket (round the middle of the head), lifted by `lift` metres of the socket (default HEAD_LIFT: the top of the head) and made
   * `scale` times larger (default 1). The starter's hats are made for a smaller head than the kit's, and it gives `scale: 0.42 / 0.34`.
   */
  head?: { lift?: number; scale?: number };
  /**
   * More frames, after the head's, in this order: the kit's sockets as they are ("hand": the right hand's grip, where a held thing stands along +Y;
   * "back"). The game gets one matrix for each, after the bones and the head's frame. Since 0.25.0. Default: none.
   */
  frames?: readonly SocketName[];
  /**
   * False: no ink hull, and the kit's shapes at its quality "low" (a game that is not drawn in the toon look, or a small character). The bytes are
   * about half the size. Since 0.25.0. Default true.
   */
  ink?: boolean;
};

export type Body = {
  /** Shows another body or another colour. A record that is not whole changes nothing and answers false. */
  set(look: BodyLook): boolean;
  /** Waves the left arm (the kit's wave). */
  wave(): void;
  /** Takes the body away: the game shows its own body again. */
  stop(): void;
};

/**
 * Starts the body. Null when this game build has no room for one (a build without the plugin's body calls): the game keeps its own body.
 * `window.nanoPage` must be there (the 'nano-page' event: `whenGameIsThere` of "@nano133/nanoterra/engine").
 */
export function startBody(first: BodyLook, options: StartBodyOptions = {}): Body | null {
  const game = page();
  if (!game?.body || !game.pose || !game.motion || !game.poseLimit) return null;
  const send = game as NanoBodyPage;

  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  /** The kit's ink colour, linear. */
  const ink = new THREE.Color(INK);
  const headScale = options.head?.scale ?? 1;
  const frames = options.frames ?? [];
  const withInk = options.ink !== false;
  let character: Character | null = null;
  let look: BodyLook = { record: null, shirt: null };
  let stopped = false;
  let last = performance.now();
  const pose = new Float32Array(send.poseLimit);
  const scratch = new THREE.Matrix4();
  const hat = new THREE.Matrix4();
  const lift = new THREE.Matrix4().makeTranslation(0, options.head?.lift ?? HEAD_LIFT, 0);

  const meshes = (c: Character) => {
    let toon: THREE.SkinnedMesh | null = null;
    let hull: THREE.SkinnedMesh | null = null;
    c.object.traverse((o) => {
      if (o.name === "character-toon") toon = o as THREE.SkinnedMesh;
      if (o.name === "character-ink") hull = o as THREE.SkinnedMesh;
    });
    return { toon: toon as THREE.SkinnedMesh | null, ink: hull as THREE.SkinnedMesh | null };
  };

  /** Sends the shapes. The game answers with a "body" line (`onBody` of "@nano133/nanoterra/engine"). */
  function sendShapes(): boolean {
    if (!character) return false;
    const parts = meshes(character);
    if (!parts.toon) return false;
    character.object.updateMatrixWorld(true);
    try {
      // The kit's flat shadow disc stays out: the engine casts a real shadow.
      const bytes = bodyBytes(
        { toon: parts.toon, ink: withInk ? parts.ink : null },
        { unitHeight: HEIGHT, inkPixels: INK_WIDTH * canvasScale(), ink: [ink.r, ink.g, ink.b], skipBones: ["shadow"] },
      );
      return bytes.length <= send.bodyLimit && send.body(bytes);
    } catch {
      return false;
    }
  }

  function set(next: BodyLook): boolean {
    if (stopped) return false;
    if (next.record && recordProblem(next.record)) return false;
    const colors = next.shirt ? { shirt: next.shirt } : null;
    try {
      if (!character) character = createCharacter({ ...(next.record ? { record: next.record } : {}), ...(colors ? { colors } : {}), quality: withInk ? "high" : "low" });
      else {
        // The kit builds new shapes for another base, hair or clothes, and only paints for a colour. The game needs the
        // shapes again in both cases: the colours are in them.
        if (JSON.stringify(next.record) !== JSON.stringify(look.record)) character.setLook(next.record ?? DEFAULT_RECORD);
        character.setColors(colors);
      }
    } catch {
      return false;
    }
    look = next;
    return sendShapes();
  }

  function frame(now: number) {
    if (stopped) return;
    requestAnimationFrame(frame);
    if (!character) return;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    const motion = send.motion();
    character.reducedMotion = Boolean(reduce?.matches);
    character.update(dt, { speed: motion[0] ?? 0, airborne: (motion[1] ?? 0) > 0.5, verticalSpeed: motion[2] ?? 0 });
    character.object.updateMatrixWorld(true);
    const { toon } = meshes(character);
    if (!toon) return;
    // The head's frame: the kit's head socket, lifted to the top of the head.
    hat.multiplyMatrices(character.socket("head").matrixWorld, lift);
    const count = toon.skeleton.bones.length + 1 + frames.length;
    if (1 + count * MATRIX_FLOATS > pose.length) return;
    const body = character;
    writePose(pose, toon.skeleton, [{ matrix: hat.elements, scale: headScale }, ...frames.map((name) => ({ matrix: body.socket(name).matrixWorld.elements }))], scratch);
    send.pose(pose.subarray(0, 1 + count * MATRIX_FLOATS));
  }

  const ok = set(first);
  if (!ok && !character) return null;
  requestAnimationFrame(frame);

  return {
    set,
    wave: () => character?.wave(),
    stop: () => {
      stopped = true;
      send.body(new Uint8Array(0));
      character?.dispose();
      character = null;
    },
  };
}
