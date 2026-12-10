import type { Feature, LineString } from "geojson";

import raceData from "@/data/races/jtbc-seoul-2026.geo.json";

export type SegmentProperties = {
  id: string;
  course: string;
  label: string;
  roads: string;
  start: string;
  end: string;
};

export type ClosureSegment = Feature<LineString, SegmentProperties>;

export type Race = {
  id: string;
  name: string;
  date: string;
  officialUrl: string;
  sources: { label: string; url: string }[];
  checkedOn: string;
  courses: { id: string; name: string; route: string; closure: { start: string; end: string } }[];
  segments: { type: "FeatureCollection"; features: ClosureSegment[] };
};

export const races: Race[] = [raceData as Race];

export function getRace(id: string): Race | undefined {
  return races.find((race) => race.id === id);
}

/** "HH:MM" → minutes since midnight. */
export function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function fromMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** A segment is closed from its start time (inclusive) to its reopening time (exclusive). */
export function isClosedAt(segment: SegmentProperties, time: string): boolean {
  const t = toMinutes(time);
  return toMinutes(segment.start) <= t && t < toMinutes(segment.end);
}

export function closedSegments(race: Race, time: string): ClosureSegment[] {
  return race.segments.features.filter((f) => isClosedAt(f.properties, time));
}

export function closedSegmentIds(race: Race, time: string): string[] {
  return closedSegments(race, time).map((f) => f.properties.id);
}

export const TIME_RANGE = { start: "05:00", end: "15:00", stepMinutes: 10 } as const;

export function timeOptions(): string[] {
  const options: string[] = [];
  for (let t = toMinutes(TIME_RANGE.start); t <= toMinutes(TIME_RANGE.end); t += TIME_RANGE.stepMinutes) {
    options.push(fromMinutes(t));
  }
  return options;
}
