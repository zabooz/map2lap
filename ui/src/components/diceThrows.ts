// The qualifying throws, recorded in Blender's rigid body physics by tools/dice/make_throws.py.
import * as THREE from "three";
import {topDigit} from "./d10";
import data from "../../assets/dice/throws.json";

/** A hit during a throw: when (s from the release), how hard (0-1), and what the die hit. */
export interface Impact {t: number; strength: number; kind: "dice" | "table"}
/** One throw: the tens and the ones die's poses per frame ([x, y, z, qx, qy, qz, qw], z up) and its hits. */
export interface Throw {seed: number; dice: number[][][]; impacts: Impact[]}

/** The throws at `fps`, on a table `table` (half width, half depth) round the origin. */
export const THROWS = data as {fps: number; dieScale: number; table: [number, number]; throws: Throw[]};

/** The digits the tens and the ones die of a throw show on top where they come to rest, before renumbering. Pure. */
export function landing(thrown: Throw) {
  return thrown.dice.map(frames => {
    const [, , , qx, qy, qz, qw] = frames.at(-1)!;
    return topDigit(new THREE.Quaternion(qx, qy, qz, qw));
  });
}
