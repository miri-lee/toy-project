import { connection } from "next/server";

import { MarathonApp } from "@/components/marathon-app";
import { races } from "@/lib/closures";
import { schedule, seoulToday } from "@/lib/schedule";

export default async function Home() {
  // Render per request so "upcoming" and "past" follow today's date, not the build date.
  await connection();
  return <MarathonApp races={races} schedule={schedule} today={seoulToday()} />;
}
