import { DateTime } from "luxon";

export function zoneOf(timezone?: string): string {
  return timezone || "UTC";
}

export function isTodayInZone(iso: string, timezone?: string): boolean {
  const z = zoneOf(timezone);
  const dt = DateTime.fromISO(iso).setZone(z);
  const now = DateTime.now().setZone(z);
  return dt.isValid && dt.hasSame(now, "day");
}

export function isUpcomingDayInZone(iso: string, timezone?: string): boolean {
  const z = zoneOf(timezone);
  const dt = DateTime.fromISO(iso).setZone(z);
  const tomorrow = DateTime.now().setZone(z).plus({ days: 1 }).startOf("day");
  return dt.isValid && dt >= tomorrow;
}

export function formatTime(iso: string, timezone?: string): string {
  const dt = DateTime.fromISO(iso).setZone(zoneOf(timezone));
  return dt.isValid ? dt.toFormat("HH:mm") : "—";
}

export function formatTimeRange(startsAt: string, endsAt: string, timezone?: string): string {
  return `${formatTime(startsAt, timezone)} – ${formatTime(endsAt, timezone)}`;
}

export function formatDayLabel(iso: string, timezone?: string): string {
  const z = zoneOf(timezone);
  const dt = DateTime.fromISO(iso).setZone(z);
  if (!dt.isValid) return "—";
  const now = DateTime.now().setZone(z);
  if (dt.hasSame(now, "day")) return `Today · ${dt.toFormat("ccc, d LLL")}`;
  if (dt.hasSame(now.plus({ days: 1 }), "day")) return `Tomorrow · ${dt.toFormat("ccc, d LLL")}`;
  return dt.toFormat("ccc, d LLL");
}

export function formatDateTime(iso?: string | null, timezone?: string): string {
  if (!iso) return "—";
  const dt = DateTime.fromISO(iso).setZone(zoneOf(timezone));
  return dt.isValid ? dt.toFormat("d LLL yyyy, HH:mm") : "—";
}

export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}
