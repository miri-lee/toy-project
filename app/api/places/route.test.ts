// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "@/app/api/places/route";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("KAKAO_REST_API_KEY", "test-kakao-key");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  fetchMock.mockReset();
});

const call = (q: string) => GET(new Request(`http://localhost/api/places?q=${encodeURIComponent(q)}`));

describe("GET /api/places: 카카오 장소 검색", () => {
  it("검색 결과를 이름, 주소, 경도·위도로 돌려준다", async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        documents: [
          { id: "1", place_name: "건대입구역 2호선", road_address_name: "서울 광진구 아차산로 243", address_name: "서울 광진구 화양동 7-3", x: "127.0702", y: "37.5404" },
          { id: "2", place_name: "건대입구역 7호선", road_address_name: "", address_name: "서울 광진구 화양동", x: "127.0712", y: "37.5398" },
        ],
      })
    );

    const res = await call("건대입구역");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      places: [
        { id: "1", name: "건대입구역 2호선", address: "서울 광진구 아차산로 243", lng: 127.0702, lat: 37.5404 },
        { id: "2", name: "건대입구역 7호선", address: "서울 광진구 화양동", lng: 127.0712, lat: 37.5398 },
      ],
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("https://dapi.kakao.com/v2/local/search/keyword.json");
    expect(new URL(String(url)).searchParams.get("query")).toBe("건대입구역");
    expect(new URL(String(url)).searchParams.get("rect")).toBeTruthy();
    expect(init.headers.Authorization).toBe("KakaoAK test-kakao-key");
  });

  it("빈 검색어는 400으로 거절하고 카카오를 호출하지 않는다", async () => {
    const res = await call("   ");
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("키가 설정되지 않았으면 503과 안내 문구를 돌려준다", async () => {
    vi.stubEnv("KAKAO_REST_API_KEY", "");
    const res = await call("강남역");
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/장소 검색/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("카카오가 실패하면 502와 안내 문구를 돌려준다", async () => {
    fetchMock.mockResolvedValue(Response.json({ errorType: "AccessDeniedError" }, { status: 401 }));
    const res = await call("강남역");
    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatch(/장소 검색/);
  });
});
