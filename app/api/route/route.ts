import { closedArea, isInClosedArea } from "@/lib/closed-area";
import { closedSegmentIds, getRace } from "@/lib/closures";

const ORS_DIRECTIONS_URL = "https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson";

type LngLat = [number, number];

export type RouteResponse = {
  route: { coordinates: LngLat[]; distanceM: number; durationS: number };
  avoidedSegmentIds: string[];
};

export type RouteErrorCode = "START_IN_CLOSURE" | "END_IN_CLOSURE" | "NO_ROUTE";

const error = (status: number, message: string, code?: RouteErrorCode) =>
  Response.json(code ? { error: message, code } : { error: message }, { status });

const isLngLat = (value: unknown): value is LngLat =>
  Array.isArray(value) &&
  value.length === 2 &&
  value.every((n) => typeof n === "number" && Number.isFinite(n));

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function POST(request: Request): Promise<Response> {
  let body: { raceId?: unknown; time?: unknown; from?: unknown; to?: unknown };
  try {
    body = await request.json();
  } catch {
    return error(400, "요청 형식이 올바르지 않습니다.");
  }
  const { raceId, time, from, to } = body;
  if (typeof raceId !== "string" || typeof time !== "string" || !TIME_PATTERN.test(time) || !isLngLat(from) || !isLngLat(to)) {
    return error(400, "대회, 출발 시각, 출발지, 도착지를 모두 지정해 주세요.");
  }

  const race = getRace(raceId);
  if (!race) return error(404, "대회를 찾을 수 없습니다.");

  const area = closedArea(race, time);
  if (isInClosedArea(area, from)) {
    return error(422, `출발지가 ${time}에 통제 중인 구간 위에 있습니다. 통제 구간에서 조금 떨어진 곳을 출발지로 골라 주세요.`, "START_IN_CLOSURE");
  }
  if (isInClosedArea(area, to)) {
    return error(422, `도착지가 ${time}에 통제 중인 구간 위에 있습니다. 통제 구간에서 조금 떨어진 곳을 도착지로 골라 주세요.`, "END_IN_CLOSURE");
  }

  const key = process.env.ORS_API_KEY;
  if (!key) return error(503, "경로 검색을 사용할 수 없습니다. 서버에 경로 서비스 키가 설정되지 않았습니다.");

  const orsBody = {
    coordinates: [from, to],
    instructions: false,
    ...(area ? { options: { avoid_polygons: area } } : {}),
  };

  let res: Response;
  try {
    res = await fetch(ORS_DIRECTIONS_URL, {
      method: "POST",
      headers: { Authorization: key, "Content-Type": "application/json" },
      body: JSON.stringify(orsBody),
    });
  } catch {
    return error(502, "경로 서비스에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.");
  }

  if (res.status === 404) {
    return error(422, "통제 구간을 피해서 갈 수 있는 경로를 찾지 못했습니다. 출발지나 도착지, 출발 시각을 바꿔 보세요.", "NO_ROUTE");
  }
  if (!res.ok) return error(502, "경로 서비스가 응답하지 않습니다. 잠시 후 다시 시도해 주세요.");

  const json = (await res.json()) as {
    features: { geometry: { coordinates: LngLat[] }; properties: { summary: { distance?: number; duration?: number } } }[];
  };
  const feature = json.features[0];
  const response: RouteResponse = {
    route: {
      coordinates: feature.geometry.coordinates,
      distanceM: Math.round(feature.properties.summary.distance ?? 0),
      durationS: Math.round(feature.properties.summary.duration ?? 0),
    },
    avoidedSegmentIds: closedSegmentIds(race, time),
  };
  return Response.json(response);
}
