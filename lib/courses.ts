import type { Feature, FeatureCollection, LineString, Point } from "geojson";

import bamseom from "@/data/courses/bamseom-2026-12.geo.json";
import sunriseRun from "@/data/courses/sunrise-run-2027.geo.json";

type LngLat = [number, number];

export type CourseLineProperties = { courseId: string; label: string; lengthM: number };
export type CourseMarkerProperties = { courseId: string; label: string; kind: "start" | "turn" };

export type RaceCourses = {
  raceId: string;
  officialCourseUrl: string;
  checkedOn: string;
  note?: string;
  features: FeatureCollection<LineString | Point, CourseLineProperties | CourseMarkerProperties>;
};

export type CourseMarker = { label: string; kind: "start" | "turn"; at: LngLat };
export type CourseGeometry = { line: LngLat[]; markers: CourseMarker[] };

export const raceCourses: RaceCourses[] = [bamseom, sunriseRun] as RaceCourses[];

export function getRaceCourses(raceId: string): RaceCourses | undefined {
  return raceCourses.find((c) => c.raceId === raceId);
}

const isLine = (f: Feature): f is Feature<LineString, CourseLineProperties> => f.geometry.type === "LineString";
const isMarker = (f: Feature): f is Feature<Point, CourseMarkerProperties> => f.geometry.type === "Point";

/** Distances offered by a race, in the order they appear in the data. */
export function courseOptions(courses: RaceCourses): { id: string; label: string }[] {
  return courses.features.features.filter(isLine).map((f) => ({ id: f.properties.courseId, label: f.properties.label }));
}

export function courseGeometry(courses: RaceCourses, courseId: string): CourseGeometry | null {
  const features = courses.features.features.filter((f) => f.properties.courseId === courseId);
  const line = features.find(isLine);
  if (!line) return null;
  return {
    line: line.geometry.coordinates as LngLat[],
    markers: features.filter(isMarker).map((f) => ({
      label: f.properties.label,
      kind: f.properties.kind,
      at: f.geometry.coordinates as LngLat,
    })),
  };
}
