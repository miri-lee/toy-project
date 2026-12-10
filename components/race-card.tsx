import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import type { Race } from "@/lib/closures";
import { formatRaceDate } from "@/lib/format";
import { daysUntil, type ScheduledRace } from "@/lib/schedule";
import { cn } from "cn";

type Props = {
  race: ScheduledRace;
  today: string;
  /** Closure data when the race has segments to draw on the map. */
  closure: Race | null;
  closureExpanded: boolean;
  onToggleClosure: () => void;
  /** Whether a course line can be drawn for this race. */
  hasCourse: boolean;
  courseExpanded: boolean;
  onToggleCourse: () => void;
};

export function RaceCard({ race, today, closure, closureExpanded, onToggleClosure, hasCourse, courseExpanded, onToggleCourse }: Props) {
  const days = daysUntil(race.date, today);
  const status = race.cancelled
    ? { label: "취소", variant: "destructive" as const }
    : days < 0
      ? { label: "종료", variant: "secondary" as const }
      : days === 0
        ? { label: "오늘", variant: "default" as const }
        : { label: `D-${days}`, variant: "outline" as const };
  const titleId = `race-${race.id}-title`;

  return (
    <Card size="sm" aria-labelledby={titleId} role="article" className={cn(closure && !race.cancelled && "ring-2 ring-primary/60")}>
      <CardHeader>
        <CardTitle id={titleId}>{race.name}</CardTitle>
        <CardDescription>
          {formatRaceDate(race.date)}
          {race.startTime && ` · ${race.startTime} 출발`}
        </CardDescription>
        <CardAction>
          <Badge variant={status.variant}>{status.label}</Badge>
        </CardAction>
      </CardHeader>
      {/* A cancelled race only needs its name, date and the organizer's notice. */}
      {!race.cancelled && (
        <CardContent className="flex flex-col gap-2 text-sm">
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            <dt className="text-muted-foreground">장소</dt>
            <dd>{race.venue}</dd>
            {race.distances.length > 0 && (
              <>
                <dt className="text-muted-foreground">종목</dt>
                <dd>{race.distances.join(" · ")}</dd>
              </>
            )}
            {race.organizer && (
              <>
                <dt className="text-muted-foreground">주최</dt>
                <dd>{race.organizer}</dd>
              </>
            )}
          </dl>
          {closure ? (
            <>
            <div>
              <Badge>도로 통제 있음</Badge>
            </div>
            <ul className="flex flex-col gap-1">
              {closure.courses.map((course) => (
                <li key={course.id}>
                  <span className="font-medium">{course.name}</span>{" "}
                  <span className="text-muted-foreground">{course.route}</span>
                  <br />
                  통제 {course.closure.start}–{course.closure.end}
                </li>
              ))}
            </ul>
            </>
          ) : (
            <div>
              <Badge variant="outline">{race.roadClosure === "none" ? "도로 통제 없음 (공원·하천변 코스)" : "도로 통제 정보 없음"}</Badge>
            </div>
          )}
        </CardContent>
      )}
      <CardFooter className="flex flex-wrap gap-2">
        {closure && (
          <Button variant={closureExpanded ? "secondary" : "default"} onClick={onToggleClosure} aria-expanded={closureExpanded}>
            {closureExpanded ? "통제 구간 접기" : "통제 구간 보기"}
          </Button>
        )}
        {hasCourse && !race.cancelled && (
          <Button variant={courseExpanded ? "secondary" : "default"} onClick={onToggleCourse} aria-expanded={courseExpanded}>
            {courseExpanded ? "코스 접기" : "코스 보기"}
          </Button>
        )}
        <a className={buttonVariants({ variant: "outline" })} href={race.officialUrl} target="_blank" rel="noopener noreferrer">
          {race.cancelled ? "취소 공지 보기" : "주최 측 공식 안내"}
        </a>
      </CardFooter>
    </Card>
  );
}
