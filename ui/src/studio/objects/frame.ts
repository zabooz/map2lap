/** The axes of an object that is tilted, as three unit vectors: its side, its up and its front, each with x, height and z. It leans to its right by
 * `lean`, tips forwards by `tilt` and is then turned counter-clockwise by `yaw`, all in radians. So a turn carries the direction it tips to along,
 * and tilt always means forwards. Without tilt and lean these are the axes that `write` in sceneryBatches.ts uses. Pure. */
export function frame(yaw: number, tilt = 0, lean = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt), cl = Math.cos(lean), sl = Math.sin(lean);
  return [c*cl+s*sl*st, sl*ct, c*sl*st-s*cl, s*cl*st-c*sl, cl*ct, s*sl+c*cl*st, s*ct, -st, c*ct];
}

/** Local axes including scale. Tilted placements keep a complete affine matrix. Pure. */
export function axesOf({pose: a, yaw, scale}: {pose?: number[]; yaw: number; scale: number}) {
  return a ? [a[0], a[1], a[2], a[4], a[5], a[6], a[8], a[9], a[10]] : frame(yaw).map(v => v*scale);
}

/** The upright box around a tilted one, before it is turned: its middle and half its sides from the foot, in metres. Pure. */
export function around({size, middle = [0, 0, 0], bottom}: {size: readonly number[]; middle?: readonly number[]; bottom: number}, scale: number, tilt: number, lean: number) {
  const axes = frame(0, tilt, lean), at = [middle[0], bottom+size[1]/2, middle[2]];
  const sum = (part: (axis: number) => number) => (part(0)+part(1)+part(2))*scale;
  return {middle: [0, 1, 2].map(k => sum(i => axes[3*i+k]*at[i])), half: [0, 1, 2].map(k => sum(i => Math.abs(axes[3*i+k])*size[i]/2))};
}
