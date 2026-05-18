import { format, isSameDay, parseISO } from "date-fns";

export function nowIso() {
  return new Date().toISOString();
}

export function formatDate(value: string | Date, pattern = "yyyy-MM-dd") {
  const date = typeof value === "string" ? parseISO(value) : value;
  return format(date, pattern);
}

export function formatClock(value: string | Date) {
  return formatDate(value, "HH:mm");
}

export function sameDay(a: string, b: Date) {
  return isSameDay(parseISO(a), b);
}

export function formatDuration(sec = 0) {
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = sec % 60;
  if (hours > 0) return `${hours}小时${minutes}分`;
  if (minutes > 0) return `${minutes}分${seconds}秒`;
  return `${seconds}秒`;
}
