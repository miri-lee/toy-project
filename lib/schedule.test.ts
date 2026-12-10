import { describe, expect, test } from "vitest";

import { races } from "@/lib/closures";
import { schedule, seoulToday, splitByDate, type ScheduledRace } from "@/lib/schedule";

const race = (id: string, date: string): ScheduledRace => ({
  id,
  name: id,
  date,
  startTime: null,
  venue: "",
  distances: [],
  organizer: null,
  officialUrl: "https://example.com",
  roadClosure: "unknown",
});

describe("seoulToday", () => {
  test("서울 시간 기준 날짜를 돌려준다", () => {
    // 2026-12-10 15:30 UTC is already 12-11 00:30 in Seoul.
    expect(seoulToday(new Date("2026-12-10T15:30:00Z"))).toBe("2026-12-11");
    expect(seoulToday(new Date("2026-12-10T14:59:00Z"))).toBe("2026-12-10");
  });
});

describe("splitByDate", () => {
  test("오늘 열리는 대회는 다가오는 대회에 넣는다", () => {
    const { upcoming, past } = splitByDate([race("a", "2026-12-10")], "2026-12-10");
    expect(upcoming.map((r) => r.id)).toEqual(["a"]);
    expect(past).toEqual([]);
  });

  test("다가오는 대회는 가까운 순, 지난 대회는 최근 순으로 정렬한다", () => {
    const list = [race("nov", "2026-11-01"), race("dec26", "2026-12-26"), race("dec5", "2026-12-05"), race("dec13", "2026-12-13")];
    const { upcoming, past } = splitByDate(list, "2026-12-10");
    expect(upcoming.map((r) => r.id)).toEqual(["dec13", "dec26"]);
    expect(past.map((r) => r.id)).toEqual(["dec5", "nov"]);
  });
});

describe("schedule data", () => {
  test("통제 지도가 있는 대회는 실제 통제 데이터를 가리킨다", () => {
    const mapped = schedule.races.filter((r) => r.roadClosure === "map");
    expect(mapped.length).toBeGreaterThan(0);
    for (const r of mapped) {
      expect(races.some((closure) => closure.id === r.closureRaceId)).toBe(true);
    }
  });

  test("모든 대회는 공식 페이지 주소와 올바른 날짜 형식을 갖는다", () => {
    for (const r of schedule.races) {
      expect(r.officialUrl).toMatch(/^https?:\/\//);
      expect(r.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(new Set(schedule.races.map((r) => r.id)).size).toBe(schedule.races.length);
  });
});
