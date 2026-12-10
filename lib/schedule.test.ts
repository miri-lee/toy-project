import { describe, expect, test } from "vitest";

import { races } from "@/lib/closures";
import { daysUntil, groupRaces, schedule, seoulToday, type ScheduledRace } from "@/lib/schedule";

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

describe("daysUntil", () => {
  test("오늘까지 남은 날수를 돌려준다", () => {
    expect(daysUntil("2026-12-10", "2026-12-10")).toBe(0);
    expect(daysUntil("2026-12-13", "2026-12-10")).toBe(3);
    expect(daysUntil("2027-01-01", "2026-12-31")).toBe(1);
    expect(daysUntil("2026-11-01", "2026-12-10")).toBe(-39);
  });
});

describe("groupRaces", () => {
  const ids = (list: ScheduledRace[]) => list.map((r) => r.id);
  const mapRace = (id: string, date: string): ScheduledRace => ({ ...race(id, date), roadClosure: "map", closureRaceId: id });
  const cancelled = (id: string, date: string): ScheduledRace => ({ ...race(id, date), cancelled: true });

  test("통제 대회, 그 밖의 대회, 취소 대회, 지난 대회 순으로 나누고 각각 날짜순으로 정렬한다", () => {
    const list = [
      race("dec26", "2026-12-26"),
      cancelled("c12", "2026-12-12"),
      mapRace("map20", "2026-12-20"),
      race("dec13", "2026-12-13"),
      mapRace("map-old", "2026-11-01"),
      race("dec5", "2026-12-05"),
      cancelled("c19", "2026-12-19"),
    ];
    const groups = groupRaces(list, "2026-12-10");
    expect(ids(groups.closure)).toEqual(["map20"]);
    expect(groups.closureIsPast).toBe(false);
    expect(ids(groups.others)).toEqual(["dec13", "dec26"]);
    expect(ids(groups.cancelled)).toEqual(["c12", "c19"]);
    expect(ids(groups.past)).toEqual(["dec5", "map-old"]);
  });

  test("오늘 열리는 대회는 다가오는 대회로 본다", () => {
    const groups = groupRaces([race("a", "2026-12-10")], "2026-12-10");
    expect(ids(groups.others)).toEqual(["a"]);
    expect(groups.past).toEqual([]);
  });

  test("예정된 통제 대회가 없으면 가장 최근의 지난 통제 대회를 맨 위에 두고 지난 대회에서 뺀다", () => {
    const list = [mapRace("sep", "2026-09-01"), mapRace("nov", "2026-11-01"), race("dec5", "2026-12-05"), race("dec13", "2026-12-13")];
    const groups = groupRaces(list, "2026-12-10");
    expect(ids(groups.closure)).toEqual(["nov"]);
    expect(groups.closureIsPast).toBe(true);
    expect(ids(groups.past)).toEqual(["dec5", "sep"]);
  });

  test("취소된 통제 대회는 통제 대회로 보지 않는다", () => {
    const list = [{ ...mapRace("map20", "2026-12-20"), cancelled: true }];
    const groups = groupRaces(list, "2026-12-10");
    expect(groups.closure).toEqual([]);
    expect(ids(groups.cancelled)).toEqual(["map20"]);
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
