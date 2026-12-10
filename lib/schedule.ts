import scheduleData from "@/data/races/schedule.json";

/**
 * How a race affects roads:
 * - "map": closure segments are drawn on the map (closureRaceId points to the closure data)
 * - "none": the official course stays inside parks or on riverside paths, so no road closure
 * - "unknown": no closure information was found
 */
export type RoadClosure = "map" | "none" | "unknown";

export type ScheduledRace = {
  id: string;
  name: string;
  date: string;
  startTime: string | null;
  venue: string;
  distances: string[];
  organizer: string | null;
  officialUrl: string;
  roadClosure: RoadClosure;
  closureRaceId?: string;
  /** The organizer announced the race is cancelled. */
  cancelled?: boolean;
};

export type Schedule = {
  checkedOn: string;
  sources: { label: string; url: string }[];
  races: ScheduledRace[];
};

export const schedule = scheduleData as Schedule;

/** Today's date in Seoul as "YYYY-MM-DD". */
export function seoulToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(now);
}

/** Whole days from `today` to `date`, both "YYYY-MM-DD" (negative for past dates). */
export function daysUntil(date: string, today: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

export type RaceGroups = {
  /** Races with road closures on the map: upcoming ones soonest first, or else the most recent past one. */
  closure: ScheduledRace[];
  /** True when `closure` holds a past race shown as an example because none is upcoming. */
  closureIsPast: boolean;
  /** Upcoming races going ahead without closures on the map, soonest first. */
  others: ScheduledRace[];
  /** Upcoming races the organizer cancelled, soonest first. */
  cancelled: ScheduledRace[];
  /** Past races not shown above, most recent first. */
  past: ScheduledRace[];
};

const soonestFirst = (a: ScheduledRace, b: ScheduledRace) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name);
const latestFirst = (a: ScheduledRace, b: ScheduledRace) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name);

/**
 * Groups races by how much they matter to someone checking road closures:
 * closure races first, then other races going ahead, then cancelled ones, then past ones.
 */
export function groupRaces(races: ScheduledRace[], today: string): RaceGroups {
  const upcoming = races.filter((r) => r.date >= today).sort(soonestFirst);
  let past = races.filter((r) => r.date < today).sort(latestFirst);
  const hasMap = (r: ScheduledRace) => r.roadClosure === "map" && !r.cancelled;

  let closure = upcoming.filter(hasMap);
  let closureIsPast = false;
  if (closure.length === 0) {
    // Keep the closure map in view with the latest finished race until a new one is announced.
    const latest = past.find(hasMap);
    if (latest) {
      closure = [latest];
      closureIsPast = true;
      past = past.filter((r) => r !== latest);
    }
  }

  return {
    closure,
    closureIsPast,
    others: upcoming.filter((r) => !r.cancelled && !hasMap(r)),
    cancelled: upcoming.filter((r) => r.cancelled),
    past,
  };
}
