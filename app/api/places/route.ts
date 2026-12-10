const KAKAO_KEYWORD_URL = "https://dapi.kakao.com/v2/local/search/keyword.json";
/** Seoul bounding box (left x, bottom y, right x, top y) to keep results in the service area. */
const SEOUL_RECT = "126.76,37.41,127.19,37.72";

type KakaoDocument = {
  id: string;
  place_name: string;
  road_address_name: string;
  address_name: string;
  x: string;
  y: string;
};

export type Place = { id: string; name: string; address: string; lng: number; lat: number };

const error = (status: number, message: string) => Response.json({ error: message }, { status });

export async function GET(request: Request): Promise<Response> {
  const query = new URL(request.url).searchParams.get("q")?.trim();
  if (!query) return error(400, "검색어를 입력해 주세요.");

  const key = process.env.KAKAO_REST_API_KEY;
  if (!key) return error(503, "장소 검색을 사용할 수 없습니다. 서버에 카카오 키가 설정되지 않았습니다.");

  const url = new URL(KAKAO_KEYWORD_URL);
  url.searchParams.set("query", query);
  url.searchParams.set("rect", SEOUL_RECT);
  url.searchParams.set("size", "10");

  let res: Response;
  try {
    res = await fetch(url, { headers: { Authorization: `KakaoAK ${key}` } });
  } catch {
    return error(502, "장소 검색 서비스에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.");
  }
  if (!res.ok) return error(502, "장소 검색 서비스가 응답하지 않습니다. 잠시 후 다시 시도해 주세요.");

  const { documents } = (await res.json()) as { documents: KakaoDocument[] };
  const places: Place[] = documents.map((doc) => ({
    id: doc.id,
    name: doc.place_name,
    address: doc.road_address_name || doc.address_name,
    lng: Number(doc.x),
    lat: Number(doc.y),
  }));
  return Response.json({ places });
}
