const VIETNAM_UTC_OFFSET_MS = 7 * 60 * 60 * 1_000;
const VIETNAM_UTC_OFFSET = "+07:00";

/** Converts an ISO instant into the UTC+7 wall-clock value required by datetime-local. */
export function toVietnamDateTimeLocal(value: string): string {
  const instant = new Date(value);
  return new Date(instant.getTime() + VIETNAM_UTC_OFFSET_MS)
    .toISOString()
    .slice(0, 16);
}

/** Converts a datetime-local value representing Vietnam time back to a UTC ISO instant. */
export function vietnamDateTimeLocalToIso(value: string): string {
  return new Date(`${value}${VIETNAM_UTC_OFFSET}`).toISOString();
}
