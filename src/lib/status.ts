/** Jayden's home time zone, whatever zone the visitor is in. */
export const HOME_ZONE = "America/Los_Angeles";

/**
 * What Jayden is probably up to, by the hour (0-23) in Los Angeles.
 * Each entry covers from its `from` hour until the next entry's.
 */
const GUESSES: Array<{ from: number; doing: string }> = [
  { from: 0, doing: "probably doomscrolling" },
  { from: 3, doing: "(hopefully) asleep" },
  { from: 9, doing: "probably thinking about my next meal" },
  { from: 21, doing: "probably playing cards" },
];

export function guessActivity(hour: number): string {
  let doing = GUESSES[0].doing;
  for (const guess of GUESSES) {
    if (hour >= guess.from) doing = guess.doing;
  }
  return doing;
}

/** "3:42 pm" and the 0-23 hour in Los Angeles for the given moment. */
export function homeTime(now: Date): { clock: string; hour: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: HOME_ZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const hour12 = Number(part("hour")) % 12;
  const isPm = part("dayPeriod").toLowerCase() === "pm";
  return {
    clock: `${part("hour")}:${part("minute")} ${isPm ? "pm" : "am"}`,
    hour: hour12 + (isPm ? 12 : 0),
  };
}
