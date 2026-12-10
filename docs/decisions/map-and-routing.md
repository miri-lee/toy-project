# 지도, 장소 검색, 길찾기 서비스

## Decisions

- 지도는 카카오맵 JavaScript SDK로 그립니다.
- 출발지·도착지는 카카오 로컬 API의 키워드 장소 검색과 지도 클릭 두 가지로 지정합니다.
- 통제 구간을 피하는 경로는 OpenRouteService(HeiGIT 호스팅) Directions의 `avoid_polygons`로 계산하고, 결과 선을 카카오맵 위에 그립니다.
- 카카오 앱 하나의 키(JavaScript 키, REST API 키)로 지도와 장소 검색을 함께 씁니다.

## Boundaries

- 경로 계산을 카카오로 옮기지 않습니다. 지도와 검색이 카카오라는 이유로 길찾기까지 카카오에 맞추지 않습니다.
- 우회도로는 경로 검색 결과로 보여줍니다. 주최 측 권역별 우회 안내 문구를 옮겨 표시하는 것은 이 결정의 범위가 아닙니다.

## Why

사용자는 마라톤 당일 아침 급하게 목적지를 찾는 서울 운전자입니다. 한국어 지명을 이름으로 바로 찾지 못하면 길찾기 단계에서 막히고, 평소 보던 지도가 가장 빨리 읽힙니다. 그래서 지도와 검색은 카카오로 정했습니다.

반면 카카오모빌리티 길찾기에는 임의의 도로나 영역을 피하는 옵션이 없어서, 특정 시각에 통제 중인 구간을 피하는 경로를 만들 수 없습니다. OpenRouteService는 피할 영역을 다각형으로 받기 때문에 이 요구를 직접 표현할 수 있습니다.

## Reconsider when

- 카카오나 네이버 길찾기 API가 임의 영역·도로 회피를 지원할 때
- OpenRouteService의 한국 도로 데이터(OpenStreetMap)로 만든 경로가 실제 도로와 자주 어긋난다는 사용 증거가 쌓일 때
- 무료 한도(OpenRouteService 하루 2,000회, 분당 40회)를 실제 사용량이 넘을 때

## Still-rejected alternatives

- OpenStreetMap 기반 장소 검색(Nominatim, OpenRouteService 지오코딩) — 서울 지명 검색 품질이 낮습니다; 한국어 POI 데이터가 크게 나아지면 다시 봅니다.
- Leaflet + OpenStreetMap 지도 — 키가 필요 없지만 국내 사용자에게 덜 익숙하고, 지도와 검색 결과의 출처가 갈라집니다; 카카오맵 도메인 제약이나 한도가 문제가 되면 다시 봅니다.
- 카카오모빌리티 길찾기 — 영역 회피가 없어 통제 구간을 피할 수 없습니다; 회피 옵션이 생기면 다시 봅니다.

## Evidence worth preserving

- 2026-12-10에 Nominatim으로 서울 지명 33개를 검색했습니다. "건대입구역", "을지로4가역", "숭례문"은 결과가 없었고, "학여울역"은 강서구의 다른 위치로 나왔습니다.
- OpenRouteService 호스팅 API 주소는 `https://api.heigit.org/openrouteservice/v2/`입니다. 예전 주소 `api.openrouteservice.org`는 2026-12-10 기준 410 응답을 돌려줍니다. 키는 account.heigit.org에서 발급합니다.
- OpenRouteService Directions 제한: 회피 다각형 하나당 200 km²와 가로세로 20 km 이하, 회피 영역을 쓰는 경로 150 km 이하, 경유지 50개 이하입니다(공식 hosted-api-restrictions 문서).
- 카카오 무료 한도: 로컬 API 하루 100,000건, 지도 JavaScript API 하루 300,000건입니다. 카카오맵 JavaScript SDK는 등록한 도메인에서만 동작합니다.
