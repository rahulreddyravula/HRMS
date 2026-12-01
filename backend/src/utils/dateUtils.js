import env from '../config/environment.js';

const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Formats a Date into YYYY-MM-DD in the configured organization timezone.
 */
export const formatDateKey = (date = new Date(), timeZone = env.orgTimezone) => {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
};

/**
 * Returns { year, month, day, hour, minute } in the organization timezone.
 */
export const getOrgTimeParts = (date = new Date(), timeZone = env.orgTimezone) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(date);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    year: Number.parseInt(map.year, 10),
    month: Number.parseInt(map.month, 10),
    day: Number.parseInt(map.day, 10),
    hour: Number.parseInt(map.hour, 10) % 24,
    minute: Number.parseInt(map.minute, 10),
  };
};

/**
 * Parses YYYY-MM-DD strictly and returns a UTC midnight Date, or null if invalid.
 */
export const parseDateKeyToUTC = (dateKey) => {
  if (typeof dateKey !== 'string' || !DATE_KEY_REGEX.test(dateKey)) {
    return null;
  }
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() + 1 !== month ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
};

/**
 * Calculates inclusive calendar days between two YYYY-MM-DD date keys.
 */
export const calculateInclusiveDays = (startDateKey, endDateKey) => {
  const start = parseDateKeyToUTC(startDateKey);
  const end = parseDateKeyToUTC(endDateKey);
  if (!start || !end) {
    return null;
  }
  const diffMs = end.getTime() - start.getTime();
  return Math.floor(diffMs / (24 * 60 * 60 * 1000)) + 1;
};

/**
 * Returns YYYY-MM-DD start and end keys for a given year and 1-based month.
 */
export const getMonthDateKeyRange = (year, month) => {
  const paddedMonth = String(month).padStart(2, '0');
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    startDateKey: `${year}-${paddedMonth}-01`,
    endDateKey: `${year}-${paddedMonth}-${String(lastDay).padStart(2, '0')}`,
  };
};
