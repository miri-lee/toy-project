/**
 * Builds marathon course lines from hand-picked waypoints.
 *
 * Usage: bun scripts/build-course-geometry.ts data/courses/<race>.source.json
 *
 * A course is a chain of legs. Each leg is routed along footpaths with the
 * public FOSSGIS OSRM foot profile, so lines follow park and riverside paths.
 * - "cutAtM" trims the leg to that many meters (for turnarounds placed by distance)
 * - "retrace" runs the leg back to where it started (out-and-back)
 * - "endLabel" puts a marker at the leg's far end (turnaround points)
 * The result is written next to the source as <race>.geo.json.
 */
import { readFile, writeFile } from "node:fs/promises";

type LngLat = [number, number];

type Leg = { waypoints: LngLat[]; cutAtM?: number; retrace?: boolean; endLabel?: string };
type SourceCourse = { id: string; label: string; legs: Leg[] };
type Source = { raceId: string; courses: SourceCourse[] } & Record<string, unknown>;

const OSRM_FOOT = "https://routing.openstreetmap.de/routed-foot/route/v1/driving";

function haversine([lng1, lat1]: LngLat, [lng2, lat2]: LngLat) {
  const r = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(a));
}

const lengthOf = (line: LngLat[]) => line.slice(1).reduce((sum, p, i) => sum + haversine(line[i], p), 0);

/** Keeps the first `meters` of a line, interpolating the last point. */
function cut(line: LngLat[], meters: number): LngLat[] {
  const out: LngLat[] = [line[0]];
  let walked = 0;
  for (let i = 1; i < line.length; i++) {
    const step = haversine(line[i - 1], line[i]);
    if (walked + step >= meters) {
      const t = (meters - walked) / step;
      out.push([line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t]);
      return out;
    }
    walked += step;
    out.push(line[i]);
  }
  throw new Error(`line is only ${Math.round(walked)}m, cannot cut at ${meters}m`);
}

async function route(waypoints: LngLat[]): Promise<LngLat[]> {
  const url = `${OSRM_FOOT}/${waypoints.map((p) => p.join(",")).join(";")}?overview=full&geometries=geojson`;
  const res = await fetch(url, { headers: { "User-Agent": "course-geometry-script/0.1" } });
  const body = (await res.json()) as { code: string; routes?: { geometry: { coordinates: LngLat[] } }[] };
  if (body.code !== "Ok" || !body.routes?.[0]) throw new Error(`OSRM ${body.code} for ${url}`);
  return body.routes[0].geometry.coordinates;
}

const round = ([lng, lat]: LngLat): LngLat => [Math.round(lng * 1e6) / 1e6, Math.round(lat * 1e6) / 1e6];

async function main() {
  const sourcePath = process.argv[2];
  if (!sourcePath) throw new Error("source path required");
  const source = JSON.parse(await readFile(sourcePath, "utf8")) as Source;

  const features = [];
  for (const course of source.courses) {
    const line: LngLat[] = [];
    const markers: { label: string; at: LngLat; kind: "start" | "turn" }[] = [];
    for (const leg of course.legs) {
      let path = await route(leg.waypoints);
      if (leg.cutAtM) path = cut(path, leg.cutAtM);
      if (leg.endLabel) markers.push({ label: leg.endLabel, at: path.at(-1)!, kind: "turn" });
      if (leg.retrace) path = [...path, ...[...path].reverse().slice(1)];
      line.push(...(line.length ? path.slice(1) : path));
    }
    markers.unshift({ label: "출발·도착", at: line[0], kind: "start" });

    const lengthM = Math.round(lengthOf(line));
    console.log(`${course.id}\t${lengthM}m\t${line.length} pts`);
    features.push({
      type: "Feature",
      properties: { courseId: course.id, label: course.label, lengthM },
      geometry: { type: "LineString", coordinates: line.map(round) },
    });
    for (const marker of markers) {
      features.push({
        type: "Feature",
        properties: { courseId: course.id, label: marker.label, kind: marker.kind },
        geometry: { type: "Point", coordinates: round(marker.at) },
      });
    }
  }

  const { courses: _courses, ...meta } = source;
  void _courses;
  const outPath = sourcePath.replace(/\.source\.json$/, ".geo.json");
  await writeFile(outPath, JSON.stringify({ ...meta, features: { type: "FeatureCollection", features } }, null, 2) + "\n");
  console.log(`wrote ${outPath}`);
}

await main();
