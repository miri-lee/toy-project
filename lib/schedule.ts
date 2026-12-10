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

/** Upcoming races (today included) soonest first, past races most recent first. */
export function splitByDate(races: ScheduledRace[], today: string) {
  const upcoming = races.filter((r) => r.date >= today).sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
  const past = races.filter((r) => r.date < today).sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));
  return { upcoming, past };
}
