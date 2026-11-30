// Shared orthographic projection for the canvas globe and the static preview image.
export const RAD = Math.PI / 180, CENTER_LON = 15, TILT = 28;
export function projector(size: number, centerLon: number) {
  const r = size / 2 - 8, c = size / 2, lon0 = centerLon * RAD, sinT = Math.sin(TILT * RAD), cosT = Math.cos(TILT * RAD);
  return {r, c, project(lon: number, lat: number) {
    const l = lon * RAD - lon0, φ = lat * RAD, x = Math.cos(φ) * Math.sin(l), y = Math.sin(φ), z = Math.cos(φ) * Math.cos(l);
    return {x: c + r * x, y: c - r * (y * cosT - z * sinT), front: z * cosT + y * sinT};
  }};
}
