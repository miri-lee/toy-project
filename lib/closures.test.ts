import { describe, expect, it } from "vitest";

import { closedArea, isInClosedArea } from "@/lib/closed-area";
import { closedSegmentIds, getRace, races, timeOptions } from "@/lib/closures";

const race = getRace("jtbc-seoul-2026")!;

describe("JTBC 서울마라톤 2026 통제 구간", () => {
  it("공식 구간 22개(풀코스 14, 10km 8)가 도로 선으로 들어 있다", () => {
    const features = race.segments.features;
    expect(features).toHaveLength(22);
    expect(features.filter((f) => f.properties.course === "full")).toHaveLength(14);
    expect(features.filter((f) => f.properties.course === "10k")).toHaveLength(8);
    for (const f of features) {
      expect(f.geometry.coordinates.length).toBeGreaterThan(1);
    }
  });

  it("대회 목록에 2026-11-01 JTBC 서울마라톤 한 건이 있다", () => {
    expect(races.map((r) => [r.name, r.date])).toEqual([["2026 JTBC 서울마라톤", "2026-11-01"]]);
  });
});

describe("closedSegmentIds: 선택한 시각에 통제 중인 구간", () => {
  it.each([
    ["06:30", ["10k-1", "10k-7", "10k-8"]],
    [
      "08:00",
      ["full-1", "full-2", "full-3", "full-4", "full-5", "full-6",
       "10k-1", "10k-2", "10k-3", "10k-4", "10k-5", "10k-6", "10k-7", "10k-8"],
    ],
    ["12:30", ["full-12", "full-13", "full-14"]],
    ["14:00", []],
  ])("%s → %j", (time, expected) => {
    expect(closedSegmentIds(race, time).sort()).toEqual([...expected].sort());
  });

  it("통제 시작 시각은 포함하고 해제 예정 시각은 포함하지 않는다", () => {
    expect(closedSegmentIds(race, "08:18")).not.toContain("full-1");
    expect(closedSegmentIds(race, "08:17")).toContain("full-1");
    expect(closedSegmentIds(race, "07:20")).toContain("full-1");
    expect(closedSegmentIds(race, "07:19")).not.toContain("full-1");
  });
});

describe("timeOptions: 시각 선택지", () => {
  it("05:00부터 15:00까지 10분 단위다", () => {
    const options = timeOptions();
    expect(options[0]).toBe("05:00");
    expect(options.at(-1)).toBe("15:00");
    expect(options).toContain("08:10");
    expect(options).toHaveLength(61);
  });
});

describe("closedArea: 경로 계산에서 피할 영역", () => {
  it("통제 구간이 없는 시각에는 피할 영역이 없다", () => {
    expect(closedArea(race, "14:00")).toBeNull();
  });

  it("통제 중인 구간 위의 점은 피할 영역 안에 있고, 떨어진 곳은 밖에 있다", () => {
    const area = closedArea(race, "08:00");
    // 광화문광장 세종대로 위 (풀코스 1구간, 07:20–08:18)
    expect(isInClosedArea(area, [126.97707, 37.5690])).toBe(true);
    // 강남역 부근은 통제 구간이 아니다
    expect(isInClosedArea(area, [127.0276, 37.4979])).toBe(false);
  });

  it("해제된 구간 위의 점은 피할 영역 밖이다", () => {
    // 12:30에는 풀코스 1구간이 이미 해제되었다
    expect(isInClosedArea(closedArea(race, "12:30"), [126.97707, 37.5690])).toBe(false);
  });
});
