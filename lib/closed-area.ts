import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import buffer from "@turf/buffer";
import type { MultiPolygon, Position } from "geojson";

import { closedSegments, type Race } from "@/lib/closures";

/** Half-width of the area treated as closed around each segment line, in meters. */
const CLOSED_HALF_WIDTH_M = 15;

/** Area the route must avoid: closed segment lines widened to road width, or null when nothing is closed. */
export function closedArea(race: Race, time: string): MultiPolygon | null {
  const polygons: Position[][][] = [];
  for (const segment of closedSegments(race, time)) {
    const buffered = buffer(segment, CLOSED_HALF_WIDTH_M, { units: "meters" });
    if (!buffered) continue;
    const { geometry } = buffered;
    if (geometry.type === "Polygon") polygons.push(geometry.coordinates);
    else polygons.push(...geometry.coordinates);
  }
  return polygons.length ? { type: "MultiPolygon", coordinates: polygons } : null;
}

export function isInClosedArea(area: MultiPolygon | null, point: [number, number]): boolean {
  if (!area) return false;
  return booleanPointInPolygon(point, area);
}
