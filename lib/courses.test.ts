import { describe, expect, test } from "vitest";

import { courseGeometry, courseOptions, getRaceCourses, raceCourses } from "@/lib/courses";
import { schedule } from "@/lib/schedule";

describe("course data", () => {
  test("코스가 있는 대회는 모두 일정에 있는 대회다", () => {
    for (const courses of raceCourses) {
      expect(schedule.races.some((r) => r.id === courses.raceId)).toBe(true);
      expect(courses.officialCourseUrl).toMatch(/^https?:\/\//);
    }
  });

  test("종목마다 출발점 하나와 반환점, 서울 안의 코스 선이 있다", () => {
    for (const courses of raceCourses) {
      for (const option of courseOptions(courses)) {
        const geometry = courseGeometry(courses, option.id)!;
        expect(geometry.line.length).toBeGreaterThan(10);
        expect(geometry.markers.filter((m) => m.kind === "start")).toHaveLength(1);
        expect(geometry.markers.some((m) => m.kind === "turn")).toBe(true);
        for (const [lng, lat] of geometry.line) {
          expect(lng).toBeGreaterThan(126.76);
          expect(lng).toBeLessThan(127.19);
          expect(lat).toBeGreaterThan(37.41);
          expect(lat).toBeLessThan(37.72);
        }
        // Out-and-back courses finish where they start.
        expect(geometry.line[0]).toEqual(geometry.line.at(-1));
      }
    }
  });
});

describe("courseOptions", () => {
  test("밤섬마라톤은 5km, 10km, 하프 순으로 고를 수 있다", () => {
    expect(courseOptions(getRaceCourses("bamseom-2026-12")!).map((o) => o.label)).toEqual(["5km", "10km", "하프"]);
  });
});

describe("courseGeometry", () => {
  test("하프는 1차와 2차 반환점을 모두 갖는다", () => {
    const half = courseGeometry(getRaceCourses("bamseom-2026-12")!, "half")!;
    const turns = half.markers.filter((m) => m.kind === "turn").map((m) => m.label);
    expect(turns).toContain("노을공원길 1차 반환");
    expect(turns).toContain("사천교 하부 2차 반환");
  });

  test("없는 종목은 null을 돌려준다", () => {
    expect(courseGeometry(getRaceCourses("bamseom-2026-12")!, "full")).toBeNull();
  });
});
