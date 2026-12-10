// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/route/route";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("ORS_API_KEY", "test-ors-key");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  fetchMock.mockReset();
});

// 광화문 북쪽(통제 구간 밖) → 을지로 남쪽 회현동(통제 구간 밖)
const FROM: [number, number] = [126.9745, 37.5745];
const TO: [number, number] = [126.9800, 37.5575];
// 광화문광장 세종대로 위 (풀코스 1구간)
const ON_SEJONGDAERO: [number, number] = [126.97707, 37.569];

const orsOk = () =>
  Response.json({
    features: [
      {
        geometry: { type: "LineString", coordinates: [FROM, [126.97, 37.566], TO] },
        properties: { summary: { distance: 2345.6, duration: 456.7 } },
      },
    ],
  });

const call = (body: unknown) =>
  POST(new Request("http://localhost/api/route", { method: "POST", body: JSON.stringify(body) }));

describe("POST /api/route: 통제 구간을 피하는 경로", () => {
  it("출발 시각에 통제 중인 구간을 avoid_polygons로 넘기고 경로를 돌려준다", async () => {
    fetchMock.mockResolvedValue(orsOk());

    const res = await call({ raceId: "jtbc-seoul-2026", time: "08:00", from: FROM, to: TO });

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.route).toEqual({ coordinates: [FROM, [126.97, 37.566], TO], distanceM: 2346, durationS: 457 });
    expect(json.avoidedSegmentIds).toContain("full-1");
    expect(json.avoidedSegmentIds).toHaveLength(14);

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson");
    expect(init.headers.Authorization).toBe("test-ors-key");
    const sent = JSON.parse(init.body);
    expect(sent.coordinates).toEqual([FROM, TO]);
    expect(sent.options.avoid_polygons.type).toBe("MultiPolygon");
    expect(sent.options.avoid_polygons.coordinates.length).toBeGreaterThanOrEqual(14);
  });

  it("통제 구간이 없는 시각에는 피할 영역 없이 일반 경로를 구한다", async () => {
    fetchMock.mockResolvedValue(orsOk());

    const res = await call({ raceId: "jtbc-seoul-2026", time: "14:00", from: FROM, to: TO });

    expect(res.status).toBe(200);
    expect((await res.json()).avoidedSegmentIds).toEqual([]);
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.options?.avoid_polygons).toBeUndefined();
  });

  it("출발지가 통제 중인 구간 위면 422 START_IN_CLOSURE로 알리고 경로를 구하지 않는다", async () => {
    const res = await call({ raceId: "jtbc-seoul-2026", time: "08:00", from: ON_SEJONGDAERO, to: TO });
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.code).toBe("START_IN_CLOSURE");
    expect(json.error).toMatch(/출발지/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("도착지가 통제 중인 구간 위면 422 END_IN_CLOSURE로 알린다", async () => {
    const res = await call({ raceId: "jtbc-seoul-2026", time: "08:00", from: FROM, to: ON_SEJONGDAERO });
    expect(res.status).toBe(422);
    expect((await res.json()).code).toBe("END_IN_CLOSURE");
  });

  it("해제된 구간 위의 출발지는 막지 않는다", async () => {
    fetchMock.mockResolvedValue(orsOk());
    const res = await call({ raceId: "jtbc-seoul-2026", time: "12:30", from: ON_SEJONGDAERO, to: TO });
    expect(res.status).toBe(200);
  });

  it("경로를 찾지 못하면 422 NO_ROUTE로 알린다", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: { code: 2009, message: "Route could not be found" } }, { status: 404 }));
    const res = await call({ raceId: "jtbc-seoul-2026", time: "08:00", from: FROM, to: TO });
    expect(res.status).toBe(422);
    expect((await res.json()).code).toBe("NO_ROUTE");
  });

  it("경로 서비스가 실패하면 502와 안내 문구를 돌려준다", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: "Access to this API has been disallowed" }, { status: 403 }));
    const res = await call({ raceId: "jtbc-seoul-2026", time: "08:00", from: FROM, to: TO });
    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatch(/경로/);
  });

  it("키가 설정되지 않았으면 503과 안내 문구를 돌려준다", async () => {
    vi.stubEnv("ORS_API_KEY", "");
    const res = await call({ raceId: "jtbc-seoul-2026", time: "08:00", from: FROM, to: TO });
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/경로/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [{ raceId: "jtbc-seoul-2026", time: "08:00", from: FROM }],
    [{ raceId: "jtbc-seoul-2026", time: "8시", from: FROM, to: TO }],
    [{ raceId: "jtbc-seoul-2026", time: "08:00", from: ["a", 1], to: TO }],
  ])("잘못된 요청 %j 는 400으로 거절한다", async (body) => {
    const res = await call(body);
    expect(res.status).toBe(400);
  });

  it("없는 대회는 404로 거절한다", async () => {
    const res = await call({ raceId: "nope", time: "08:00", from: FROM, to: TO });
    expect(res.status).toBe(404);
  });
});
