import {feature} from 'topojson-client';
import land110 from 'world-atlas/land-110m.json';
import type {PublicSnapshot} from '@/lib/public-site/snapshot';
import GlobeCanvas from './GlobeCanvas';

// Approximate seats of the nine central banks in the snapshot (lon, lat).
const BANKS: Record<string, [number, number]> = {AU: [149.1, -35.3], CA: [-75.7, 45.4], CH: [7.4, 46.9], EA: [8.7, 50.1], GB: [-0.1, 51.5], JP: [139.7, 35.7], NZ: [174.8, -41.3], PL: [21, 52.2], US: [-77, 38.9]};
// The sweep starts where the saved daily observations begin.
const SWEEP_FROM = '2026-10-01T00:00:00Z';

type Ring = number[][];
const inside = ([x, y]: number[], ring: Ring) => {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};

// Land as evenly spaced dots, computed once at build time. shortcut: planar point-in-polygon, fine for a decorative 110m mask.
function landDots(step = 2.4) {
  const geo = feature(land110 as never, (land110 as never as {objects: {land: never}}).objects.land) as unknown as {features: {geometry: {type: string; coordinates: Ring[] | Ring[][]}}[]};
  const polygons = geo.features.flatMap(f => f.geometry.type === 'Polygon' ? [f.geometry.coordinates as Ring[]] : f.geometry.coordinates as Ring[][]);
  const dots: number[] = [];
  for (let lat = -84; lat <= 84; lat += step) {
    const lonStep = step / Math.max(.2, Math.cos(lat * Math.PI / 180));
    for (let lon = -180; lon < 180; lon += lonStep)
      if (polygons.some(([outer, ...holes]) => inside([lon, lat], outer) && !holes.some(h => inside([lon, lat], h)))) dots.push(+lon.toFixed(1), +lat.toFixed(1));
  }
  return dots;
}

function globeBanks(data: PublicSnapshot) {
  return data.policies.filter(p => BANKS[p.country] && p.points.length).map(p => ({code: p.country, name: p.name, at: BANKS[p.country], date: p.points.at(-1)!.date, value: p.points.at(-1)!.value}));
}

export default function GlobeHero({data}: {data: PublicSnapshot}) {
  return <GlobeCanvas dots={landDots()} banks={globeBanks(data)} start={Date.parse(SWEEP_FROM)} asOf={Date.parse(data.asOf)}/>;
}
