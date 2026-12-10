import { MarathonApp } from "@/components/marathon-app";
import { races } from "@/lib/closures";

export default function Home() {
  return <MarathonApp races={races} />;
}
