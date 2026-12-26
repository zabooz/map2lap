/** Compass bearing in whole degrees of a direction in AC's axes: x east, z minus north. Pure. */
export function compassHeading(x: number, z: number) {
  return (Math.round(Math.atan2(x, -z) * 180 / Math.PI) + 360) % 360;
}

/** Google's keyless Street View embed at a point, looking along heading. Pure. */
export function streetViewUrl([lat, lon]: [number, number], heading: number) {
  return `https://www.google.com/maps?layer=c&cbll=${lat.toFixed(6)},${lon.toFixed(6)}&cbp=11,${heading},0,0,0&output=svembed`;
}
