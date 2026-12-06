/**
 * How long ago `then` was, in the shortest form that reads naturally:
 * "just now", "5m ago", "2h ago", "3d ago". Returns "" for a time that
 * can't be read, and treats a time slightly in the future (clock drift) as
 * now.
 */
export function timeAgo(then: string | number | Date, now: number): string {
  const at = new Date(then).getTime();
  if (Number.isNaN(at)) return "";
  const minutes = Math.floor(Math.max(0, now - at) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
