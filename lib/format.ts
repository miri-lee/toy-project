export function formatDistance(meters: number): string {
  return meters < 1000 ? `${meters}m` : `${(meters / 1000).toFixed(1)}km`;
}

export function formatDuration(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes}분`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}시간 ${rest}분` : `${hours}시간`;
}

function weekday(date: string): string {
  // Noon in Seoul is still the same calendar day in UTC.
  return ["일", "월", "화", "수", "목", "금", "토"][new Date(`${date}T12:00:00+09:00`).getUTCDay()];
}

/** "2026-11-01" → "2026년 11월 1일 (일)" */
export function formatRaceDate(date: string): string {
  const [y, m, day] = date.split("-").map(Number);
  return `${y}년 ${m}월 ${day}일 (${weekday(date)})`;
}

/** "2026-11-01" → "11/1 (일)" */
export function formatShortDate(date: string): string {
  const [, m, day] = date.split("-").map(Number);
  return `${m}/${day} (${weekday(date)})`;
}
