/**
 * Builds road-following closure segment lines from hand-picked waypoints.
 *
 * Usage: bun scripts/build-closure-geometry.ts data/races/<race>.source.json
 *
 * Each leg between consecutive waypoints is routed with the public OSRM demo
 * server (car profile). Closed roads are closed in both directions, so when the
 * forward leg is a long detour (one-way streets), the reverse leg is used.
 * A segment with "snap": false skips routing and joins its waypoints directly,
 * for stretches where car routing loops through one-way ramps.
 * The result is written next to the source as <race>.geo.json.
 */
import { readFile, writeFile } from "node:fs/promises";

type LngLat = [number, number];

type SourceSegment = {
  id: string;
  course: string;
  label: string;
  roads: string;
  start: string;
  end: string;
  waypoints: LngLat[];
  snap?: boolean;
};

type Source = { segments: SourceSegment[] } & Record<string, unknown>;

const OSRM = "https://router.project-osrm.org/route/v1/driving";

function haversine([lng1, lat1]: LngLat, [lng2, lat2]: LngLat) {
  const r = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(a));
}

async function route(from: LngLat, to: LngLat) {
  const url = `${OSRM}/${from.join(",")};${to.join(",")}?overview=full&geometries=geojson`;
  const res = await fetch(url, { headers: { "User-Agent": "closure-geometry-script/0.1" } });
  const body = (await res.json()) as {
    code: string;
    routes?: { distance: number; geometry: { coordinates: LngLat[] } }[];
  };
  if (body.code !== "Ok" || !body.routes?.[0]) {
    throw new Error(`OSRM ${body.code} for ${url}`);
  }
  return body.routes[0];
}

async function buildLeg(from: LngLat, to: LngLat) {
  const straight = haversine(from, to);
  const forward = await route(from, to);
  if (forward.distance <= straight * 1.4) return forward.geometry.coordinates;
  const reverse = await route(to, from);
  const best = reverse.distance < forward.distance ? reverse : forward;
  const coords = best.geometry.coordinates;
  return best === reverse ? [...coords].reverse() : coords;
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;

async function main() {
  const sourcePath = process.argv[2];
  if (!sourcePath) throw new Error("source path required");
  const source = JSON.parse(await readFile(sourcePath, "utf8")) as Source;

  const features = [];
  for (const segment of source.segments) {
    const line: LngLat[] = segment.snap === false ? [...segment.waypoints] : [];
    for (let i = 0; segment.snap !== false && i < segment.waypoints.length - 1; i++) {
      const leg = await buildLeg(segment.waypoints[i], segment.waypoints[i + 1]);
      line.push(...(line.length ? leg.slice(1) : leg));
    }
    let length = 0;
    for (let i = 1; i < line.length; i++) length += haversine(line[i - 1], line[i]);
    console.log(`${segment.id}\t${Math.round(length)}m\t${line.length} pts`);

    const { id, course, label, roads, start, end } = segment;
    features.push({
      type: "Feature",
      properties: { id, course, label, roads, start, end },
      geometry: {
        type: "LineString",
        coordinates: line.map(([lng, lat]) => [round(lng), round(lat)]),
      },
    });
  }

  const outPath = sourcePath.replace(/\.source\.json$/, ".geo.json");
  await writeFile(
    outPath,
    JSON.stringify({ ...source, segments: { type: "FeatureCollection", features } }, null, 2) + "\n"
  );
  console.log(`wrote ${outPath}`);
}

await main();
