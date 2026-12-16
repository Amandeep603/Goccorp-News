export const IST_TIMEZONE = "Asia/Kolkata";
export const IST_OFFSET_MS = 330 * 60 * 1000; // UTC+05:30 fixed offset (no DST)

export type ArticleStatusValue = "draft" | "scheduled" | "published";

/**
 * Parses an Asia/Kolkata wall-clock date (YYYY-MM-DD) and time (HH:MM)
 * strictly into a UTC Date. Rejects calendar rollbacks like Feb 30.
 */
export function parseIstDateTimeToUtc(dateStr: string, timeStr: string): Date | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeStr.trim());
  if (!dateMatch || !timeMatch) {
    return null;
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }

  const istEpoch = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const check = new Date(istEpoch);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day ||
    check.getUTCHours() !== hour ||
    check.getUTCMinutes() !== minute
  ) {
    return null;
  }

  return new Date(istEpoch - IST_OFFSET_MS);
}

/**
 * Converts a UTC Date or ISO string into Asia/Kolkata form inputs and display strings.
 */
export function formatUtcToIstParts(value: Date | string | null | undefined): {
  date: string;
  time: string;
  display: string;
  shortDisplay: string;
} {
  if (!value) {
    return { date: "", time: "", display: "—", shortDisplay: "—" };
  }

  const dateObj = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(dateObj.getTime())) {
    return { date: "", time: "", display: "—", shortDisplay: "—" };
  }

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(dateObj);

  const lookup = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const date = `${lookup.year}-${lookup.month}-${lookup.day}`;
  const time = `${lookup.hour}:${lookup.minute}`;

  const display = `${new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(dateObj)} IST`;

  const shortDisplay = `${new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(dateObj)} IST`;

  return { date, time, display, shortDisplay };
}

/**
 * Returns a convenient default future IST date and time rounded up to the next 15-minute slot.
 */
export function getDefaultFutureIstParts(now: Date = new Date()): {
  date: string;
  time: string;
} {
  const roundedMs = Math.ceil((now.getTime() + 15 * 60 * 1000) / (15 * 60 * 1000)) * (15 * 60 * 1000);
  const parts = formatUtcToIstParts(new Date(roundedMs));
  return { date: parts.date, time: parts.time };
}

export function validateScheduledPublishAt(
  utcDate: Date | null,
  now: Date = new Date()
): { valid: true; date: Date } | { valid: false; error: string } {
  if (!utcDate || Number.isNaN(utcDate.getTime())) {
    return {
      valid: false,
      error: "Please select a valid scheduled date and time in Asia/Kolkata (IST).",
    };
  }

  if (utcDate.getTime() <= now.getTime()) {
    return {
      valid: false,
      error: "Scheduled publication time must be in the future (Asia/Kolkata IST).",
    };
  }

  return { valid: true, date: utcDate };
}

export function resolveScheduleUtcFromInput(input: {
  scheduledPublishAt?: string | null;
  scheduledDateIst?: string | null;
  scheduledTimeIst?: string | null;
}): { date: Date | null; error?: string } {
  const hasDate = Boolean(input.scheduledDateIst?.trim());
  const hasTime = Boolean(input.scheduledTimeIst?.trim());

  if (hasDate || hasTime) {
    if (!hasDate || !hasTime) {
      return {
        date: null,
        error: "Both scheduled date and time (Asia/Kolkata IST) are required.",
      };
    }
    const parsed = parseIstDateTimeToUtc(
      input.scheduledDateIst!.trim(),
      input.scheduledTimeIst!.trim()
    );
    if (!parsed) {
      return {
        date: null,
        error: "Invalid date or time format for Asia/Kolkata (IST).",
      };
    }
    return { date: parsed };
  }

  if (input.scheduledPublishAt && input.scheduledPublishAt.trim()) {
    const parsed = new Date(input.scheduledPublishAt.trim());
    if (Number.isNaN(parsed.getTime())) {
      return {
        date: null,
        error: "Invalid scheduled publication timestamp.",
      };
    }
    return { date: parsed };
  }

  return {
    date: null,
    error: "Please choose a future date and time in Asia/Kolkata (IST) to schedule this article.",
  };
}
