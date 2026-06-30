import { TimeScope } from "./contracts";

const MONTH_MS = 30 * 24 * 60 * 60 * 1000;

export interface DateChunk {
  fromDate?: string;
  toDate?: string;
}

export function formatAdoDate(date: Date): string {
  return date.toLocaleString("en-US", {
    month: "numeric",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

export function getChunkBoundaries(
  timeScope: TimeScope,
  monthsPerChunk = 12,
): DateChunk[] {
  const end = timeScope.mode === "custom" && timeScope.endDate
    ? new Date(timeScope.endDate)
    : new Date();
  const start = timeScope.mode === "custom" && timeScope.startDate
    ? new Date(timeScope.startDate)
    : new Date(0);

  const chunks: DateChunk[] = [];
  let cursorEnd = new Date(end);

  while (cursorEnd > start) {
    const cursorStart = new Date(
      Math.max(start.getTime(), cursorEnd.getTime() - monthsPerChunk * MONTH_MS),
    );
    chunks.push({
      fromDate: formatAdoDate(cursorStart),
      toDate: formatAdoDate(cursorEnd),
    });
    cursorEnd = new Date(cursorStart.getTime() - 1000);
  }

  if (chunks.length === 0) {
    chunks.push({
      fromDate: timeScope.mode === "custom" ? formatAdoDate(start) : undefined,
      toDate: formatAdoDate(end),
    });
  }

  return chunks;
}

export function getHeatmapDayKeys(weeks = 52): string[] {
  const keys: string[] = [];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - weeks * 7 + 1);

  for (let d = new Date(start); d <= today; d.setUTCDate(d.getUTCDate() + 1)) {
    keys.push(d.toISOString().slice(0, 10));
  }
  return keys;
}

export function isMergeCommit(comment: string): boolean {
  return /Merged PR \d+/i.test(comment);
}

export const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export function weekdayLabel(dateIso: string): string {
  const d = new Date(dateIso);
  const idx = (d.getUTCDay() + 6) % 7;
  return WEEKDAY_LABELS[idx];
}

export function monthKey(dateIso: string): string {
  return dateIso.slice(0, 7);
}
