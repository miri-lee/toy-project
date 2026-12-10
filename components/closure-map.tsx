"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import type { Race } from "@/lib/closures";
import type { CourseGeometry } from "@/lib/courses";

export type LngLat = [number, number];

type Props = {
  race: Race | null;
  closedIds: string[];
  route: LngLat[] | null;
  /** A race course to draw instead of closures (races without road closures). */
  course: CourseGeometry | null;
  from: LngLat | null;
  to: LngLat | null;
  /** When set, the next map click picks this point instead of doing nothing. */
  pickTarget: "from" | "to" | null;
  onPick: (target: "from" | "to", point: LngLat) => void;
  onSelectSegment: (id: string | null) => void;
};

const SEOUL_CENTER: LngLat = [126.99, 37.55];
const KAKAO_KEY = process.env.NEXT_PUBLIC_KAKAO_MAP_JS_KEY;

/** Resolves a theme CSS variable to an rgb() string the map SDK can draw with. */
function themeColor(variable: string): string {
  const probe = document.createElement("span");
  probe.style.color = `var(${variable})`;
  document.body.appendChild(probe);
  const computed = getComputedStyle(probe).color;
  probe.remove();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d");
  if (!ctx) return computed;
  ctx.fillStyle = computed;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return `rgb(${r}, ${g}, ${b})`;
}

const toLatLng = ([lng, lat]: LngLat) => new kakao.maps.LatLng(lat, lng);

function turnElement(text: string) {
  const el = document.createElement("div");
  el.className =
    "rounded-full border border-primary bg-background px-2 py-0.5 text-[11px] font-medium text-foreground shadow-sm whitespace-nowrap";
  el.textContent = text;
  return el;
}

function pinElement(text: string) {
  const el = document.createElement("div");
  el.className =
    "rounded-full border-2 border-background bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground shadow-md";
  el.textContent = text;
  return el;
}

export function ClosureMap({ race, closedIds, route, course, from, to, pickTarget, onPick, onSelectSegment }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<kakao.maps.Map | null>(null);
  const segmentLinesRef = useRef(new Map<string, kakao.maps.Polyline>());
  const segmentClickedRef = useRef(false);
  const handlersRef = useRef({ onPick, onSelectSegment, pickTarget });
  const [status, setStatus] = useState<"loading" | "ready" | "error">(KAKAO_KEY ? "loading" : "error");

  useEffect(() => {
    handlersRef.current = { onPick, onSelectSegment, pickTarget };
  });

  // Create the map once the SDK is loaded.
  useEffect(() => {
    if (status !== "ready" || !containerRef.current || mapRef.current) return;
    const map = new kakao.maps.Map(containerRef.current, { center: toLatLng(SEOUL_CENTER), level: 8 });
    mapRef.current = map;

    const handleClick = (event: kakao.maps.MouseEvent) => {
      if (segmentClickedRef.current) {
        segmentClickedRef.current = false;
        return;
      }
      const { pickTarget: target, onPick: pick, onSelectSegment: select } = handlersRef.current;
      if (target) pick(target, [event.latLng.getLng(), event.latLng.getLat()]);
      else select(null);
    };
    kakao.maps.event.addListener(map, "click", handleClick);

    const observer = new ResizeObserver(() => map.relayout());
    observer.observe(containerRef.current);
    return () => {
      observer.disconnect();
      kakao.maps.event.removeListener(map, "click", handleClick);
    };
  }, [status]);

  // Draw the race's segments and fit the course when the race changes.
  useEffect(() => {
    const map = mapRef.current;
    if (status !== "ready" || !map) return;
    const lines = segmentLinesRef.current;
    lines.forEach((line) => line.setMap(null));
    lines.clear();
    if (!race) return;

    const bounds = new kakao.maps.LatLngBounds();
    for (const feature of race.segments.features) {
      const path = feature.geometry.coordinates.map((c) => toLatLng(c as LngLat));
      path.forEach((p) => bounds.extend(p));
      const line = new kakao.maps.Polyline({ map, path });
      kakao.maps.event.addListener(line, "click", () => {
        if (handlersRef.current.pickTarget) return;
        segmentClickedRef.current = true;
        handlersRef.current.onSelectSegment(feature.properties.id);
      });
      lines.set(feature.properties.id, line);
    }
    // The container may have resized since the map was created (the panel grows when a race is chosen).
    map.relayout();
    map.setBounds(bounds, 20, 20, 20, 20);
  }, [race, status]);

  // Restyle segments for the selected time.
  useEffect(() => {
    if (status !== "ready") return;
    const closedColor = themeColor("--destructive");
    const openColor = themeColor("--muted-foreground");
    const closed = new Set(closedIds);
    segmentLinesRef.current.forEach((line, id) => {
      line.setOptions(
        closed.has(id)
          ? { strokeColor: closedColor, strokeWeight: 7, strokeOpacity: 0.9, strokeStyle: "solid", zIndex: 2 }
          : { strokeColor: openColor, strokeWeight: 4, strokeOpacity: 0.55, strokeStyle: "shortdash", zIndex: 1 }
      );
    });
  }, [closedIds, race, status]);

  // Route line.
  useEffect(() => {
    const map = mapRef.current;
    if (status !== "ready" || !map || !route) return;
    const path = route.map(toLatLng);
    const casing = new kakao.maps.Polyline({ map, path, strokeColor: themeColor("--background"), strokeWeight: 10, strokeOpacity: 1, zIndex: 3 });
    const line = new kakao.maps.Polyline({ map, path, strokeColor: themeColor("--primary"), strokeWeight: 5, strokeOpacity: 1, zIndex: 4 });
    const bounds = new kakao.maps.LatLngBounds();
    path.forEach((p) => bounds.extend(p));
    map.setBounds(bounds, 60, 60, 60, 60);
    return () => {
      casing.setMap(null);
      line.setMap(null);
    };
  }, [route, status]);

  // Race course line with start and turnaround markers.
  useEffect(() => {
    const map = mapRef.current;
    if (status !== "ready" || !map || !course) return;
    const path = course.line.map(toLatLng);
    const casing = new kakao.maps.Polyline({ map, path, strokeColor: themeColor("--background"), strokeWeight: 9, strokeOpacity: 1, zIndex: 3 });
    const line = new kakao.maps.Polyline({ map, path, strokeColor: themeColor("--primary"), strokeWeight: 5, strokeOpacity: 0.9, zIndex: 4 });
    const markers = course.markers.map(
      (marker) =>
        new kakao.maps.CustomOverlay({
          map,
          position: toLatLng(marker.at),
          content: marker.kind === "start" ? pinElement(marker.label) : turnElement(marker.label),
          yAnchor: marker.kind === "start" ? 1.3 : 0.5,
          zIndex: marker.kind === "start" ? 6 : 5,
        })
    );
    const bounds = new kakao.maps.LatLngBounds();
    path.forEach((p) => bounds.extend(p));
    map.relayout();
    map.setBounds(bounds, 40, 40, 40, 40);
    return () => {
      casing.setMap(null);
      line.setMap(null);
      markers.forEach((marker) => marker.setMap(null));
    };
  }, [course, status]);

  // Start and end pins.
  useEffect(() => {
    const map = mapRef.current;
    if (status !== "ready" || !map) return;
    const pins = [
      from && new kakao.maps.CustomOverlay({ map, position: toLatLng(from), content: pinElement("출발"), yAnchor: 1.3, zIndex: 5 }),
      to && new kakao.maps.CustomOverlay({ map, position: toLatLng(to), content: pinElement("도착"), yAnchor: 1.3, zIndex: 5 }),
    ];
    return () => pins.forEach((pin) => pin?.setMap(null));
  }, [from, to, status]);

  return (
    <div className="relative size-full min-h-80 overflow-hidden rounded-2xl border bg-muted">
      {KAKAO_KEY && (
        <Script
          src={`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${KAKAO_KEY}&autoload=false`}
          onReady={() => window.kakao?.maps.load(() => setStatus("ready"))}
          onError={() => setStatus("error")}
        />
      )}
      <div ref={containerRef} className="size-full" aria-label="마라톤 통제 구간 지도" role="region" />
      {status === "loading" && (
        <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Spinner /> 지도를 불러오는 중입니다
        </div>
      )}
      {status === "error" && (
        <div className="absolute inset-0 flex items-center justify-center p-6">
          <Alert variant="destructive" className="max-w-sm">
            <AlertTitle>지도를 불러오지 못했습니다</AlertTitle>
            <AlertDescription>
              카카오맵 키가 없거나 이 주소가 카카오 개발자 콘솔에 등록되지 않았습니다. 대회 정보와 구간별 통제 시각은 목록에서 계속 확인할 수 있습니다.
            </AlertDescription>
          </Alert>
        </div>
      )}
      {pickTarget && status === "ready" && (
        <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center">
          <div className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-md">
            지도를 눌러 {pickTarget === "from" ? "출발지" : "도착지"}를 고르세요
          </div>
        </div>
      )}
    </div>
  );
}
