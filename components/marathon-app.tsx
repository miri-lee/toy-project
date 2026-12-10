"use client";

import { useMemo, useState } from "react";

import { ClosureMap, type LngLat } from "@/components/closure-map";
import { PlacePicker, type PickedPlace } from "@/components/place-picker";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { RaceCard } from "@/components/race-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Spinner } from "@/components/ui/spinner";
import { closedSegmentIds, timeOptions, type Race } from "@/lib/closures";
import { formatDistance, formatDuration, formatRaceDate } from "@/lib/format";
import { splitByDate, type Schedule, type ScheduledRace } from "@/lib/schedule";

type RouteResult = { coordinates: LngLat[]; distanceM: number; durationS: number; avoidedCount: number; time: string };

const TIMES = timeOptions();
const DEFAULT_TIME = "08:00";

type Props = {
  /** Races with closure segments to draw on the map. */
  races: Race[];
  /** Every race to list, with or without road closures. */
  schedule: Schedule;
  /** Today in Seoul ("YYYY-MM-DD"), decided on the server so both renders agree. */
  today: string;
};

export function MarathonApp({ races, schedule, today }: Props) {
  const [raceId, setRaceId] = useState<string | null>(null);
  const [time, setTime] = useState(DEFAULT_TIME);
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);
  const [from, setFrom] = useState<PickedPlace | null>(null);
  const [to, setTo] = useState<PickedPlace | null>(null);
  const [pickTarget, setPickTarget] = useState<"from" | "to" | null>(null);
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [routing, setRouting] = useState(false);

  const race = races.find((r) => r.id === raceId) ?? null;
  const closedIds = useMemo(() => (race ? closedSegmentIds(race, time) : []), [race, time]);
  const { upcoming, past } = useMemo(() => splitByDate(schedule.races, today), [schedule, today]);
  const selectedSegment = race?.segments.features.find((f) => f.properties.id === selectedSegmentId)?.properties;

  function resetRoute() {
    setRoute(null);
    setRouteError(null);
  }

  function changeTime(next: string) {
    setTime(next);
    resetRoute();
  }

  function toggleRace(id: string) {
    setRaceId((current) => (current === id ? null : id));
    setSelectedSegmentId(null);
    setPickTarget(null);
    resetRoute();
  }

  function renderCards(list: ScheduledRace[]) {
    return list.map((r) => {
      const closure = (r.closureRaceId && races.find((c) => c.id === r.closureRaceId)) || null;
      return (
        <RaceCard
          key={r.id}
          race={r}
          today={today}
          closure={closure}
          expanded={closure !== null && closure.id === raceId}
          onToggle={() => closure && toggleRace(closure.id)}
        />
      );
    });
  }

  function setPlace(target: "from" | "to", place: PickedPlace | null) {
    (target === "from" ? setFrom : setTo)(place);
    setPickTarget(null);
    resetRoute();
  }

  async function searchRoute() {
    if (!race || !from || !to) return;
    setRouting(true);
    resetRoute();
    try {
      const res = await fetch("/api/route", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ raceId: race.id, time, from: from.point, to: to.point }),
      });
      const json = await res.json();
      if (!res.ok) {
        setRouteError(json.error ?? "경로를 찾지 못했습니다.");
      } else {
        setRoute({ ...json.route, avoidedCount: json.avoidedSegmentIds.length, time });
      }
    } catch {
      setRouteError("경로를 찾지 못했습니다. 네트워크 연결을 확인해 주세요.");
    } finally {
      setRouting(false);
    }
  }

  const timeIndex = Math.max(0, TIMES.indexOf(time));

  return (
    <div className="mx-auto grid w-full max-w-screen-2xl gap-4 p-4 lg:h-dvh lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:overflow-hidden">
      <header className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">서울 마라톤 교통통제 지도</h1>
        <p className="text-sm text-muted-foreground">
          마라톤 날 어느 도로가 언제 막히는지 확인하고, 통제 구간을 피하는 길을 찾아보세요.
        </p>
      </header>

      {/* Below lg the sections become grid items so the map can sit right after the time controls. */}
      <main className="contents lg:col-start-1 lg:row-start-2 lg:flex lg:min-w-0 lg:flex-col lg:gap-4 lg:overflow-y-auto lg:pb-4">
        <section aria-labelledby="races-heading" className="order-1 flex min-w-0 flex-col gap-3">
          <h2 id="races-heading" className="font-heading text-lg font-semibold">
            마라톤 일정
          </h2>
          <h3 className="text-sm font-medium text-muted-foreground">다가오는 대회</h3>
          {upcoming.length > 0 ? (
            renderCards(upcoming)
          ) : (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>예정된 대회가 없습니다</EmptyTitle>
                <EmptyDescription>새 대회 일정이 확인되면 여기에 추가됩니다.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          {past.length > 0 && (
            <>
              <h3 className="mt-2 text-sm font-medium text-muted-foreground">지난 대회</h3>
              {renderCards(past)}
            </>
          )}
          <p className="text-xs text-muted-foreground">
            일정과 취소 여부는 {schedule.checkedOn}에 각 대회 주최 측 공식 페이지에서 확인했습니다. 후보 대회는{" "}
            {schedule.sources.map((source, i) => (
              <span key={source.url}>
                {i > 0 && ", "}
                <a className="underline underline-offset-2" href={source.url} target="_blank" rel="noopener noreferrer">
                  {source.label}
                </a>
              </span>
            ))}
            에서 찾았습니다. 참가 전에 공식 페이지를 꼭 확인하세요.
          </p>
        </section>

        {race && (
          <section aria-labelledby="time-heading" className="order-2 flex min-w-0 flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="time-heading" className="font-heading text-lg font-semibold">
                시각별 통제
              </h2>
              <span className="text-2xl font-semibold tabular-nums">{time}</span>
            </div>
            <Slider
              value={[timeIndex]}
              min={0}
              max={TIMES.length - 1}
              step={1}
              onValueChange={(value) => changeTime(TIMES[Array.isArray(value) ? value[0] : value])}
              aria-label="통제 상황을 볼 시각"
            />
            <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
              <span>{TIMES[0]}</span>
              <span>{TIMES.at(-1)}</span>
            </div>
            <p className="text-sm" aria-live="polite">
              {closedIds.length > 0 ? (
                <>
                  {time} 기준 <strong className="text-destructive">{closedIds.length}개 구간</strong>이 통제 중입니다.
                </>
              ) : (
                <>{time} 기준 통제 중인 구간이 없습니다.</>
              )}
            </p>
            <p className="text-xs text-muted-foreground">
              지도의 빨간 실선은 통제 중인 구간, 회색 점선은 이 시각에 통제되지 않는 구간입니다. 구간을 누르면 통제 시각이 보입니다.
            </p>
            {selectedSegment && (
              <Item variant="muted" size="sm">
                <ItemContent>
                  <ItemTitle>
                    {selectedSegment.label}
                    {closedIds.includes(selectedSegment.id) ? (
                      <Badge variant="destructive">통제 중</Badge>
                    ) : (
                      <Badge variant="outline">통제 아님</Badge>
                    )}
                  </ItemTitle>
                  <ItemDescription>{selectedSegment.roads}</ItemDescription>
                  <ItemDescription>
                    통제 {selectedSegment.start} – 해제 예정 {selectedSegment.end}
                  </ItemDescription>
                </ItemContent>
              </Item>
            )}
          </section>
        )}

        {race && (
          <section aria-labelledby="route-heading" className="order-4 flex min-w-0 flex-col gap-3">
            <h2 id="route-heading" className="font-heading text-lg font-semibold">
              통제 구간 피해 가기
            </h2>
            <FieldGroup>
              <PlacePicker
                id="route-from"
                label="출발지"
                value={from}
                picking={pickTarget === "from"}
                onChange={(place) => setPlace("from", place)}
                onPickOnMap={(active) => setPickTarget(active ? "from" : null)}
              />
              <PlacePicker
                id="route-to"
                label="도착지"
                value={to}
                picking={pickTarget === "to"}
                onChange={(place) => setPlace("to", place)}
                onPickOnMap={(active) => setPickTarget(active ? "to" : null)}
              />
              <Field>
                <FieldLabel htmlFor="route-time">출발 시각 ({formatRaceDate(race.date)})</FieldLabel>
                <Select value={time} onValueChange={(value) => value && changeTime(value)}>
                  <SelectTrigger id="route-time" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {TIMES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Button onClick={searchRoute} disabled={!from || !to || routing}>
                {routing && <Spinner data-icon="inline-start" />}
                통제 구간 피해서 경로 찾기
              </Button>
            </FieldGroup>

            {routeError && (
              <Alert variant="destructive">
                <AlertTitle>경로를 보여줄 수 없습니다</AlertTitle>
                <AlertDescription>{routeError}</AlertDescription>
              </Alert>
            )}
            {route && (
              <Item variant="outline">
                <ItemContent>
                  <ItemTitle>
                    {formatDistance(route.distanceM)} · 약 {formatDuration(route.durationS)}
                  </ItemTitle>
                  <ItemDescription>
                    {route.avoidedCount > 0
                      ? `${route.time}에 통제 중인 ${route.avoidedCount}개 구간을 피한 경로입니다.`
                      : `${route.time}에는 통제 중인 구간이 없어 평소 경로와 같습니다.`}
                  </ItemDescription>
                  <ItemDescription>이동 중에 새로 통제되는 구간과 실시간 교통량은 반영하지 않습니다.</ItemDescription>
                </ItemContent>
              </Item>
            )}
          </section>
        )}

        {race && (
          <Alert className="order-5">
            <AlertTitle>참고용 정보입니다</AlertTitle>
            <AlertDescription>
              <p>
                통제 시각은{" "}
                {race.sources.map((source, i) => (
                  <span key={source.url}>
                    {i > 0 && ", "}
                    <a href={source.url} target="_blank" rel="noopener noreferrer">
                      {source.label}
                    </a>
                  </span>
                ))}
                를 {race.checkedOn}에 확인한 내용입니다. 실제 통제와 해제 시각은 현장 상황에 따라 달라질 수 있으니 출발 전에 주최 측 안내를 확인하세요.
              </p>
              <p>지도의 구간 선은 공식 교차로 이름을 바탕으로 그린 근사치입니다.</p>
            </AlertDescription>
          </Alert>
        )}
      </main>

      <div className="order-3 h-[60svh] min-h-80 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-auto">
        <ClosureMap
          race={race}
          closedIds={closedIds}
          route={route?.coordinates ?? null}
          from={race ? (from?.point ?? null) : null}
          to={race ? (to?.point ?? null) : null}
          pickTarget={pickTarget}
          onPick={(target, point) =>
            setPlace(target, { name: target === "from" ? "지도에서 고른 출발지" : "지도에서 고른 도착지", point })
          }
          onSelectSegment={setSelectedSegmentId}
        />
      </div>
    </div>
  );
}
